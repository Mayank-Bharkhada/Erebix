// NOTIFICATION TYPES (Phase 6)

import { Types } from "mongoose";

export type NotificationEvent =
  | "run.completed" | "run.failed" | "run.partial" | "run.waiting_for_user"
  | "condition.triggered" | "content.changed" | "auth.required" | "schedule.issue";

export const NOTIFICATION_EVENTS: NotificationEvent[] = [
  "run.completed", "run.failed", "run.partial", "run.waiting_for_user",
  "condition.triggered", "content.changed", "auth.required", "schedule.issue",
];

export type INotificationRecordData = {
  _id?: Types.ObjectId;
  orgId: string;
  event: NotificationEvent;
  runId?: string;
  scheduleId?: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  read: boolean;
  readAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export type IWebhookEndpointData = {
  _id?: Types.ObjectId;
  orgId: string;
  url: string;
  events: string[];
  secretEncrypted: string;
  iv: string;
  authTag: string;
  active: boolean;
  failureCount: number;
  createdBy: string;
  createdAt?: Date;
  updatedAt?: Date;
};

export type WebhookDeliveryStatus = "pending" | "delivered" | "failed";

export type IWebhookDeliveryData = {
  _id?: Types.ObjectId;
  orgId: string;
  endpointId: Types.ObjectId | string;
  notificationId?: Types.ObjectId | string;
  event: NotificationEvent;
  status: WebhookDeliveryStatus;
  attempts: number;
  responseStatus?: number | null;
  error?: string | null;
  nextAttemptAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
};
