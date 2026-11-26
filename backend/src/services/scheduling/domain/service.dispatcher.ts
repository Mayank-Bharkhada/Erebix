// SCHEDULE DISPATCHER (Phase 6)
// MongoDB is the source of truth; BullMQ only dispatches scheduled instants.

import { Job, Queue, Worker } from "bullmq";
import { redisQueue } from "@/configs/redis.config";
import { Logger } from "@/shared/utils/logger.util";
import ScheduleService from "@/services/scheduling/domain/service.schedules";
import AutomationService from "@/services/automation/domain/service.automation";
import runQueue from "@/services/automation/domain/queue.run";
import QuotaService from "@/services/quotas/domain/service.quotas";
import {
  DispatchPayload, IScheduleData,
} from "@/services/scheduling/shared/types/types.scheduling";

export const SCHEDULE_QUEUE_NAME = "schedules";
export const DISPATCH_JOB = "dispatch-schedule";

const ACTIVE_RUN_STATUSES = new Set(["queued", "planning", "executing"]);

export class ScheduleDispatcher {
  private queue = new Queue<DispatchPayload>(SCHEDULE_QUEUE_NAME, { connection: redisQueue });
  private worker = new Worker<DispatchPayload>(
    SCHEDULE_QUEUE_NAME,
    // The actual scheduled instant comes from the job timestamp; the payload's
    // scheduledFor is only a fallback for manually enqueued dispatches.
    (job: Job<DispatchPayload>) => this.dispatch({
      ...job.data,
      scheduledFor: job.timestamp || job.data.scheduledFor || Date.now(),
    }),
    { connection: redisQueue, concurrency: 2 },
  );
  private schedules = new ScheduleService();
  private automation = new AutomationService();
  private quotas = new QuotaService();

  constructor() {
    this.worker.on("error", (error) => Logger.error(`Schedule worker error: ${error.message}`));
  }

  /** Rebuild all BullMQ schedulers from MongoDB after boot / Redis recovery. */
  async syncFromMongo(): Promise<number> {
    const schedules = await this.schedules.listEnabled();
    await Promise.all(schedules.map((schedule) => this.upsert(schedule)));
    return schedules.length;
  }

  async upsert(schedule: IScheduleData): Promise<void> {
    if (!schedule.enabled) return this.remove(schedule._id!.toString());
    const repeat = schedule.everyMs
      ? { every: schedule.everyMs }
      : { pattern: schedule.cron!, tz: schedule.timezone };
    await this.queue.upsertJobScheduler(
      schedule._id!.toString(),
      repeat,
      {
        name: DISPATCH_JOB,
        data: {
          scheduleId: schedule._id!.toString(),
          orgId: schedule.orgId,
          scheduledFor: Date.now(),
        },
      },
    );
  }

  async remove(scheduleId: string): Promise<void> {
    await this.queue.removeJobScheduler(scheduleId);
  }

  /** One scheduled instant → at most one Run (idempotency key + DB claim). */
  async dispatch(payload: DispatchPayload): Promise<void> {
    const schedule = await this.schedules.get(payload.orgId, payload.scheduleId);
    if (!schedule || !schedule.enabled) return;

    if (schedule.overlapPolicy === "skip") {
      const active = await this.automation.listRuns(schedule.orgId, String(schedule.automationId));
      if (active.some((run) => run.scheduleId === schedule._id!.toString() && ACTIVE_RUN_STATUSES.has(run.status))) {
        Logger.info(`Schedule '${schedule._id}' skipped: previous run still active.`);
        return;
      }
    }

    const claimed = await this.schedules.claimDispatch(schedule._id!.toString(), payload.scheduledFor);
    if (!claimed) return; // duplicate delivery

    const result = await this.automation.createRun({
      orgId: schedule.orgId,
      automationId: String(schedule.automationId),
      versionId: schedule.versionId ? String(schedule.versionId) : undefined,
      requestedBy: schedule.createdBy,
      trigger: "scheduled",
      scheduleId: schedule._id!.toString(),
      idempotencyKey: `schedule:${schedule._id}:${payload.scheduledFor}`,
    });
    const runId = result.run._id!.toString();

    const decision = await this.quotas.admit(schedule.orgId, runId);
    if (!decision.admitted) {
      await this.automation.transitionRun(schedule.orgId, runId, "queued", "failed", {
        error: `QUOTA_${decision.reason}`,
      });
      return;
    }

    await runQueue.enqueue({ orgId: schedule.orgId, runId, admitted: true });
    if (schedule.everyMs) {
      await this.schedules.updateOne(schedule._id!.toString(), {
        nextRunAt: new Date(Date.now() + schedule.everyMs),
      });
    }
  }

  async close(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
  }
}

export default new ScheduleDispatcher();
