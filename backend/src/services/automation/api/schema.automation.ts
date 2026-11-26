// AUTOMATION API SCHEMA (Phase 2)

import { z } from "zod";
import type { LoginConfig, WorkflowConfig } from "@/services/automation/shared/types/types.automation";

const workflowStepSchema = z.object({
  node: z.enum(["browser", "scraper", "auth", "search", "notify"]),
  action: z.string().min(1),
  params: z.record(z.string(), z.unknown()).default({}),
});

const workflowSchema = z.object({
  steps: z.array(workflowStepSchema).default([]),
});

// Login configuration is stored with the automation version (never in app
// releases). Only a reference to a vault credential is allowed — no secrets.
export const loginConfigSchema = z.object({
  website: z.string().trim().min(1),
  loginUrl: z.string().url(),
  usernameSelector: z.string().min(1).optional(),
  passwordSelector: z.string().min(1).optional(),
  submitSelector: z.string().min(1).optional(),
  extraSteps: z.array(z.object({
    action: z.string().min(1),
    selector: z.string().min(1).optional(),
    value: z.string().optional(),
  })).default([]),
  postLoginSelector: z.string().min(1).optional(),
  credentialRef: z.string().trim().min(1).optional(),
});

export const createAutomationSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().default(""),
  instructions: z.string().min(1),
  workflow: workflowSchema,
  loginConfig: loginConfigSchema.optional(),
});

export const createVersionSchema = z.object({
  instructions: z.string().min(1),
  workflow: workflowSchema,
  loginConfig: loginConfigSchema.optional(),
});

export const createRunSchema = z.object({
  idempotencyKey: z.string().trim().min(1).optional(),
  versionId: z.string().trim().min(1).optional(),
  trigger: z.enum(["manual", "scheduled"]).default("manual"),
});

export type CreateAutomationBody = z.infer<typeof createAutomationSchema> & {
  workflow: WorkflowConfig;
  loginConfig?: LoginConfig;
};
export type CreateVersionBody = z.infer<typeof createVersionSchema> & {
  workflow: WorkflowConfig;
  loginConfig?: LoginConfig;
};
