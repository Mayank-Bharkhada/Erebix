// AUTH MIDDLEWARE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { NextFunction, Response } from "express";

// MONGOOSE
import { Types } from "mongoose";

// TYPES
import {
  AuthenticatedRequest,
  Permission,
  TenantRequest,
} from "@/services/auth/shared/types/types.auth";

// SERVICES
import UserService from "@/services/auth/modules/users/domain/service.users";
import MembershipService from "@/services/auth/modules/memberships/domain/service.memberships";

// HANDLERS
import RequestHandler from "@/shared/handlers/request.handler";
import { ResponseHandler } from "@/shared/handlers/response.handler";

// UTILS
import { AuthJwtPayload, verifyToken } from "@/services/auth/shared/utils/jwt.utils";

/*----------------------------------
- MIDDLEWARE
----------------------------------*/

const userServices = new UserService();
const membershipServices = new MembershipService();

/**
 * P1-11: validates the Bearer token and loads the global user. Authorization
 * is entirely DB-driven via tenantMiddleware using the active membership;
 * no global role claim or Role document is consulted.
 */
export const authMiddleware = () => {
  return RequestHandler.wrap(
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      const authHeader = req.headers["authorization"];

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return ResponseHandler.forbidden(res, "No auth token provided.");
      }

      const authToken = authHeader.split(" ")[1];

      let decodedToken: AuthJwtPayload;
      try {
        decodedToken = verifyToken(authToken);
      } catch {
        return ResponseHandler.forbidden(res, "Invalid auth token.");
      }

      if (!decodedToken.id || !decodedToken.orgId) {
        return ResponseHandler.forbidden(res, "Invalid auth token.");
      }

      const user = await userServices.findById(decodedToken.id);
      if (!user) {
        return ResponseHandler.forbidden(res, "User does not exist.");
      }

      req.user = user;
      req.authClaims = decodedToken;
      next();
    }
  );
};

/**
 * P1-04: resolves and validates the active organization membership for every
 * protected request. Must run after authMiddleware. Requires a permission
 * from the active Membership; role claims in the JWT are never trusted.
 */
export const tenantMiddleware = (requiredPermissions: Permission[] = []) => {
  return RequestHandler.wrap(
    async (req: TenantRequest, res: Response, next: NextFunction) => {
      if (!req.user || !req.authClaims) {
        return ResponseHandler.forbidden(res, "Authentication required.");
      }

      const tenant = await membershipServices.resolveActiveTenant(
        req.user._id as Types.ObjectId,
        req.authClaims.orgId,
      );

      if (!tenant) {
        return ResponseHandler.forbidden(res, "No active organization membership.");
      }

      if (req.authClaims.orgSlug && tenant.orgSlug !== req.authClaims.orgSlug) {
        return ResponseHandler.forbidden(res, "Active organization mismatch.");
      }

      const missing = requiredPermissions.filter((p) => !tenant.permissions.includes(p));
      if (missing.length > 0) {
        return ResponseHandler.forbidden(res, "Permission denied.", { missing });
      }

      req.tenant = tenant;
      next();
    }
  );
};
