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
authRouter.post("/verifyToken", authMiddleware("user"), authController.verifyToken);

export default authRouter;
