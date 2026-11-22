// CREDENTIALS ROUTER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Router } from "express";

// CONTROLLER
import CredentialsController from "./controller.credentials";

// MIDDLEWARES
import { authMiddleware } from "@/services/auth/api/middleware.auth";

/*----------------------------------
- ROUTER
----------------------------------*/

const credentialsRouter = Router();
const credentialsController = new CredentialsController();

// All credential routes require authentication
credentialsRouter.post(
  "/",
  authMiddleware("user"),
  credentialsController.create,
);

credentialsRouter.get(
  "/",
  authMiddleware("user"),
  credentialsController.list,
);

credentialsRouter.put(
  "/:id",
  authMiddleware("user"),
  credentialsController.update,
);

credentialsRouter.delete(
  "/:id",
  authMiddleware("user"),
  credentialsController.revoke,
);

export default credentialsRouter;
