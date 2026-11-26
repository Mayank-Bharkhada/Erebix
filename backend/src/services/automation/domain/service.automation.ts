// AUTOMATION SERVICE (Phase 2)
// MongoDB is the source of truth for automations, versions, runs and evidence.

import { Types } from "mongoose";
import { connections } from "@/shared/constants/db.constant";
import {
  IAutomationData, IAutomationVersionData, IRunData, IRunAttemptData,
  IStepData, IEvidenceData, IResultData,
  WorkflowConfig, LoginConfig, RunStatus, EvidenceKind,
} from "@/services/automation/shared/types/types.automation";

const model = <T>(name: string) => connections["auth"].model<T>(name);

export type CreateAutomationInput = {
  orgId: string;
  name: string;
  description?: string;
  instructions: string;
  workflow: WorkflowConfig;
  loginConfig?: LoginConfig;
  createdBy: string;
};

export type CreateRunInput = {
  orgId: string;
  automationId: string;
  requestedBy: string;
  trigger?: "manual" | "scheduled";
  scheduleId?: string;
  idempotencyKey?: string;
  versionId?: string;
};

export type NewStep = {
  index: number;
  node: string;
  action: string;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  status?: IStepData["status"];
  error?: string;
};

export default class AutomationService {
  async createAutomation(input: CreateAutomationInput): Promise<{ automation: IAutomationData; version: IAutomationVersionData }> {
    const automation = await model<IAutomationData>("Automation").create({
      orgId: input.orgId,
      name: input.name,
      description: input.description ?? "",
      status: "active",
      createdBy: input.createdBy,
    });

    const version = await this.createVersion({
      orgId: input.orgId,
      automationId: automation._id!.toString(),
      instructions: input.instructions,
      workflow: input.workflow,
      loginConfig: input.loginConfig,
      createdBy: input.createdBy,
    });

    await model<IAutomationData>("Automation").updateOne(
      { _id: automation._id, orgId: input.orgId },
      { $set: { publishedVersionId: version._id } },
    );

    return { automation: { ...automation, publishedVersionId: version._id }, version };
  }

  /** Editing always creates a new immutable version; prior versions never change. */
  async createVersion(input: {
    orgId: string;
    automationId: string;
    instructions: string;
    workflow: WorkflowConfig;
    loginConfig?: LoginConfig;
    createdBy: string;
  }): Promise<IAutomationVersionData> {
    const Version = model<IAutomationVersionData>("AutomationVersion");
    for (let attempt = 0; attempt < 4; attempt++) {
      const last = await Version.findOne({ orgId: input.orgId, automationId: input.automationId })
        .sort({ version: -1 })
        .lean();
      const version = (last?.version ?? 0) + 1;
      try {
        return await Version.create({
          orgId: input.orgId,
          automationId: new Types.ObjectId(input.automationId),
          version,
          instructions: input.instructions,
          workflow: input.workflow,
          loginConfig: input.loginConfig,
          createdBy: input.createdBy,
          publishedAt: null,
        });
      } catch (error) {
        if (!isDuplicateKey(error) || attempt === 3) throw error;
      }
    }
    throw new Error("VersionCreationFailed");
  }

  /** Publishing is the only allowed mutation of a version (publishedAt). */
  async publishVersion(orgId: string, automationId: string, versionId: string): Promise<IAutomationVersionData> {
    const version = await model<IAutomationVersionData>("AutomationVersion").findOneAndUpdate(
      { _id: versionId, orgId, automationId },
      { $set: { publishedAt: new Date() } },
      { new: true },
    ).lean();
    if (!version) throw new Error("VersionNotFound");

    await model<IAutomationData>("Automation").updateOne(
      { _id: automationId, orgId },
      { $set: { publishedVersionId: version._id } },
    );
    return version;
  }

  async getVersion(orgId: string, versionId: string): Promise<IAutomationVersionData | null> {
    return model<IAutomationVersionData>("AutomationVersion")
      .findOne({ _id: versionId, orgId })
      .lean();
  }

  async listAutomations(orgId: string): Promise<IAutomationData[]> {
    return model<IAutomationData>("Automation").find({ orgId }).sort({ createdAt: -1 }).lean();
  }

  async getAutomation(orgId: string, automationId: string): Promise<IAutomationData | null> {
    return model<IAutomationData>("Automation").findOne({ _id: automationId, orgId }).lean();
  }

  async listVersions(orgId: string, automationId: string): Promise<IAutomationVersionData[]> {
    return model<IAutomationVersionData>("AutomationVersion")
      .find({ orgId, automationId })
      .sort({ version: -1 })
      .lean();
  }

  /** Idempotent run creation. Reuses an existing run for the same idempotencyKey. */
  async createRun(input: CreateRunInput): Promise<{ run: IRunData; created: boolean }> {
    const automation = await this.getAutomation(input.orgId, input.automationId);
    if (!automation || automation.status !== "active") {
      throw new Error("AutomationNotFoundOrInactive");
    }

    const versionId = input.versionId ?? automation.publishedVersionId;
    if (!versionId) throw new Error("AutomationHasNoPublishedVersion");

    const version = await model<IAutomationVersionData>("AutomationVersion").findOne({
      _id: versionId, orgId: input.orgId, automationId: input.automationId,
    }).lean();
    if (!version) throw new Error("VersionNotFound");

    const Run = model<IRunData>("Run");
    if (input.idempotencyKey) {
      const existing = await Run.findOne({ orgId: input.orgId, idempotencyKey: input.idempotencyKey }).lean();
      if (existing) return { run: existing, created: false };
    }

    try {
      const data: Record<string, unknown> = {
        orgId: input.orgId,
        automationId: new Types.ObjectId(input.automationId),
        versionId: new Types.ObjectId(String(versionId)),
        status: "queued",
        requestedBy: input.requestedBy,
        trigger: input.trigger ?? "manual",
        error: null,
        startedAt: null,
        finishedAt: null,
      };
      // Omit the field entirely when absent so the sparse unique index does
      // not treat multiple keyless runs as duplicate `null` keys.
      if (input.idempotencyKey) data.idempotencyKey = input.idempotencyKey;
      if (input.scheduleId) data.scheduleId = input.scheduleId;
      const run = await Run.create(data);
      return { run, created: true };
    } catch (error) {
      // A concurrent duplicate idempotencyKey is caught by the sparse unique index.
      if (input.idempotencyKey && isDuplicateKey(error)) {
        const existing = await Run.findOne({ orgId: input.orgId, idempotencyKey: input.idempotencyKey }).lean();
        if (existing) return { run: existing, created: false };
      }
      throw error;
    }
  }

  /** Guarded state transition — only allowed transitions are accepted. */
  async transitionRun(
    orgId: string,
    runId: string,
    from: RunStatus | RunStatus[],
    to: RunStatus,
    extra: Partial<IRunData> = {},
  ): Promise<IRunData | null> {
    const allowed = Array.isArray(from) ? from : [from];
    return model<IRunData>("Run").findOneAndUpdate(
      { _id: runId, orgId, status: { $in: allowed } },
      {
        $set: {
          status: to,
          ...extra,
          ...(to === "executing" ? { startedAt: new Date() } : {}),
          ...(["completed", "partial", "failed", "cancelled", "waiting_for_user"].includes(to) ? { finishedAt: new Date() } : {}),
        },
      },
      { new: true },
    ).lean();
  }

  async getRun(orgId: string, runId: string): Promise<IRunData | null> {
    return model<IRunData>("Run").findOne({ _id: runId, orgId }).lean();
  }

  async listRuns(orgId: string, automationId?: string): Promise<IRunData[]> {
    const filter: Record<string, unknown> = { orgId };
    if (automationId) filter.automationId = automationId;
    return model<IRunData>("Run").find(filter).sort({ createdAt: -1 }).lean();
  }

  /** Start a run attempt with atomic, retry-safe attempt numbering. */
  async startAttempt(orgId: string, runId: string): Promise<IRunAttemptData> {
    const Attempt = model<IRunAttemptData>("RunAttempt");
    for (let attempt = 0; attempt < 4; attempt++) {
      const last = await Attempt.findOne({ orgId, runId }).sort({ attemptNumber: -1 }).lean();
      try {
        return await Attempt.create({
          orgId,
          runId: new Types.ObjectId(runId),
          attemptNumber: (last?.attemptNumber ?? 0) + 1,
          status: "running",
          startedAt: new Date(),
          finishedAt: null,
          recoveryInfo: {},
        });
      } catch (error) {
        if (!isDuplicateKey(error) || attempt === 3) throw error;
      }
    }
    throw new Error("AttemptCreationFailed");
  }

  async finishAttempt(
    orgId: string,
    attemptId: string,
    status: "succeeded" | "failed" | "interrupted",
    error?: string,
  ): Promise<void> {
    await model<IRunAttemptData>("RunAttempt").updateOne(
      { _id: attemptId, orgId, status: "running" },
      { $set: { status, error: error ?? null, finishedAt: new Date() } },
    );
  }

  /** Recovery: mark stale in-flight runs and their attempts as interrupted.
   * Callers reconcile with worker/quota state before treating them as stopped. */
  async recoverInterrupted(orgId: string, staleAfterMs = 15 * 60 * 1000): Promise<number> {
    const Run = model<IRunData>("Run");
    const stale = await Run.find({
      orgId,
      status: { $in: ["queued", "planning", "executing"] },
      updatedAt: { $lt: new Date(Date.now() - staleAfterMs) },
    }).lean();

    for (const run of stale) {
      await this.transitionRun(orgId, run._id!.toString(), ["queued", "planning", "executing"], "failed", {
        error: "Recovered after stale execution",
      });
      await model<IRunAttemptData>("RunAttempt").updateMany(
        { orgId, runId: run._id, status: "running" },
        { $set: { status: "interrupted", finishedAt: new Date() } },
      );
    }
    return stale.length;
  }

  async listActiveOrgIds(): Promise<string[]> {
    const orgs = await model<{ _id: Types.ObjectId }>("Organization")
      .find({ status: "active" })
      .select("_id")
      .lean();
    return orgs.map((org) => org._id.toString());
  }

  async saveSteps(orgId: string, runId: string, attemptId: string, steps: NewStep[]): Promise<void> {
    if (!steps.length) return;
    await model<IStepData>("Step").create(steps.map((s) => ({
      orgId,
      runId: new Types.ObjectId(runId),
      attemptId: new Types.ObjectId(attemptId),
      index: s.index,
      node: s.node,
      action: s.action,
      status: s.status ?? "completed",
      input: s.input ?? {},
      output: s.output ?? {},
      error: s.error ?? null,
    })));
  }

  async saveEvidence(orgId: string, runId: string, attemptId: string, evidence: Array<{
    kind: EvidenceKind;
    data: Record<string, unknown>;
  }>): Promise<void> {
    if (!evidence.length) return;
    const steps = await model<IStepData>("Step")
      .find({ orgId, runId, attemptId })
      .sort({ index: 1 })
      .lean();
    const lastStepId = steps.at(-1)?._id;
    await model<IEvidenceData>("Evidence").create(evidence.map((e) => ({
      orgId,
      runId: new Types.ObjectId(runId),
      ...(lastStepId ? { stepId: lastStepId } : {}),
      kind: e.kind,
      data: e.data,
    })));
  }

  async saveResult(orgId: string, runId: string, output: Record<string, unknown>, verification: IResultData["verification"]): Promise<void> {
    await model<IResultData>("Result").updateOne(
      { orgId, runId: new Types.ObjectId(runId) },
      { $set: { output, verification, verifiedAt: new Date() } },
      { upsert: true },
    );
  }

  async listRunDetails(orgId: string, runId: string): Promise<{
    steps: IStepData[];
    evidence: IEvidenceData[];
    result: IResultData | null;
    attempts: IRunAttemptData[];
  }> {
    const [steps, evidence, result, attempts] = await Promise.all([
      model<IStepData>("Step").find({ orgId, runId }).sort({ index: 1 }).lean(),
      model<IEvidenceData>("Evidence").find({ orgId, runId }).lean(),
      model<IResultData>("Result").findOne({ orgId, runId }).lean(),
      model<IRunAttemptData>("RunAttempt").find({ orgId, runId }).sort({ attemptNumber: 1 }).lean(),
    ]);
    return { steps, evidence, result, attempts };
  }
}

const isDuplicateKey = (error: unknown): boolean =>
  error instanceof Error && /duplicate key|E11000/i.test(error.message);
