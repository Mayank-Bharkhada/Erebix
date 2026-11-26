// AUTOMATION ROUTER (Phase 2)

import { Router } from "express";
import AutomationController from "./controller.automation";
import { authMiddleware, tenantMiddleware } from "@/services/auth/api/middleware.auth";
import { routePermissions } from "@/services/auth/api/constants.auth";

const router = Router();
const controller = new AutomationController();

// Static run routes must be registered before /:id to avoid being captured
// by the automation-id parameter.
router.get("/runs/all", authMiddleware(), tenantMiddleware(routePermissions.runRead), controller.listRuns);
router.get("/runs/:id", authMiddleware(), tenantMiddleware(routePermissions.runRead), controller.getRun);
router.post("/runs/:id/start", authMiddleware(), tenantMiddleware(routePermissions.runCreate), controller.run);
router.delete("/runs/:id", authMiddleware(), tenantMiddleware(routePermissions.runCancel), controller.cancel);

router.get("/", authMiddleware(), tenantMiddleware(routePermissions.automationRead), controller.list);
router.post("/", authMiddleware(), tenantMiddleware(routePermissions.automationWrite), controller.create);

router.get("/:id", authMiddleware(), tenantMiddleware(routePermissions.automationRead), controller.get);
router.get("/:id/versions", authMiddleware(), tenantMiddleware(routePermissions.automationRead), controller.listVersions);
router.post("/:id/versions", authMiddleware(), tenantMiddleware(routePermissions.automationWrite), controller.createVersion);
router.post("/:id/versions/:versionId/publish", authMiddleware(), tenantMiddleware(routePermissions.automationPublish), controller.publishVersion);
router.post("/:id/runs", authMiddleware(), tenantMiddleware(routePermissions.runCreate), controller.createRun);

export default router;
