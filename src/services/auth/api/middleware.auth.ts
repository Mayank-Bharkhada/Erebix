// AUTH MIDDLEWARE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { NextFunction, Response } from "express";

// MONGOOSE
import { Types } from "mongoose";

// JSONWEBTOKEN
import { JwtPayload } from "jsonwebtoken";

// CONSTANTS
import { authRoleHierarchy } from "@/services/auth/api/constants.auth";

// TYPES
import {
  AuthenticatedRequest,
  IRoleData,
  IUserData,
  RolesType,
} from "@/services/auth/shared/types/types.auth";

// SERVICES
import RoleService from "@/services/auth/modules/roles/domain/service.roles";
import UserService from "@/services/auth/modules/users/domain/service.users";

// HANDLERS
import RequestHandler from "@/shared/handlers/request.handler";
import { ResponseHandler } from "@/shared/handlers/response.handler";

// UTILS
import { verifyToken } from "@/services/auth/shared/utils/jwt.utils";

/*----------------------------------
- MIDDLEWARE
----------------------------------*/

const userServices = new UserService();
const roleServices = new RoleService();

// Validates Bearer token and checks the user has at least the required role level
export const authMiddleware = (roleToValidate: RolesType) => {
  return RequestHandler.wrap(
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      const authHeader = req.headers["authorization"];

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return ResponseHandler.forbidden(res, "No auth token provided.");
      }

      const authToken = authHeader.split(" ")[1];
      const decodedToken = verifyToken(authToken);

      if (!decodedToken || !decodedToken.exp) {
        return ResponseHandler.forbidden(res, "Invalid auth token.");
      }

      const user = await userServices.findById(decodedToken.id);
      if (!user) {
        return ResponseHandler.forbidden(res, "UserModel does not exist.");
      }

      const roleId = typeof user.role === "object" && "_id" in user.role
        ? (user.role as IRoleData)._id
        : user.role;
      const userRole = await roleServices.findById(roleId as Types.ObjectId);
      if (!userRole) {
        return ResponseHandler.forbidden(res, "Invalid user role.");
      }

      req.user = user;

      // Check role hierarchy — deny if user's level is below required
      if (authRoleHierarchy[userRole.type] < authRoleHierarchy[roleToValidate]) {
        return ResponseHandler.forbidden(res, "Permission denied.");
      }

      next();
    }
  );
};
