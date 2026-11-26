// DURABLE RUN EXECUTOR (Phase 2)
// One graph, guarded transitions, recorded steps/evidence, verified outcomes.

import { Logger } from "@/shared/utils/logger.util";
import AutomationService, { NewStep } from "@/services/automation/domain/service.automation";
import GraphRegistry from "@/services/ai/modules/agent/modules/graphs/contract/registry.graph";
import "@/services/ai/modules/agent/modules/graphs/implementations/browserAutomation.graph";
import QuotaService from "@/services/quotas/domain/service.quotas";
import BrowserService from "@/services/browser/domain/service.browser";
import NotificationService from "@/services/notifications/domain/service.notifications";
import VerifiedMemoryService from "@/services/ai/modules/knowledge/memory/verified/domain/service.verifiedmemory";
import {
  IRunData, IAutomationVersionData, VerificationOutcome, EvidenceKind,
} from "@/services/automation/shared/types/types.automation";
import { AgentState, TaskPlan, PlanStep } from "@/services/ai/shared/types/types.ai";
import { createInitialState } from "@/services/ai/modules/agent/domain/state.agent";

const TERMINAL_STATUSES = new Set(["completed", "partial", "failed", "cancelled", "waiting_for_user"]);
const HEARTBEAT_INTERVAL_MS = 60_000;

export type VerificationInput = {
  steps: Array<{ status?: string }>;
  evidenceCount: number;
  result: unknown;
  error?: string | null;
};

/**
 * A Run is never completed merely because the graph reached its end. An
 * outcome is verified only when there is a result, completed steps and
 * recorded evidence (or an explicit verified result), and no execution error.
 */
export const verifyOutcome = (
  finalState: { error?: string | null; result?: unknown },
  out: VerificationInput,
): VerificationOutcome => {
  if (finalState.error || out.error) return "unverified";
  const completed = out.steps.filter((s) => s.status === "completed").length;
  const hasResult = out.result !== null && out.result !== undefined;
  if (!hasResult || completed === 0) return "unverified";

  const explicit = (out.result as { verification?: VerificationOutcome })?.verification;
  if (explicit === "partial" || explicit === "unverified") return explicit;
  if (explicit === "verified") return out.evidenceCount > 0 ? "verified" : "partial";

  const hasEvidence = out.evidenceCount > 0;
  const hasContent = typeof out.result === "object"
    ? Object.keys(out.result as object).length > 0
    : Boolean(out.result);
  if (hasEvidence && hasContent) return "verified";
  return "partial";
};

/** Map the plan (or configured workflow) and graph path into durable Steps. */
export const buildSteps = (
  version: IAutomationVersionData,
  state: Pick<AgentState, "plan" | "executionPath" | "currentStepIndex" | "error">,
): NewStep[] => {
  const plan: TaskPlan | undefined = state.plan ?? version.workflow;
  const executed = new Set(state.executionPath ?? []);
  return (plan?.steps ?? []).map((step, index) => {
    const key = `${step.node}:${step.action}`;
    const status: NewStep["status"] = state.error && index >= state.currentStepIndex
      ? "skipped"
      : executed.has(key) || index < state.currentStepIndex
        ? "completed"
        : "planned";
    return {
      index,
      node: step.node,
      action: step.action,
      input: step.params ?? {},
      status,
    };
  });
};

/** Evidence is captured from browser observations and scraped data. */
export const collectEvidence = (state: Pick<AgentState, "scrapedData" | "screenshots" | "searchResults" | "networkLog">): Array<{
  kind: EvidenceKind;
  data: Record<string, unknown>;
}> => {
  const evidence: Array<{ kind: EvidenceKind; data: Record<string, unknown> }> = [];
  for (const base64 of state.screenshots ?? []) {
    evidence.push({ kind: "screenshot", data: { encoding: "base64", bytes: base64 } });
  }
  for (const item of state.scrapedData ?? []) {
    evidence.push({ kind: "extracted_data", data: { value: item } });
  }
  if ((state.searchResults ?? []).length) {
    evidence.push({ kind: "extracted_data", data: { results: state.searchResults } });
  }
  if ((state.networkLog ?? []).length) {
    evidence.push({ kind: "browser_observation", data: { requests: state.networkLog } });
  }
  return evidence;
};

/** Access challenges and failed login verification require human intervention. */
export const isInterventionRequired = (error?: string | null): boolean =>
  Boolean(error && /ACCESS_CHALLENGE|LOGIN_VERIFICATION_FAILED/.test(error));

export default class RunRunner {
  private automation = new AutomationService();
  private quotas = new QuotaService();
  private notifications = new NotificationService();
  private memory = new VerifiedMemoryService();

  /** Execute a queued Run through the single durable graph. */
  async execute(runId: string, orgId: string, admitted = false): Promise<void> {
    const run = await this.automation.getRun(orgId, runId);
    if (!run || run.status !== "queued") return;

    if (!admitted) {
      const decision = await this.quotas.admit(orgId, runId);
      if (!decision.admitted) {
        await this.automation.transitionRun(orgId, runId, "queued", "failed", {
          error: `QUOTA_${decision.reason}`,
        });
        return;
      }
    }

    const claimed = await this.automation.transitionRun(orgId, runId, "queued", "planning");
    if (!claimed) return; // another worker claimed it

    const attempt = await this.automation.startAttempt(orgId, runId);
    const attemptId = attempt._id!.toString();
    const heartbeat = setInterval(() => {
      this.quotas.heartbeat(orgId, runId).catch(() => undefined);
    }, HEARTBEAT_INTERVAL_MS);

    try {
      await this.automation.transitionRun(orgId, runId, "planning", "executing");

      const version = await this.findVersion(orgId, run);
      if (!version) throw new Error("VersionNotFound");

      const graph = GraphRegistry.resolve("browserAutomation");
      // Only redacted login metadata enters the graph — never credential values.
      const state = createInitialState(runId, run.requestedBy, version.instructions, orgId, version.loginConfig ?? null);
      const finalState = await graph.invoke(state) as AgentState;

      const steps = buildSteps(version, finalState);
      const evidence = collectEvidence(finalState);
      await this.automation.saveSteps(orgId, runId, attemptId, steps);
      await this.automation.saveEvidence(orgId, runId, attemptId, evidence);

      // A graph can end on replan exhaustion without an LLM-synthesized result.
      // Persist collected data as an explicitly partial result instead of
      // marking a run that did useful work as failed with an empty outcome.
      const result = finalState.result ?? (
        (finalState.scrapedData?.length || finalState.searchResults?.length)
          ? {
              verification: "partial",
              data: finalState.scrapedData?.slice(-5) ?? finalState.searchResults?.slice(-5),
            }
          : null
      );

      const verification = verifyOutcome(finalState, {
        steps,
        evidenceCount: evidence.length,
        result,
      });

      await this.automation.saveResult(orgId, runId, {
        output: result ?? {},
        executionPath: finalState.executionPath ?? [],
        verification,
      }, verification);

      await this.automation.finishAttempt(orgId, attemptId, "succeeded");
      const status = isInterventionRequired(finalState.error) ? "waiting_for_user"
        : verification === "verified" ? "completed"
        : verification === "partial" ? "partial"
        : "failed";

      await this.automation.transitionRun(
        orgId, runId, "executing", status,
        finalState.error ? { error: finalState.error } : {},
      );
      await this.notifications.handleRunOutcome({
        run, status, verification,
        output: (result ?? {}) as Record<string, unknown>,
      });

      // Phase 7: only a verified outcome may become a reusable pattern.
      if (verification === "verified") {
        await this.memory.recordVerified({
          orgId,
          userId: run.requestedBy,
          prompt: version.instructions,
          plan: finalState.plan ?? {
            steps: steps.map((step) => ({
              node: step.node as PlanStep["node"], action: step.action, params: step.input ?? {},
            })),
          },
          provenance: {
            runId,
            automationId: String(run.automationId),
            versionId: String(run.versionId),
            orgId,
            userId: run.requestedBy,
          },
        });
      }
    } catch (error) {
      Logger.error(`RunRunner: run '${runId}' failed: ${error}`);
      const message = error instanceof Error ? error.message : String(error);
      await this.automation.finishAttempt(orgId, attemptId, "failed", message);
      await this.automation.transitionRun(
        orgId, runId, ["planning", "executing"],
        isInterventionRequired(message) ? "waiting_for_user" : "failed",
        { error: message },
      );
      await this.notifications.handleRunOutcome({
        run, status: isInterventionRequired(message) ? "waiting_for_user" : "failed",
        verification: "unverified", output: {},
      });
    } finally {
      clearInterval(heartbeat);
      await BrowserService.releaseRunSessions(runId, orgId, run.requestedBy);
      await this.quotas.release(orgId, runId);
    }
  }

  /** Reconcile lease reservations with authoritative Run state after a crash. */
  async reconcileAfterRestart(): Promise<{ orgId: string; recovered: number; released: number }[]> {
    const orgIds = await this.automation.listActiveOrgIds();
    return this.reconcile(orgIds);
  }

  async reconcile(orgIds: string[]): Promise<{ orgId: string; recovered: number; released: number }[]> {
    const report: { orgId: string; recovered: number; released: number }[] = [];
    for (const orgId of orgIds) {
      let released = 0;
      const active = await this.automation.listRuns(orgId);
      for (const run of active) {
        if (TERMINAL_STATUSES.has(run.status)) {
          if (await this.quotas.release(orgId, run._id!.toString())) released++;
        }
      }
      const recovered = await this.automation.recoverInterrupted(orgId);
      report.push({ orgId, recovered, released });
    }
    return report;
  }

  private async findVersion(orgId: string, run: IRunData): Promise<IAutomationVersionData | null> {
    return this.automation.getVersion(orgId, String(run.versionId));
  }
}
