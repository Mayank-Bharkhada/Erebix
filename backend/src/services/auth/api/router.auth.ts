// AUTH ROUTER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Router } from "express";

// CONTROLLER
import AuthController from "./controller.auth";

// MIDDLEWARES
import { authMiddleware } from "@/services/auth/api/middleware.auth";

/*----------------------------------
- ROUTER
----------------------------------*/

const authRouter = Router();
const authController = new AuthController();

// Public
authRouter.post("/signin", authController.signIn);

// Protected — valid token required
authRouter.post("/verifyToken", authMiddleware(), authController.verifyToken);

// P1-05 — current identity and org switching
authRouter.get("/me", authMiddleware(), authController.me);
authRouter.post("/switch-org", authMiddleware(), authController.switchOrg);

export default authRouter;
