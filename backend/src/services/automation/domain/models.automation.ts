// AUTOMATION MODELS (Phase 2)
// MongoDB owns all business state. Every record is org-scoped.

import { Schema } from "mongoose";
import {
  IAutomationData, IAutomationVersionData, IRunData, IRunAttemptData,
  IStepData, IEvidenceData, IResultData,
} from "@/services/automation/shared/types/types.automation";

export const automationSchema = new Schema<IAutomationData>({
  orgId: { type: String, required: true, index: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  status: { type: String, enum: ["active", "inactive"], default: "active" },
  publishedVersionId: { type: Schema.Types.ObjectId, ref: "AutomationVersion" },
  createdBy: { type: String, required: true },
}, { timestamps: true });
automationSchema.index({ orgId: 1, name: 1 });

export const automationVersionSchema = new Schema<IAutomationVersionData>({
  orgId: { type: String, required: true, index: true },
  automationId: { type: Schema.Types.ObjectId, ref: "Automation", required: true },
  version: { type: Number, required: true, immutable: true },
  instructions: { type: String, required: true, immutable: true },
  workflow: { type: Schema.Types.Mixed, required: true, immutable: true },
  loginConfig: { type: Schema.Types.Mixed, default: undefined, immutable: true },
  createdBy: { type: String, required: true, immutable: true },
  publishedAt: { type: Date, default: null },
}, { timestamps: true });
automationVersionSchema.index({ orgId: 1, automationId: 1, version: 1 }, { unique: true });

// An AutomationVersion is immutable once created. The only permitted mutation
// is stamping publishedAt when the version is published.
const immutableVersionUpdate = (): never => {
  throw new Error("AutomationVersionImmutable");
};
automationVersionSchema.pre(["updateOne", "updateMany", "findOneAndUpdate"], function () {
  const update = (this as { getUpdate?: () => Record<string, unknown> }).getUpdate?.() ?? {};
  const set = (update.$set ?? {}) as Record<string, unknown>;
  const keys = new Set([...Object.keys(update).filter((k) => !k.startsWith("$")), ...Object.keys(set)]);
  for (const key of keys) {
    if (key !== "publishedAt" && key !== "__v") immutableVersionUpdate();
  }
});
automationVersionSchema.pre(["deleteOne", "deleteMany", "findOneAndDelete"], immutableVersionUpdate);

export const runSchema = new Schema<IRunData>({
  orgId: { type: String, required: true, index: true },
  automationId: { type: Schema.Types.ObjectId, ref: "Automation", required: true },
  versionId: { type: Schema.Types.ObjectId, ref: "AutomationVersion", required: true },
  status: {
    type: String,
    enum: ["queued", "planning", "executing", "completed", "partial", "failed", "cancelled", "waiting_for_user"],
    default: "queued",
  },
  requestedBy: { type: String, required: true },
  trigger: { type: String, enum: ["manual", "scheduled"], default: "manual" },
  scheduleId: { type: String, default: undefined },
  idempotencyKey: { type: String, default: undefined },
  error: { type: String, default: null },
  startedAt: { type: Date, default: null },
  finishedAt: { type: Date, default: null },
}, { timestamps: true });
runSchema.index({ orgId: 1, status: 1 });
// A sparse compound index would still index keyless runs because `orgId` is
// present, producing duplicate `null` keys. A partial index excludes them.
runSchema.index(
  { orgId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $exists: true } },
    name: "orgId_1_idempotencyKey_1",
  },
);
runSchema.index({ orgId: 1, status: 1, updatedAt: 1 });

export const runAttemptSchema = new Schema<IRunAttemptData>({
  orgId: { type: String, required: true, index: true },
  runId: { type: Schema.Types.ObjectId, ref: "Run", required: true },
  attemptNumber: { type: Number, required: true },
  status: { type: String, enum: ["running", "succeeded", "failed", "interrupted"], default: "running" },
  error: { type: String, default: null },
  recoveryInfo: { type: Schema.Types.Mixed, default: {} },
  startedAt: { type: Date, default: Date.now },
  finishedAt: { type: Date, default: null },
}, { timestamps: true });
runAttemptSchema.index({ orgId: 1, runId: 1, attemptNumber: 1 }, { unique: true });

export const stepSchema = new Schema<IStepData>({
  orgId: { type: String, required: true, index: true },
  runId: { type: Schema.Types.ObjectId, ref: "Run", required: true },
  attemptId: { type: Schema.Types.ObjectId, ref: "RunAttempt", required: true },
  index: { type: Number, required: true },
  node: { type: String, required: true },
  action: { type: String, required: true },
  status: { type: String, enum: ["planned", "executing", "completed", "failed", "skipped"], default: "planned" },
  input: { type: Schema.Types.Mixed, default: {} },
  output: { type: Schema.Types.Mixed, default: {} },
  error: { type: String, default: null },
}, { timestamps: true });
stepSchema.index({ orgId: 1, runId: 1, index: 1 });

export const evidenceSchema = new Schema<IEvidenceData>({
  orgId: { type: String, required: true, index: true },
  runId: { type: Schema.Types.ObjectId, ref: "Run", required: true },
  stepId: { type: Schema.Types.ObjectId, ref: "Step" },
  kind: { type: String, enum: ["screenshot", "extracted_data", "browser_observation"], required: true },
  data: { type: Schema.Types.Mixed, required: true },
}, { timestamps: true });
evidenceSchema.index({ orgId: 1, runId: 1 });

export const resultSchema = new Schema<IResultData>({
  orgId: { type: String, required: true, index: true },
  runId: { type: Schema.Types.ObjectId, ref: "Run", required: true, unique: true },
  output: { type: Schema.Types.Mixed, default: {} },
  verification: { type: String, enum: ["verified", "partial", "unverified"], required: true },
  verifiedAt: { type: Date },
}, { timestamps: true });

export const automationModels = {
  Automation: automationSchema,
  AutomationVersion: automationVersionSchema,
  Run: runSchema,
  RunAttempt: runAttemptSchema,
  Step: stepSchema,
  Evidence: evidenceSchema,
  Result: resultSchema,
} as const;
