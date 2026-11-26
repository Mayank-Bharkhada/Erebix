// SCHEDULING TYPES (Phase 6)

import { Types } from "mongoose";

export type ScheduleStatus = "active" | "paused";
export type OverlapPolicy = "skip" | "queue";
export type MissedRunPolicy = "run_once" | "skip";

export type MonitoringCondition = {
  field?: string;
  operator: "changed" | "equals" | "not_equals" | "gt" | "lt" | "contains";
  value?: unknown;
};

export type IScheduleData = {
  _id?: Types.ObjectId;
  orgId: string;
  automationId: Types.ObjectId | string;
  versionId?: Types.ObjectId | string | null;
  name: string;
  enabled: boolean;
  everyMs?: number;
  cron?: string;
  timezone?: string;
  condition?: MonitoringCondition | null;
  missedRunPolicy: MissedRunPolicy;
  overlapPolicy: OverlapPolicy;
  nextRunAt: Date | null;
  lastRunAt: Date | null;
  lastRunKey: string | null;
  lastResultHash: string | null;
  createdBy: string;
  createdAt?: Date;
  updatedAt?: Date;
};

export type CreateScheduleInput = {
  orgId: string;
  automationId: string;
  versionId?: string;
  name: string;
  everyMs?: number;
  cron?: string;
  timezone?: string;
  condition?: MonitoringCondition | null;
  missedRunPolicy?: MissedRunPolicy;
  overlapPolicy?: OverlapPolicy;
  createdBy: string;
};

export type DispatchPayload = {
  scheduleId: string;
  orgId: string;
  scheduledFor: number;
};
