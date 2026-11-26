// NOTIFICATION MODELS (Phase 6)

import { Schema } from "mongoose";
import {
  INotificationRecordData, IWebhookEndpointData, IWebhookDeliveryData,
} from "@/services/notifications/shared/types/types.notifications";

export const notificationRecordSchema = new Schema<INotificationRecordData>({
  orgId: { type: String, required: true, index: true },
  event: { type: String, required: true },
  runId: { type: String },
  scheduleId: { type: String },
  title: { type: String, required: true },
  body: { type: String, required: true },
  data: { type: Schema.Types.Mixed, default: {} },
  read: { type: Boolean, default: false },
  readAt: { type: Date, default: null },
}, { timestamps: true });
notificationRecordSchema.index({ orgId: 1, read: 1, createdAt: -1 });

export const webhookEndpointSchema = new Schema<IWebhookEndpointData>({
  orgId: { type: String, required: true, index: true },
  url: { type: String, required: true },
  events: { type: [String], required: true },
  secretEncrypted: { type: String, required: true },
  iv: { type: String, required: true },
  authTag: { type: String, required: true },
  active: { type: Boolean, default: true },
  failureCount: { type: Number, default: 0 },
  createdBy: { type: String, required: true },
}, { timestamps: true });
webhookEndpointSchema.index({ orgId: 1, active: 1 });

export const webhookDeliverySchema = new Schema<IWebhookDeliveryData>({
  orgId: { type: String, required: true, index: true },
  endpointId: { type: Schema.Types.ObjectId, ref: "WebhookEndpoint", required: true },
  notificationId: { type: Schema.Types.ObjectId, ref: "NotificationRecord" },
  event: { type: String, required: true },
  status: { type: String, enum: ["pending", "delivered", "failed"], default: "pending" },
  attempts: { type: Number, default: 0 },
  responseStatus: { type: Number, default: null },
  error: { type: String, default: null },
  nextAttemptAt: { type: Date, default: null },
}, { timestamps: true });
webhookDeliverySchema.index({ orgId: 1, status: 1, nextAttemptAt: 1 });

export const notificationModels = {
  NotificationRecord: notificationRecordSchema,
  WebhookEndpoint: webhookEndpointSchema,
  WebhookDelivery: webhookDeliverySchema,
} as const;
