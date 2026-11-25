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

/*----------------------------------
- MULTI-TENANCY (P1-01)
----------------------------------*/

// Organization-scoped roles. Distinct from the legacy global RolesType above,
// which is preserved for P1-02 membership backfill.
export type OrgRoleType = "owner" | "admin" | "member" | "viewer";

export type OrganizationStatus = "active" | "inactive";
export type MembershipStatus = "active" | "inactive";

// Permissions enforced by active-organization Membership (matrix defined in
// docs/implementation-plan-phase1.md). The list is intentionally explicit so
// P1-08 can map roles without changing these data shapes.
export type Permission =
  | "org:read"
  | "org:manage"
  | "org:transfer-ownership"
  | "member:read"
  | "member:manage"
  | "automation:read"
  | "automation:write"
  | "automation:publish"
  | "run:read"
  | "run:create"
  | "run:cancel"
  | "credential:read"
  | "credential:write"
  | "evidence:read"
  | "notification:read";

// Plain data shapes for the new tenant collections
export interface IOrganizationData {
  _id?: Types.ObjectId;
  name: string;
  slug: string;
  settings: Record<string, unknown>;
  quota: Record<string, unknown>;
  status: OrganizationStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IMembershipData {
  _id?: Types.ObjectId;
  orgId: Types.ObjectId;
  userId: Types.ObjectId;
  role: OrgRoleType;
  permissions: Permission[];
  status: MembershipStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

// Authenticated tenant context — resolved from DB per request in P1-04.
// Defined here now so P1-01 model/service work can use the same shape.
export type TenantContext = {
  orgId: Types.ObjectId | string;
  userId: Types.ObjectId | string;
  role: OrgRoleType;
  permissions: Permission[];
  membershipId: Types.ObjectId | string;
};
