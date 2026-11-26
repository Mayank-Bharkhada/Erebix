// UNIT TESTS — Phase 2 durable automation runs (no DB/Redis required)

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { connections } from "@/shared/constants/db.constant";
import AutomationService from "@/services/automation/domain/service.automation";
import RunRunner, {
  verifyOutcome, buildSteps, collectEvidence,
} from "@/services/automation/domain/service.runner";
import GraphRegistry from "@/services/ai/modules/agent/modules/graphs/contract/registry.graph";
import QuotaService from "@/services/quotas/domain/service.quotas";
import NotificationService from "@/services/notifications/domain/service.notifications";
import type { IAutomationVersionData, IRunData } from "@/services/automation/shared/types/types.automation";

const ORG = "507f1f77bcf86cd799439012";
const RUN = "507f1f77bcf86cd799439021";
const ATTEMPT = "507f1f77bcf86cd799439022";

const version: IAutomationVersionData = {
  orgId: ORG,
  automationId: "507f1f77bcf86cd799439010",
  version: 1,
  instructions: "find the price",
  workflow: { steps: [{ node: "browser", action: "navigate", params: { url: "https://example.com" } }] },
  createdBy: "user-1",
};
const run: IRunData = {
  orgId: ORG,
  automationId: version.automationId,
  versionId: "507f1f77bcf86cd799439011",
  status: "queued",
  requestedBy: "user-1",
  trigger: "manual",
};

describe("Phase 2 verification", () => {
  it("only verifies a business outcome with result + completed steps + evidence", () => {
    expect(verifyOutcome({}, {
      steps: [{ status: "completed" }], evidenceCount: 1, result: { price: 42 },
    })).toBe("verified");
    expect(verifyOutcome({}, {
      steps: [{ status: "completed" }], evidenceCount: 0, result: { price: 42 },
    })).toBe("partial");
    expect(verifyOutcome({}, {
      steps: [], evidenceCount: 1, result: { price: 42 },
    })).toBe("unverified");
    expect(verifyOutcome({ error: "boom" }, {
      steps: [{ status: "completed" }], evidenceCount: 1, result: { price: 42 },
    })).toBe("unverified");
  });

  it("respects an explicit partial/unverified result and never trusts error runs", () => {
    expect(verifyOutcome({}, {
      steps: [{ status: "completed" }], evidenceCount: 2,
      result: { verification: "partial" },
    })).toBe("partial");
    expect(verifyOutcome({}, {
      steps: [{ status: "completed" }], evidenceCount: 2,
      result: { verification: "unverified" },
    })).toBe("unverified");
  });

  it("maps plan steps to durable steps from the graph path", () => {
    const steps = buildSteps(version, {
      plan: { steps: [{ node: "browser", action: "navigate", params: { url: "https://example.com" } }] },
      executionPath: ["browser:navigate"],
      currentStepIndex: 1,
      error: null,
    });
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ status: "completed", node: "browser", index: 0 });
  });

  it("collects scraped data and network log as evidence", () => {
    const evidence = collectEvidence({
      scrapedData: [{ title: "Example" }],
      searchResults: [],
      networkLog: [{ url: "https://example.com", method: "GET", status: 200, responseTimeMs: 1, payloadSizeBytes: 1, usedByNode: false, proxyUsed: "", blocked: false }],
    });
    expect(evidence.map((e) => e.kind)).toEqual(["extracted_data", "browser_observation"]);
  });
});

describe("AutomationService durability contracts", () => {
  let models: Record<string, Record<string, ReturnType<typeof vi.fn>>>;

  beforeEach(() => {
    models = {
      Automation: { create: vi.fn(), updateOne: vi.fn(), findOne: vi.fn(), find: vi.fn() },
      AutomationVersion: { create: vi.fn(), findOne: vi.fn(), findOneAndUpdate: vi.fn() },
      Run: { create: vi.fn(), findOne: vi.fn(), findOneAndUpdate: vi.fn(), find: vi.fn() },
      RunAttempt: { create: vi.fn(), findOne: vi.fn() },
      Organization: { find: vi.fn() },
    };
    connections["auth"] = {
      model: (name: string) => models[name],
    } as never;
  });

  it("enforces guarded transitions in the database query", async () => {
    models.Run.findOneAndUpdate.mockReturnValue({
      lean: vi.fn().mockResolvedValue({ ...run, status: "executing" }),
    });
    const service = new AutomationService();
    await service.transitionRun(ORG, RUN, ["planning", "executing"], "completed");
    const filter = models.Run.findOneAndUpdate.mock.calls[0][0];
    expect(filter).toEqual({ _id: RUN, orgId: ORG, status: { $in: ["planning", "executing"] } });
  });

  it("reuses an existing run for a duplicate idempotency key", async () => {
    models.Automation.findOne.mockReturnValue({ lean: vi.fn().mockResolvedValue({
      orgId: ORG, status: "active", publishedVersionId: "507f1f77bcf86cd799439011",
    }) });
    models.AutomationVersion.findOne.mockReturnValue({ lean: vi.fn().mockResolvedValue(version) });
    models.Run.findOne.mockReturnValue({ lean: vi.fn().mockResolvedValue(run) });

    const result = await new AutomationService().createRun({
      orgId: ORG, automationId: String(version.automationId), requestedBy: "user-1",
      idempotencyKey: "same-key",
    });
    expect(result.created).toBe(false);
    expect(models.Run.create).not.toHaveBeenCalled();
  });

  it("creates an incrementing immutable version and only stamps publishedAt on publish", async () => {
    const chain = { sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue({ version: 3 }) }) };
    models.AutomationVersion.findOne.mockReturnValue(chain);
    models.AutomationVersion.create.mockResolvedValue({ ...version, version: 4 });
    const created = await new AutomationService().createVersion({
      orgId: ORG, automationId: String(version.automationId),
      instructions: version.instructions, workflow: version.workflow, createdBy: "user-1",
    });
    expect(created.version).toBe(4);

    models.AutomationVersion.findOneAndUpdate.mockReturnValue({ lean: vi.fn().mockResolvedValue(version) });
    await new AutomationService().publishVersion(ORG, String(version.automationId), String(version._id ?? RUN));
    const update = models.AutomationVersion.findOneAndUpdate.mock.calls[0][1];
    expect(Object.keys(update.$set)).toEqual(["publishedAt"]);
  });
});

describe("RunRunner execution", () => {
  let graphInvoke: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    graphInvoke = vi.fn().mockResolvedValue({
      plan: { steps: [{ node: "browser", action: "navigate", params: {} }] },
      executionPath: ["browser:navigate"],
      currentStepIndex: 1,
      scrapedData: [{ title: "price" }],
      searchResults: [],
      networkLog: [],
      result: { price: 42 },
      error: null,
    });
    vi.spyOn(GraphRegistry, "resolve").mockReturnValue({ invoke: graphInvoke } as never);

    vi.spyOn(AutomationService.prototype, "getRun").mockResolvedValue(run);
    vi.spyOn(AutomationService.prototype, "getVersion").mockResolvedValue(version);
    vi.spyOn(AutomationService.prototype, "transitionRun").mockImplementation(
      async (_orgId, _runId, _from, to) => ({ ...run, status: to }) as IRunData,
    );
    vi.spyOn(AutomationService.prototype, "startAttempt").mockResolvedValue({ _id: ATTEMPT } as never);
    vi.spyOn(AutomationService.prototype, "finishAttempt").mockResolvedValue();
    vi.spyOn(AutomationService.prototype, "saveSteps").mockResolvedValue();
    vi.spyOn(AutomationService.prototype, "saveEvidence").mockResolvedValue();
    vi.spyOn(AutomationService.prototype, "saveResult").mockResolvedValue();
    vi.spyOn(QuotaService.prototype, "admit").mockResolvedValue({ admitted: true });
    vi.spyOn(QuotaService.prototype, "heartbeat").mockResolvedValue(true);
    vi.spyOn(QuotaService.prototype, "release").mockResolvedValue(true);
    vi.spyOn(NotificationService.prototype, "handleRunOutcome").mockResolvedValue();
  });

  afterEach(() => vi.restoreAllMocks());

  it("fails closed when quota admission is denied and never invokes the graph", async () => {
    vi.spyOn(QuotaService.prototype, "admit").mockResolvedValue({ admitted: false, reason: "QUOTA_EXCEEDED" });
    await new RunRunner().execute(RUN, ORG);
    expect(GraphRegistry.resolve).not.toHaveBeenCalled();
    expect(AutomationService.prototype.transitionRun).toHaveBeenCalledWith(
      ORG, RUN, "queued", "failed", { error: "QUOTA_QUOTA_EXCEEDED" },
    );
  });

  it("records steps, evidence and a verified result before completing a run", async () => {
    await new RunRunner().execute(RUN, ORG, true);

    expect(graphInvoke).toHaveBeenCalledTimes(1);
    expect(AutomationService.prototype.saveSteps).toHaveBeenCalledWith(
      ORG, RUN, ATTEMPT, expect.arrayContaining([
        expect.objectContaining({ status: "completed", action: "navigate" }),
      ]),
    );
    expect(AutomationService.prototype.saveEvidence).toHaveBeenCalledWith(
      ORG, RUN, ATTEMPT, expect.arrayContaining([
        expect.objectContaining({ kind: "extracted_data" }),
      ]),
    );
    expect(AutomationService.prototype.saveResult).toHaveBeenCalledWith(
      ORG, RUN, expect.objectContaining({ verification: "verified" }), "verified",
    );
    expect(AutomationService.prototype.transitionRun).toHaveBeenCalledWith(
      ORG, RUN, "executing", "completed", {},
    );
    expect(QuotaService.prototype.release).toHaveBeenCalledWith(ORG, RUN);
    expect(QuotaService.prototype.admit).not.toHaveBeenCalled();
  });

  it("marks a run failed (not completed) when the graph reaches its end with an error", async () => {
    graphInvoke.mockResolvedValue({
      plan: null, executionPath: [], currentStepIndex: 0,
      scrapedData: [], searchResults: [], networkLog: [],
      result: null, error: "browser unavailable",
    });
    await new RunRunner().execute(RUN, ORG, true);
    expect(AutomationService.prototype.transitionRun).toHaveBeenCalledWith(
      ORG, RUN, "executing", "failed", { error: "browser unavailable" },
    );
  });
});
