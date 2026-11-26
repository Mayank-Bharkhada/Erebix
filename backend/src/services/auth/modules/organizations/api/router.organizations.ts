// ORGANIZATION API ROUTER (Phase 3)

import { Router } from "express";
import OrganizationController from "./controller.organizations";
import { authMiddleware, tenantMiddleware } from "@/services/auth/api/middleware.auth";
import { routePermissions } from "@/services/auth/api/constants.auth";

const router = Router();
const controller = new OrganizationController();

router.get("/usage", authMiddleware(), tenantMiddleware(routePermissions.orgRead), controller.usage);

export default router;
