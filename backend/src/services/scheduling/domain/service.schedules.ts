// SCHEDULE SERVICE (Phase 6)

import { Types } from "mongoose";
import { connections } from "@/shared/constants/db.constant";
import {
  IScheduleData, CreateScheduleInput, MonitoringCondition,
} from "@/services/scheduling/shared/types/types.scheduling";

const model = () => connections["auth"].model<IScheduleData>("Schedule");

export default class ScheduleService {
  async create(input: CreateScheduleInput): Promise<IScheduleData> {
    if (!input.everyMs && !input.cron) throw new Error("ScheduleNeedsIntervalOrCron");
    if (input.everyMs && input.cron) throw new Error("ScheduleIntervalAndCronAreExclusive");
    if (input.everyMs && input.everyMs < 1000) throw new Error("ScheduleIntervalTooShort");
    const automation = await connections["auth"].model("Automation").findOne({
      _id: input.automationId, orgId: input.orgId,
    }).lean();
    if (!automation) throw new Error("AutomationNotFound");

    return model().create({
      ...input,
      automationId: new Types.ObjectId(input.automationId),
      versionId: input.versionId ? new Types.ObjectId(input.versionId) : undefined,
      condition: input.condition ?? null,
      enabled: true,
      nextRunAt: input.everyMs ? new Date(Date.now() + input.everyMs) : null,
      lastRunAt: null,
      lastRunKey: null,
      lastResultHash: null,
    });
  }

  async list(orgId: string, automationId?: string): Promise<IScheduleData[]> {
    const filter: Record<string, unknown> = { orgId };
    if (automationId) filter.automationId = automationId;
    return model().find(filter).sort({ createdAt: -1 }).lean();
  }

  async get(orgId: string, scheduleId: string): Promise<IScheduleData | null> {
    return model().findOne({ _id: scheduleId, orgId }).lean();
  }

  async setEnabled(orgId: string, scheduleId: string, enabled: boolean): Promise<IScheduleData | null> {
    const current = await this.get(orgId, scheduleId);
    if (!current) return null;
    const nextRunAt = enabled && current.everyMs ? new Date(Date.now() + current.everyMs) : null;
    return model().findOneAndUpdate(
      { _id: scheduleId, orgId },
      { $set: { enabled, nextRunAt } },
      { new: true },
    ).lean();
  }

  async updateCondition(orgId: string, scheduleId: string, condition: MonitoringCondition | null): Promise<IScheduleData | null> {
    return model().findOneAndUpdate(
      { _id: scheduleId, orgId }, { $set: { condition } }, { new: true },
    ).lean();
  }

  async updateOne(scheduleId: string, patch: Partial<IScheduleData>): Promise<void> {
    await model().updateOne({ _id: scheduleId }, { $set: patch });
  }

  async remove(orgId: string, scheduleId: string): Promise<boolean> {
    const result = await model().deleteOne({ _id: scheduleId, orgId });
    return result.deletedCount > 0;
  }

  listEnabled(): Promise<IScheduleData[]> {
    return model().find({ enabled: true }).lean();
  }

  /** Idempotent dispatch marker: the same scheduled instant never creates two runs. */
  async claimDispatch(scheduleId: string, scheduledFor: number): Promise<IScheduleData | null> {
    const runKey = `schedule:${scheduleId}:${scheduledFor}`;
    return model().findOneAndUpdate(
      { _id: scheduleId, $or: [{ lastRunKey: { $ne: runKey } }, { lastRunKey: null }] },
      { $set: { lastRunKey: runKey, lastRunAt: new Date(scheduledFor) } },
      { new: true },
    ).lean();
  }

  async updateResultState(orgId: string, scheduleId: string, hash: string): Promise<void> {
    await model().updateOne({ _id: scheduleId, orgId }, { $set: { lastResultHash: hash } });
  }

  advanceNextRun(schedule: IScheduleData): Date | null {
    if (!schedule.enabled || !schedule.everyMs) return null;
    return new Date(Date.now() + schedule.everyMs);
  }
}
