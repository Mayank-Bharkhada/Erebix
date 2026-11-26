// NOTIFICATION API CONTROLLER (Phase 6)

import { Response } from "express";
import { ResponseHandler } from "@/shared/handlers/response.handler";
import RequestHandler from "@/shared/handlers/request.handler";
import { TenantRequest } from "@/services/auth/shared/types/types.auth";
import NotificationService from "@/services/notifications/domain/service.notifications";
import WebhookService from "@/services/notifications/domain/service.webhooks";
import {
  createWebhookSchema, updateWebhookSchema, notificationQuerySchema,
} from "./schema.notifications";

export default class NotificationController {
  private notifications = new NotificationService();
  private webhooks = new WebhookService();

  private ctx(req: TenantRequest) {
    return { orgId: req.tenant!.orgId.toString(), userId: req.user!._id!.toString() };
  }

  list = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = notificationQuerySchema.safeParse(req.query);
    if (!validation.success) return ResponseHandler.validationError(res, validation.error.message, validation.error);
    const { orgId } = this.ctx(req);
    return ResponseHandler.ok(res, "Notifications retrieved.", {
      notifications: await this.notifications.list(orgId, validation.data.unreadOnly, validation.data.limit),
    });
  });

  markRead = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    if (!(await this.notifications.markRead(orgId, String(req.params.id)))) {
      return ResponseHandler.notFound(res, "Notification not found.");
    }
    return ResponseHandler.ok(res, "Notification marked as read.", { id: String(req.params.id) });
  });

  listWebhooks = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    return ResponseHandler.ok(res, "Webhook endpoints retrieved.", {
      endpoints: await this.webhooks.listEndpoints(orgId),
    });
  });

  createWebhook = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = createWebhookSchema.safeParse(req.body);
    if (!validation.success) return ResponseHandler.validationError(res, validation.error.message, validation.error);
    const { orgId, userId } = this.ctx(req);
    const { endpoint, secret } = await this.webhooks.createEndpoint(
      orgId, validation.data.url, validation.data.events, userId,
    );
    return ResponseHandler.created(res, "Webhook endpoint created. Store this secret now — it is not returned again.", {
      endpoint, secret,
    });
  });

  setWebhookActive = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const validation = updateWebhookSchema.safeParse(req.body);
    if (!validation.success) return ResponseHandler.validationError(res, validation.error.message, validation.error);
    const { orgId } = this.ctx(req);
    if (!(await this.webhooks.setActive(orgId, String(req.params.id), validation.data.active))) {
      return ResponseHandler.notFound(res, "Webhook endpoint not found.");
    }
    return ResponseHandler.ok(res, "Webhook endpoint updated.", { id: String(req.params.id) });
  });

  deleteWebhook = RequestHandler.wrap(async (req: TenantRequest, res: Response) => {
    const { orgId } = this.ctx(req);
    if (!(await this.webhooks.removeEndpoint(orgId, String(req.params.id)))) {
      return ResponseHandler.notFound(res, "Webhook endpoint not found.");
    }
    return ResponseHandler.ok(res, "Webhook endpoint deleted.", { id: String(req.params.id) });
  });
}
