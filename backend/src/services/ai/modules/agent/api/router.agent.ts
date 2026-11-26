// AGENT ROUTER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Router } from "express";

// CONTROLLER
import AgentController from "./controller.agent";

// MIDDLEWARES
import {
  authMiddleware,
  tenantMiddleware,
} from "@/services/auth/api/middleware.auth";
import { routePermissions } from "@/services/auth/api/constants.auth";

/*----------------------------------
- ROUTER
----------------------------------*/

const agentRouter = Router();
const agentController = new AgentController();

// All agent routes require authentication + a valid active-org membership.
agentRouter.post(
  "/tasks",
  authMiddleware(),
  tenantMiddleware(routePermissions.taskCreate),
  agentController.createTask,
);

agentRouter.post(
  "/tasks/:id/run",
  authMiddleware(),
  tenantMiddleware(routePermissions.taskCreate),
  agentController.runTask,
);

agentRouter.get(
  "/tasks",
  authMiddleware(),
  tenantMiddleware(routePermissions.taskRead),
  agentController.listTasks,
);

agentRouter.get(
  "/tasks/:id",
  authMiddleware(),
  tenantMiddleware(routePermissions.taskRead),
  agentController.getTask,
);

agentRouter.delete(
  "/tasks/:id",
  authMiddleware(),
  tenantMiddleware(routePermissions.taskCancel),
  agentController.cancelTask,
);

export default agentRouter;
