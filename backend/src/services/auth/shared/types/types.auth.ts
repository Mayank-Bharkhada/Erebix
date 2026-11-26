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

export interface IUserData {
  _id?: Types.ObjectId;
  email: string;
  password: string;
}

export type IUser = HydratedDocument<IUserData>;

// Public user projection — never contains password material or the role document
export type UserPublicData = {
  id: string;
  email: string;
};

// P1-03: active organization summary returned in sign-in and /auth/me (P1-05).
// Org role and permissions are resolved from the DB per request (P1-04), not
// trusted from JWT claims.
export type ActiveOrganizationData = {
  id: string;
  slug: string;
  name: string;
  role: OrgRoleType;
  permissions: Permission[];
  status: MembershipStatus;
};

export type SignInResult = {
  user: UserPublicData;
  token: string;
  activeOrganization: ActiveOrganizationData;
};

export type OrganizationSummary = {
  id: string;
  slug: string;
  name: string;
  status: OrganizationStatus;
};

export type AvailableOrganization = OrganizationSummary & {
  role: OrgRoleType;
  permissions: Permission[];
  membershipStatus: MembershipStatus;
};

export type AuthMeResult = {
  user: UserPublicData;
  activeOrganization: ActiveOrganizationData;
  organizations: AvailableOrganization[];
};

// Token claims as consumed by middleware (declared here to avoid a cycle with
// jwt.utils.ts, which imports nothing from this file).
export type AuthClaims = {
  id: string;
  orgId: string;
  orgSlug: string;
  iat?: number;
  exp?: number;
};

// Extends Express Request to carry the authenticated user and token claims
export type AuthenticatedRequest = Request & {
  user?: IUserData;
  authClaims?: AuthClaims;
};

// P1-04: request carrying the DB-validated active-tenant context
export type TenantRequest = AuthenticatedRequest & {
  tenant?: TenantContext;
};

// Inferred from signInSchema for consistent typing
export type SignInProps = z.infer<typeof signInSchema>;

/*----------------------------------
- MULTI-TENANCY (P1-01)
----------------------------------*/

// Organization-scoped roles (P1-11: the legacy global role is gone).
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
  orgSlug: string;
  userId: Types.ObjectId | string;
  role: OrgRoleType;
  permissions: Permission[];
  membershipId: Types.ObjectId | string;
  quota: Record<string, unknown>;
};
