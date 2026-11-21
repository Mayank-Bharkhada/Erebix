// AUTH CONTROLLER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Request, Response } from "express";

// HANDLERS
import { ResponseHandler } from "@/shared/handlers/response.handler";
import RequestHandler from "@/shared/handlers/request.handler";

// SCHEMA
import { signInSchema } from "./schema.auth";

// SERVICE
import AuthService from "../domain/service.auth";

/*----------------------------------
- CONTROLLER
----------------------------------*/

export default class AuthController {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  // POST /auth/signin
  signIn = RequestHandler.wrap(async (req: Request, res: Response) => {
    const validation = await signInSchema.safeParseAsync(req.body);
    if (!validation.success) {
      return ResponseHandler.validationError(
        res,
        validation.error.message,
        validation.error,
      );
    }

    const { email, password } = validation.data;
    const result = await this.authService.signIn(email, password);

    if (!result) {
      return ResponseHandler.unauthorized(res, "Incorrect Password.");
    }

    return ResponseHandler.ok(res, "SignIn successful", result);
  });

  // POST /auth/verifyToken — protected, token already validated by middleware
  verifyToken = RequestHandler.wrap(async (_: Request, res: Response) => {
    return ResponseHandler.ok(res, "Auth Token is valid.", { valid: true });
  });
}
