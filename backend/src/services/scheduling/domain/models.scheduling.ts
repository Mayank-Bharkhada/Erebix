// SCHEDULING MODELS (Phase 6) — MongoDB is the source of truth.

import { Schema } from "mongoose";
import { IScheduleData } from "@/services/scheduling/shared/types/types.scheduling";

export const scheduleSchema = new Schema<IScheduleData>({
  orgId: { type: String, required: true, index: true },
  automationId: { type: Schema.Types.ObjectId, ref: "Automation", required: true },
  versionId: { type: Schema.Types.ObjectId, ref: "AutomationVersion" },
  name: { type: String, required: true, trim: true },
  enabled: { type: Boolean, default: true },
  everyMs: { type: Number, min: 1000 },
  cron: { type: String },
  timezone: { type: String },
  condition: { type: Schema.Types.Mixed, default: null },
  missedRunPolicy: { type: String, enum: ["run_once", "skip"], default: "run_once" },
  overlapPolicy: { type: String, enum: ["skip", "queue"], default: "skip" },
  nextRunAt: { type: Date, default: null },
  lastRunAt: { type: Date, default: null },
  lastRunKey: { type: String, default: null },
  lastResultHash: { type: String, default: null },
  createdBy: { type: String, required: true },
}, { timestamps: true });
scheduleSchema.index({ orgId: 1, enabled: 1, nextRunAt: 1 });
scheduleSchema.index({ orgId: 1, automationId: 1 });

export const schedulingModels = { Schedule: scheduleSchema } as const;
