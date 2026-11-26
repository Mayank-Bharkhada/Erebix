// SCHEDULE API SCHEMA (Phase 6)

import { z } from "zod";

const conditionSchema = z.object({
  field: z.string().trim().min(1).optional(),
  operator: z.enum(["changed", "equals", "not_equals", "gt", "lt", "contains"]),
  value: z.unknown().optional(),
});

export const createScheduleSchema = z.object({
  automationId: z.string().trim().min(1),
  versionId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1),
  everyMs: z.number().int().min(1000).optional(),
  cron: z.string().trim().min(1).optional(),
  timezone: z.string().trim().min(1).optional(),
  condition: conditionSchema.nullable().optional(),
  missedRunPolicy: z.enum(["run_once", "skip"]).optional(),
  overlapPolicy: z.enum(["skip", "queue"]).optional(),
}).refine((data) => Boolean(data.everyMs) !== Boolean(data.cron), {
  message: "Provide exactly one of everyMs or cron",
});

export const updateScheduleSchema = z.object({
  enabled: z.boolean().optional(),
  condition: conditionSchema.nullable().optional(),
});
