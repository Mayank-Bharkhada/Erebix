// API ROUTER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Router } from "express";

// HANDLERS
import { ResponseHandler } from "@/shared/handlers/response.handler";

// MIDDLEWARES
import {
  authMiddleware,
  tenantMiddleware,
} from "@/services/auth/api/middleware.auth";

// ROUTERS
import authRouter from "@/services/auth/api/router.auth";
import membershipRouter from "@/services/auth/modules/memberships/api/router.memberships";
import organizationRouter from "@/services/auth/modules/organizations/api/router.organizations";
import tokenRouter from "@/services/auth/modules/tokens/api/router.tokens";
import agentRouter from "@/services/ai/modules/agent/api/router.agent";
import credentialsRouter from "@/services/credentials/api/router.credentials";
import automationRouter from "@/services/automation/api/router.automation";
import scheduleRouter from "@/services/scheduling/api/router.schedules";
import notificationRouter from "@/services/notifications/api/router.notifications";

/*----------------------------------
- ROUTER
----------------------------------*/

const apiRouter = Router();

// API-level health check
apiRouter.get("/health", (req, res) =>
  ResponseHandler.ok(res, "API is healthy", {
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: "1.0.0",
  })
);

// Auth — public routes
apiRouter.use("/auth", authRouter);

// Organization membership management — P1-10
apiRouter.use("/organizations/members", membershipRouter);

// Organization usage / quota visibility — Phase 3
apiRouter.use("/organizations", organizationRouter);

// Tokens — requires authenticated user + active org membership
apiRouter.use("/tokens", authMiddleware(), tenantMiddleware(), tokenRouter);

// Agent — requires authenticated user
apiRouter.use("/agent", agentRouter);

// Credentials — requires authenticated user
apiRouter.use("/credentials", credentialsRouter);

// Automations / Runs — Phase 2 durable execution
apiRouter.use("/automations", automationRouter);

// Schedules and notifications — Phase 6
apiRouter.use("/schedules", scheduleRouter);
apiRouter.use("/notifications", notificationRouter);

export default apiRouter;
