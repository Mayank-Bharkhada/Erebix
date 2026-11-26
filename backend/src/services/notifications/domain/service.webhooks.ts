// WEBHOOK DELIVERY (Phase 6)
// Signed payloads, bounded retries, per-event delivery records.
// Delivery failures never change the underlying Run outcome.

import { createHmac, randomBytes } from "crypto";
import axios from "axios";
import { Types } from "mongoose";
import { connections } from "@/shared/constants/db.constant";
import VaultModule from "@/services/credentials/modules/vault/domain/service.vault";
import {
  INotificationRecordData, IWebhookEndpointData, IWebhookDeliveryData,
} from "@/services/notifications/shared/types/types.notifications";

const model = <T>(name: string) => connections["auth"].model<T>(name);
const MAX_ATTEMPTS = 3;

export const signPayload = (secret: string, timestamp: number, payload: string): string =>
  `sha256=${createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex")}`;

export default class WebhookService {
  /** Secret is returned exactly once; stored encrypted at rest. */
  async createEndpoint(
    orgId: string,
    url: string,
    events: string[],
    createdBy: string,
  ): Promise<{ endpoint: IWebhookEndpointData; secret: string }> {
    const secret = randomBytes(32).toString("hex");
    const encrypted = VaultModule.encrypt(secret);
    const endpoint = await model<IWebhookEndpointData>("WebhookEndpoint").create({
      orgId, url, events,
      secretEncrypted: encrypted.encryptedValue,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
      active: true,
      failureCount: 0,
      createdBy,
    });
    return { endpoint, secret };
  }

  async listEndpoints(orgId: string): Promise<Array<Omit<IWebhookEndpointData, "secretEncrypted" | "iv" | "authTag">>> {
    const endpoints = await model<IWebhookEndpointData>("WebhookEndpoint")
      .find({ orgId })
      .select("-secretEncrypted -iv -authTag")
      .lean();
    return endpoints;
  }

  async setActive(orgId: string, endpointId: string, active: boolean): Promise<boolean> {
    const result = await model<IWebhookEndpointData>("WebhookEndpoint").updateOne(
      { _id: endpointId, orgId }, { $set: { active } },
    );
    return result.modifiedCount > 0;
  }

  async removeEndpoint(orgId: string, endpointId: string): Promise<boolean> {
    const result = await model<IWebhookEndpointData>("WebhookEndpoint").deleteOne({ _id: endpointId, orgId });
    return result.deletedCount > 0;
  }

  /** Best-effort delivery with retries. Never throws to the caller. */
  async dispatch(notification: INotificationRecordData): Promise<void> {
    const endpoints = await model<IWebhookEndpointData>("WebhookEndpoint").find({
      orgId: notification.orgId, active: true,
    }).lean();

    await Promise.all(endpoints
      .filter((endpoint) => endpoint.events.includes("*") || endpoint.events.includes(notification.event))
      .map((endpoint) => this.deliver(endpoint, notification).catch(() => undefined)));
  }

  private async deliver(
    endpoint: IWebhookEndpointData,
    notification: INotificationRecordData,
  ): Promise<void> {
    const delivery = await model<IWebhookDeliveryData>("WebhookDelivery").create({
      orgId: endpoint.orgId,
      endpointId: endpoint._id as Types.ObjectId,
      notificationId: notification._id as Types.ObjectId,
      event: notification.event,
      status: "pending",
      attempts: 0,
    });
    const payload = JSON.stringify({
      id: notification._id?.toString(),
      event: notification.event,
      runId: notification.runId,
      scheduleId: notification.scheduleId,
      title: notification.title,
      body: notification.body,
      data: notification.data,
      createdAt: notification.createdAt,
    });

    let secret = "";
    try {
      secret = VaultModule.decrypt({
        encryptedValue: endpoint.secretEncrypted,
        iv: endpoint.iv,
        authTag: endpoint.authTag,
      });
    } catch {
      await this.finishDelivery(endpoint.orgId, delivery._id!.toString(), "failed", 0, null, "SecretDecryptionFailed");
      return;
    }

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const timestamp = Date.now();
      try {
        const response = await axios.post(endpoint.url, payload, {
          headers: {
            "Content-Type": "application/json",
            "X-Erebix-Event": notification.event,
            "X-Erebix-Timestamp": String(timestamp),
            "X-Erebix-Signature": signPayload(secret, timestamp, payload),
          },
          timeout: 10_000,
        });
        await this.finishDelivery(endpoint.orgId, delivery._id!.toString(), "delivered", attempt, response.status, null);
        await model<IWebhookEndpointData>("WebhookEndpoint").updateOne(
          { _id: endpoint._id, orgId: endpoint.orgId }, { $set: { failureCount: 0 } },
        );
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const status = axios.isAxiosError(error) ? (error.response?.status ?? null) : null;
        if (attempt === MAX_ATTEMPTS) {
          await this.finishDelivery(endpoint.orgId, delivery._id!.toString(), "failed", attempt, status, message);
          await model<IWebhookEndpointData>("WebhookEndpoint").updateOne(
            { _id: endpoint._id, orgId: endpoint.orgId }, { $inc: { failureCount: 1 } },
          );
        } else {
          await model<IWebhookDeliveryData>("WebhookDelivery").updateOne(
            { _id: delivery._id, orgId: endpoint.orgId },
            { $set: {
              attempts: attempt, status: "pending", error: message,
              nextAttemptAt: new Date(Date.now() + 2 ** attempt * 1000),
            } },
          );
          await new Promise((resolve) => setTimeout(resolve, 2 ** attempt * 1000));
        }
      }
    }
  }

  private async finishDelivery(
    orgId: string,
    deliveryId: string,
    status: "delivered" | "failed",
    attempts: number,
    responseStatus: number | null,
    error: string | null,
  ): Promise<void> {
    await model<IWebhookDeliveryData>("WebhookDelivery").updateOne(
      { _id: deliveryId, orgId },
      { $set: { status, attempts, responseStatus, error, nextAttemptAt: null } },
    );
  }
}
