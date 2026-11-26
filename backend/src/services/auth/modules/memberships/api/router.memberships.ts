// MEMBERSHIP ROUTER FILE

import { Router } from "express";

import MembershipController from "./controller.memberships";
import {
  authMiddleware,
  tenantMiddleware,
} from "@/services/auth/api/middleware.auth";
import { routePermissions } from "@/services/auth/api/constants.auth";

const membershipRouter = Router();
const controller = new MembershipController();

// All routes require auth + active membership + org-scoped permission.
membershipRouter.get(
  "/",
  authMiddleware(),
  tenantMiddleware(routePermissions.memberRead),
  controller.list,
);
membershipRouter.post(
  "/",
  authMiddleware(),
  tenantMiddleware(routePermissions.memberManage),
  controller.add,
);
membershipRouter.put(
  "/:id/role",
  authMiddleware(),
  tenantMiddleware(routePermissions.memberManage),
  controller.changeRole,
);
membershipRouter.delete(
  "/:id",
  authMiddleware(),
  tenantMiddleware(routePermissions.memberManage),
  controller.remove,
);
membershipRouter.post(
  "/transfer-ownership",
  authMiddleware(),
  tenantMiddleware(routePermissions.ownershipTransfer),
  controller.transferOwnership,
);

export default membershipRouter;
