// TOKENS ROUTER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Router } from "express";

// CONTROLLER
import TokenController from "./controller.tokens";

// MIDDLEWARES
import { authMiddleware } from "@/services/auth/api/middleware.auth";

/*----------------------------------
- ROUTER
----------------------------------*/

const tokenRouter = Router();
const tokenController = new TokenController();

// Protected — requires valid user token
tokenRouter.get("/verifyAuth", authMiddleware("user"), tokenController.verifyToken);

export default tokenRouter;
