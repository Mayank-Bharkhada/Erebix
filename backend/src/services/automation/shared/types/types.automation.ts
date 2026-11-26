// AUTOMATION DOMAIN TYPES (Phase 2)

import { Types } from "mongoose";

export type AutomationStatus = "active" | "inactive";
export type RunStatus =
  | "queued" | "planning" | "executing" | "completed" | "partial" | "failed" | "cancelled" | "waiting_for_user";
export type AttemptStatus = "running" | "succeeded" | "failed" | "interrupted";
export type StepStatus = "planned" | "executing" | "completed" | "failed" | "skipped";
export type EvidenceKind = "screenshot" | "extracted_data" | "browser_observation";
export type VerificationOutcome = "verified" | "partial" | "unverified";

export type LoginConfig = {
  website: string;
  loginUrl: string;
  usernameSelector?: string;
  passwordSelector?: string;
  submitSelector?: string;
  extraSteps?: Array<{ action: string; selector?: string; value?: string }>;
  postLoginSelector?: string;
  credentialRef?: string;
};

export type WorkflowConfig = {
  steps: Array<{
    node: "browser" | "scraper" | "auth" | "search" | "notify";
    action: string;
    params: Record<string, unknown>;
  }>;
};

export type IAutomationData = {
  _id?: Types.ObjectId;
  orgId: string;
  name: string;
  description: string;
  status: AutomationStatus;
  publishedVersionId?: Types.ObjectId | string;
  createdBy: string;
  createdAt?: Date;
  updatedAt?: Date;
};

export type IAutomationVersionData = {
  _id?: Types.ObjectId;
  orgId: string;
  automationId: Types.ObjectId | string;
  version: number;
  instructions: string;
  workflow: WorkflowConfig;
  loginConfig?: LoginConfig;
  createdBy: string;
  publishedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export type IRunData = {
  _id?: Types.ObjectId;
  orgId: string;
  automationId: Types.ObjectId | string;
  versionId: Types.ObjectId | string;
  status: RunStatus;
  requestedBy: string;
  trigger: "manual" | "scheduled";
  scheduleId?: string;
  idempotencyKey?: string;
  error?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
  startedAt?: Date | null;
  finishedAt?: Date | null;
};

export type IRunAttemptData = {
  _id?: Types.ObjectId;
  orgId: string;
  runId: Types.ObjectId | string;
  attemptNumber: number;
  status: AttemptStatus;
  error?: string | null;
  recoveryInfo?: Record<string, unknown>;
  startedAt?: Date;
  finishedAt?: Date | null;
};

export type IStepData = {
  _id?: Types.ObjectId;
  orgId: string;
  runId: Types.ObjectId | string;
  attemptId: Types.ObjectId | string;
  index: number;
  node: string;
  action: string;
  status: StepStatus;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export type IEvidenceData = {
  _id?: Types.ObjectId;
  orgId: string;
  runId: Types.ObjectId | string;
  stepId?: Types.ObjectId | string;
  kind: EvidenceKind;
  data: Record<string, unknown>;
  createdAt?: Date;
};

export type IResultData = {
  _id?: Types.ObjectId;
  orgId: string;
  runId: Types.ObjectId | string;
  output: Record<string, unknown>;
  verification: VerificationOutcome;
  verifiedAt?: Date;
  createdAt?: Date;
};
