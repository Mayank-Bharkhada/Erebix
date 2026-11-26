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
import { signInSchema, switchOrgSchema } from "./schema.auth";

// TYPES
import { AuthenticatedRequest } from "@/services/auth/shared/types/types.auth";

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

  // GET /auth/me — P1-05: current identity + active org + available orgs
  me = RequestHandler.wrap(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!._id!.toString();
    const orgId = req.authClaims!.orgId;
    const result = await this.authService.me(userId, orgId);
    if (!result) {
      return ResponseHandler.forbidden(res, "No active organization membership.");
    }
    return ResponseHandler.ok(res, "Current user retrieved.", result);
  });

  // POST /auth/switch-org — P1-05: issue a token for another active membership
  switchOrg = RequestHandler.wrap(async (req: AuthenticatedRequest, res: Response) => {
    const validation = await switchOrgSchema.safeParseAsync(req.body);
    if (!validation.success) {
      return ResponseHandler.validationError(res, validation.error.message, validation.error);
    }

    const userId = req.user!._id!.toString();
    const result = await this.authService.switchOrg(userId, validation.data.orgId);
    if (!result) {
      return ResponseHandler.forbidden(res, "Organization is not available to this user.");
    }
    return ResponseHandler.ok(res, "Organization switched.", result);
  });
}
