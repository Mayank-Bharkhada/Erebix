// API ROUTER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Router } from "express";

// HANDLERS
import { ResponseHandler } from "@/shared/handlers/response.handler";

// MIDDLEWARES
import { authMiddleware } from "@/services/auth/api/middleware.auth";

// ROUTERS
import authRouter from "@/services/auth/api/router.auth";
import tokenRouter from "@/services/auth/modules/tokens/api/router.tokens";
import agentRouter from "@/services/ai/modules/agent/api/router.agent";
import credentialsRouter from "@/services/credentials/api/router.credentials";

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

// Tokens — requires authenticated user
apiRouter.use("/tokens", authMiddleware("user"), tokenRouter);

// Agent — requires authenticated user
apiRouter.use("/agent", agentRouter);

// Credentials — requires authenticated user
apiRouter.use("/credentials", credentialsRouter);

export default apiRouter;
