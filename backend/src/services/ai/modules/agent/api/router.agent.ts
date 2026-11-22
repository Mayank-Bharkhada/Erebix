// AGENT ROUTER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Router } from "express";

// CONTROLLER
import AgentController from "./controller.agent";

// MIDDLEWARES
import { authMiddleware } from "@/services/auth/api/middleware.auth";

/*----------------------------------
- ROUTER
----------------------------------*/

const agentRouter = Router();
const agentController = new AgentController();

// All agent routes require authentication
agentRouter.post(
  "/tasks",
  authMiddleware("user"),
  agentController.createTask,
);

agentRouter.post(
  "/tasks/:id/run",
  authMiddleware("user"),
  agentController.runTask,
);

agentRouter.get(
  "/tasks",
  authMiddleware("user"),
  agentController.listTasks,
);

agentRouter.get(
  "/tasks/:id",
  authMiddleware("user"),
  agentController.getTask,
);

agentRouter.delete(
  "/tasks/:id",
  authMiddleware("user"),
  agentController.cancelTask,
);

export default agentRouter;
