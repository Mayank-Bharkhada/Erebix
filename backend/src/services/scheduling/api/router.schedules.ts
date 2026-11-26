// SCHEDULE API ROUTER (Phase 6)

import { Router } from "express";
import ScheduleController from "./controller.schedules";
import { authMiddleware, tenantMiddleware } from "@/services/auth/api/middleware.auth";
import { routePermissions } from "@/services/auth/api/constants.auth";

const router = Router();
const controller = new ScheduleController();

router.get("/", authMiddleware(), tenantMiddleware(routePermissions.automationRead), controller.list);
router.post("/", authMiddleware(), tenantMiddleware(routePermissions.automationWrite), controller.create);
router.get("/:id", authMiddleware(), tenantMiddleware(routePermissions.automationRead), controller.get);
router.patch("/:id", authMiddleware(), tenantMiddleware(routePermissions.automationWrite), controller.update);
router.delete("/:id", authMiddleware(), tenantMiddleware(routePermissions.automationWrite), controller.remove);

export default router;
