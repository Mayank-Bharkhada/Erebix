// CREDENTIALS ROUTER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Router } from "express";

// CONTROLLER
import CredentialsController from "./controller.credentials";

// MIDDLEWARES
import {
  authMiddleware,
  tenantMiddleware,
} from "@/services/auth/api/middleware.auth";
import { routePermissions } from "@/services/auth/api/constants.auth";

/*----------------------------------
- ROUTER
----------------------------------*/

const credentialsRouter = Router();
const credentialsController = new CredentialsController();

// All credential routes require authentication + an active-org membership.
credentialsRouter.post(
  "/",
  authMiddleware(),
  tenantMiddleware(routePermissions.credentialWrite),
  credentialsController.create,
);

credentialsRouter.get(
  "/",
  authMiddleware(),
  tenantMiddleware(routePermissions.credentialRead),
  credentialsController.list,
);

credentialsRouter.put(
  "/:id",
  authMiddleware(),
  tenantMiddleware(routePermissions.credentialWrite),
  credentialsController.update,
);

credentialsRouter.delete(
  "/:id",
  authMiddleware(),
  tenantMiddleware(routePermissions.credentialWrite),
  credentialsController.revoke,
);

export default credentialsRouter;
