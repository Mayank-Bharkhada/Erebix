// NOTIFICATION SERVICE (Phase 6)
// One record per event; dashboard inbox + signed webhooks.

import { Logger } from "@/shared/utils/logger.util";
import { connections } from "@/shared/constants/db.constant";
import {
  INotificationRecordData, NotificationEvent,
} from "@/services/notifications/shared/types/types.notifications";
import WebhookService from "@/services/notifications/domain/service.webhooks";
import ScheduleService from "@/services/scheduling/domain/service.schedules";
import AutomationService from "@/services/automation/domain/service.automation";
import { evaluateCondition, resultHash } from "@/services/scheduling/domain/service.conditions";
import type { IRunData, IResultData } from "@/services/automation/shared/types/types.automation";
import type { RunStatus } from "@/services/automation/shared/types/types.automation";

const model = () => connections["auth"].model<INotificationRecordData>("NotificationRecord");

const RUN_EVENTS: Partial<Record<RunStatus, NotificationEvent>> = {
  completed: "run.completed",
  partial: "run.partial",
  failed: "run.failed",
  waiting_for_user: "run.waiting_for_user",
};

export default class NotificationService {
  private webhooks = new WebhookService();
  private schedules = new ScheduleService();
  private automation = new AutomationService();

  async create(input: {
    orgId: string;
    event: NotificationEvent;
    title: string;
    body: string;
    runId?: string;
    scheduleId?: string;
    data?: Record<string, unknown>;
  }): Promise<INotificationRecordData> {
    const record = await model().create({
      orgId: input.orgId,
      event: input.event,
      title: input.title,
      body: input.body,
      runId: input.runId,
      scheduleId: input.scheduleId,
      data: input.data ?? {},
      read: false,
      readAt: null,
    });
    // Delivery is independent of the Run outcome and never blocks it.
    void this.webhooks.dispatch(record).catch((error) => {
      Logger.warn(`Webhook dispatch failed for notification '${record._id}': ${error}`);
    });
    return record;
  }

  async list(orgId: string, unreadOnly = false, limit = 50): Promise<INotificationRecordData[]> {
    const filter: Record<string, unknown> = { orgId };
    if (unreadOnly) filter.read = false;
    return model().find(filter).sort({ createdAt: -1 }).limit(Math.min(Math.max(limit, 1), 200)).lean();
  }

  async markRead(orgId: string, notificationId: string): Promise<boolean> {
    const result = await model().updateOne(
      { _id: notificationId, orgId },
      { $set: { read: true, readAt: new Date() } },
    );
    return result.modifiedCount > 0;
  }

  /** Create run/monitoring notifications. Failures are logged and swallowed. */
  async handleRunOutcome(params: {
    run: IRunData;
    status: RunStatus;
    verification: string;
    output: Record<string, unknown>;
  }): Promise<void> {
    try {
      const { run, status, output } = params;
      const event = RUN_EVENTS[status];
      if (!event) return;

      await this.create({
        orgId: run.orgId,
        event,
        title: `Run ${status}`,
        body: `Automation run ${run._id!.toString()} finished as ${status} (${params.verification}).`,
        runId: run._id!.toString(),
        scheduleId: run.scheduleId,
        data: { verification: params.verification, trigger: run.trigger },
      });

      if (!run.scheduleId || (status !== "completed" && status !== "partial")) return;

      const schedule = await this.schedules.get(run.orgId, run.scheduleId);
      if (!schedule) return;
      const previous = await this.findPreviousResult(run);
      if (evaluateCondition(schedule.condition, output, previous)) {
        await this.create({
          orgId: run.orgId,
          event: "condition.triggered",
          title: "Monitoring condition triggered",
          body: `Schedule ${schedule.name} detected a change.`,
          runId: run._id!.toString(),
          scheduleId: run.scheduleId,
          data: { condition: schedule.condition },
        });
      }
      await this.schedules.updateResultState(run.orgId, run.scheduleId, resultHash(output));
    } catch (error) {
      Logger.warn(`NotificationService: failed to record run outcome: ${error}`);
    }
  }

  /** The previous successful output for the same schedule, excluding this run. */
  private async findPreviousResult(run: IRunData): Promise<unknown> {
    const runs = await this.automation.listRuns(run.orgId, String(run.automationId));
    const prior = runs.find((candidate) =>
      candidate.scheduleId === run.scheduleId
      && candidate._id!.toString() !== run._id!.toString()
      && (candidate.status === "completed" || candidate.status === "partial"),
    );
    if (!prior) return null;
    const result = await connections["auth"].model<IResultData>("Result")
      .findOne({ orgId: run.orgId, runId: prior._id }).lean();
    return result ? (result.output ?? null) : null;
  }
}
