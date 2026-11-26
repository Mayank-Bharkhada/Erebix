// NOTIFICATION API ROUTER (Phase 6)

import { Router } from "express";
import NotificationController from "./controller.notifications";
import { authMiddleware, tenantMiddleware } from "@/services/auth/api/middleware.auth";
import { routePermissions } from "@/services/auth/api/constants.auth";

const router = Router();
const controller = new NotificationController();

// Static routes before /:id
router.get("/webhooks", authMiddleware(), tenantMiddleware(routePermissions.orgManage), controller.listWebhooks);
router.post("/webhooks", authMiddleware(), tenantMiddleware(routePermissions.orgManage), controller.createWebhook);
router.patch("/webhooks/:id", authMiddleware(), tenantMiddleware(routePermissions.orgManage), controller.setWebhookActive);
router.delete("/webhooks/:id", authMiddleware(), tenantMiddleware(routePermissions.orgManage), controller.deleteWebhook);

router.get("/", authMiddleware(), tenantMiddleware(routePermissions.notificationRead), controller.list);
router.post("/:id/read", authMiddleware(), tenantMiddleware(routePermissions.notificationRead), controller.markRead);

export default router;
