// UNIT TESTS — Phase 6 scheduling & notifications (no external services)

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("bullmq", () => ({
  Queue: class {
    upsertJobScheduler = vi.fn().mockResolvedValue(undefined);
    removeJobScheduler = vi.fn().mockResolvedValue(undefined);
    close = vi.fn().mockResolvedValue(undefined);
  },
  Worker: class {
    on = vi.fn();
    close = vi.fn().mockResolvedValue(undefined);
  },
}));

import {
  evaluateCondition, resultHash,
} from "@/services/scheduling/domain/service.conditions";
import { signPayload } from "@/services/notifications/domain/service.webhooks";
import { notificationQuerySchema } from "@/services/notifications/api/schema.notifications";
import ScheduleService from "@/services/scheduling/domain/service.schedules";
import AutomationService from "@/services/automation/domain/service.automation";
import QuotaService from "@/services/quotas/domain/service.quotas";
import NotificationService from "@/services/notifications/domain/service.notifications";
import scheduleDispatcher from "@/services/scheduling/domain/service.dispatcher";
import runQueue from "@/services/automation/domain/queue.run";
import NotificationRecordService from "@/services/notifications/domain/service.notifications";

const ORG = "507f1f77bcf86cd799439012";
const SCHEDULE = "507f1f77bcf86cd799439031";
const RUN = "507f1f77bcf86cd799439021";

describe("monitoring conditions", () => {
  it("never alerts on the first successful run (no baseline)", () => {
    expect(evaluateCondition({ operator: "changed", field: "price" }, { price: 10 }, null)).toBe(false);
    expect(evaluateCondition({ operator: "changed", field: "price" }, { price: 10 }, { price: 10 })).toBe(false);
    expect(evaluateCondition({ operator: "changed", field: "price" }, { price: 11 }, { price: 10 })).toBe(true);
  });

  it("evaluates comparison and string operators on nested fields", () => {
    expect(evaluateCondition({ operator: "equals", field: "status", value: "ok" }, { status: "ok" }, null)).toBe(true);
    expect(evaluateCondition({ operator: "not_equals", field: "status", value: "ok" }, { status: "bad" }, null)).toBe(true);
    expect(evaluateCondition({ operator: "gt", field: "data.price", value: 100 }, { data: { price: 120 } }, null)).toBe(true);
    expect(evaluateCondition({ operator: "lt", field: "data.price", value: 100 }, { data: { price: 120 } }, null)).toBe(false);
    expect(evaluateCondition({ operator: "contains", field: "text", value: "change" }, { text: "price changed" }, null)).toBe(true);
    expect(evaluateCondition(null, { a: 1 }, { a: 2 })).toBe(false);
  });

  it("hashes results independent of key order", () => {
    expect(resultHash({ a: 1, b: 2 })).toBe(resultHash({ b: 2, a: 1 }));
    expect(resultHash({ a: 1 })).not.toBe(resultHash({ a: 2 }));
  });
});

describe("inbox query parsing", () => {
  it("parses boolean query strings correctly", () => {
    expect(notificationQuerySchema.parse({ unreadOnly: "false" }).unreadOnly).toBe(false);
    expect(notificationQuerySchema.parse({ unreadOnly: "true" }).unreadOnly).toBe(true);
  });
});

describe("webhook signing", () => {
  it("produces a stable HMAC that changes with the secret", () => {
    const first = signPayload("secret-a", 1000, "{}");
    expect(first).toMatch(/^sha256=[a-f0-9]{64}$/);
    expect(first).toBe(signPayload("secret-a", 1000, "{}"));
    expect(first).not.toBe(signPayload("secret-b", 1000, "{}"));
    expect(first).not.toBe(signPayload("secret-a", 1001, "{}"));
  });
});

describe("notification creation", () => {
  it("maps terminal statuses to dashboard events", async () => {
    const service = new NotificationRecordService();
    const create = vi.spyOn(service, "create").mockResolvedValue({} as never);
    vi.spyOn(ScheduleService.prototype, "get").mockResolvedValue(null);

    const run = {
      _id: RUN,
      orgId: ORG,
      automationId: "507f1f77bcf86cd799439010",
      versionId: "507f1f77bcf86cd799439011",
      status: "completed", requestedBy: "u", trigger: "manual",
    };
    await service.handleRunOutcome({
      run, status: "completed", verification: "verified", output: { price: 1 },
    });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ event: "run.completed" }));
  });
});

describe("schedule dispatch", () => {
  beforeEach(() => {
    vi.spyOn(ScheduleService.prototype, "get").mockResolvedValue({
      _id: SCHEDULE as never,
      orgId: ORG,
      automationId: "507f1f77bcf86cd799439010",
      name: "price watch",
      enabled: true,
      everyMs: 60_000,
      missedRunPolicy: "run_once",
      overlapPolicy: "skip",
      lastRunAt: null,
      lastRunKey: null,
      lastResultHash: null,
      createdBy: "user-1",
    });
    vi.spyOn(ScheduleService.prototype, "claimDispatch").mockResolvedValue({} as never);
    vi.spyOn(ScheduleService.prototype, "updateOne").mockResolvedValue();
    vi.spyOn(AutomationService.prototype, "listRuns").mockResolvedValue([]);
    vi.spyOn(AutomationService.prototype, "createRun").mockResolvedValue({
      run: { _id: RUN, orgId: ORG } as never, created: true,
    });
    vi.spyOn(QuotaService.prototype, "admit").mockResolvedValue({ admitted: true });
    vi.spyOn(runQueue, "enqueue").mockResolvedValue(RUN);
  });
  afterEach(() => vi.restoreAllMocks());

  it("creates exactly one scheduled run and enqueues it", async () => {
    await scheduleDispatcher.dispatch({ scheduleId: SCHEDULE, orgId: ORG, scheduledFor: 1000 });
    expect(AutomationService.prototype.createRun).toHaveBeenCalledWith(expect.objectContaining({
      orgId: ORG,
      trigger: "scheduled",
      scheduleId: SCHEDULE,
      idempotencyKey: `schedule:${SCHEDULE}:1000`,
    }));
    expect(runQueue.enqueue).toHaveBeenCalledWith({ orgId: ORG, runId: RUN, admitted: true });
  });

  it("does nothing when another run for the schedule is active", async () => {
    vi.spyOn(AutomationService.prototype, "listRuns").mockResolvedValue([{
      _id: RUN as never, orgId: ORG,
      automationId: "507f1f77bcf86cd799439010",
      versionId: "507f1f77bcf86cd799439011",
      status: "executing", requestedBy: "u", trigger: "scheduled",
      scheduleId: SCHEDULE,
    }]);
    await scheduleDispatcher.dispatch({ scheduleId: SCHEDULE, orgId: ORG, scheduledFor: 1000 });
    expect(AutomationService.prototype.createRun).not.toHaveBeenCalled();
  });

  it("rejects duplicate deliveries before creating a run", async () => {
    vi.spyOn(ScheduleService.prototype, "claimDispatch").mockResolvedValue(null);
    await scheduleDispatcher.dispatch({ scheduleId: SCHEDULE, orgId: ORG, scheduledFor: 1000 });
    expect(AutomationService.prototype.createRun).not.toHaveBeenCalled();
  });
});

describe("schedule validation", () => {
  it("requires exactly one interval strategy", async () => {
    const service = new ScheduleService();
    await expect(service.create({ orgId: ORG, automationId: "a", name: "s", createdBy: "u" } as never))
      .rejects.toThrow(/IntervalOrCron/);
  });
});
