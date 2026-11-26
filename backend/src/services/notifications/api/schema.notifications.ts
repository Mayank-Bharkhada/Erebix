// NOTIFICATION API SCHEMA (Phase 6)

import { z } from "zod";
import { NOTIFICATION_EVENTS } from "@/services/notifications/shared/types/types.notifications";

export const createWebhookSchema = z.object({
  url: z.string().url(),
  events: z.array(z.enum(NOTIFICATION_EVENTS as [string, ...string[]])).min(1),
});

export const updateWebhookSchema = z.object({ active: z.boolean() });

export const notificationQuerySchema = z.object({
  unreadOnly: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
