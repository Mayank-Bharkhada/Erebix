// AUTH TYPES FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// EXPRESS
import { Request } from "express";

// MONGOOSE
import { HydratedDocument, Types } from "mongoose";

// ZOD
import { z } from "zod";

// SCHEMA
import { signInSchema } from "@/services/auth/api/schema.auth";

/*----------------------------------
- TYPES
----------------------------------*/

// User role levels
export type RolesType = "owner" | "admin" | "user";

// Plain data shapes — no Document clash
export interface IRoleData {
  _id?: Types.ObjectId;
  type: RolesType;
  description: string;
}

export interface IUserData {
  _id?: Types.ObjectId;
  email: string;
  password: string;
  role: Types.ObjectId | IRoleData;
}

// Hydrated document types for mongoose operations
export type IRole = HydratedDocument<IRoleData>;
export type IUser = HydratedDocument<IUserData>;

// Extends Express Request to carry the authenticated user
export type AuthenticatedRequest = Request & {
  user?: IUserData;
};

// Inferred from signInSchema for consistent typing
export type SignInProps = z.infer<typeof signInSchema>;
