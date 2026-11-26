// TENANT UTILS FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// TYPES
import { Types } from "mongoose";

import {
  IOrganizationData,
  IMembershipData,
  OrgRoleType,
  Permission,
} from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- CONSTANTS
----------------------------------*/

// Historical P1-02 role mapping (P1-11: no longer used in production — kept
// as a pure helper for backfill verification tests).
type LegacyRoleType = "owner" | "admin" | "user";
type LegacyRoleDoc = { _id?: Types.ObjectId; type: LegacyRoleType; description?: string };

export const LEGACY_ROLE_TO_ORG_ROLE: Record<LegacyRoleType, OrgRoleType> = {
  owner: "owner",
  admin: "admin",
  user: "member",
};

/*----------------------------------
- HELPERS
----------------------------------*/

/**
 * Resolve the organisation role for a legacy global role. Unknown or absent
 * roles fall back to the least-privileged org role so backfill never grants
 * unintended access.
 */
export const resolveOrgRole = (role: LegacyRoleDoc | LegacyRoleType | null | undefined): OrgRoleType => {
  const type = typeof role === "string" ? role : role?.type;
  return type && type in LEGACY_ROLE_TO_ORG_ROLE
    ? LEGACY_ROLE_TO_ORG_ROLE[type as LegacyRoleType]
    : "viewer";
};

/** Build the initial permission list for a backfilled membership. */
export const permissionsForRole = (role: OrgRoleType): Permission[] => {
  switch (role) {
    case "owner":
      return [
        "org:read",
        "org:manage",
        "org:transfer-ownership",
        "member:read",
        "member:manage",
        "automation:read",
        "automation:write",
        "automation:publish",
        "run:read",
        "run:create",
        "run:cancel",
        "credential:read",
        "credential:write",
        "evidence:read",
        "notification:read",
      ];
    case "admin":
      return permissionsForRole("owner").filter((p) => p !== "org:transfer-ownership");
    case "member":
      return [
        "org:read",
        "member:read",
        "automation:read",
        "automation:write",
        "automation:publish",
        "run:read",
        "run:create",
        "run:cancel",
        "credential:read",
        "credential:write",
        "evidence:read",
        "notification:read",
      ];
    case "viewer":
      return [
        "org:read",
        "member:read",
        "automation:read",
        "run:read",
        "evidence:read",
        "notification:read",
      ];
  }
};

/** True when a membership's stored permissions differ from its role's canonical set. */
export const permissionsNeedSync = (
  role: OrgRoleType,
  permissions: readonly Permission[] | undefined,
): boolean => {
  const expected = permissionsForRole(role);
  if (!expected) return false;
  if (!permissions || permissions.length !== expected.length) return true;
  const expectedSet = new Set<Permission>(expected);
  return permissions.some((p) => !expectedSet.has(p));
};

/** Construct the membership document P1-02 inserts for one existing user. */
export const buildBackfillMembership = (
  org: IOrganizationData,
  userId: Types.ObjectId,
  role: LegacyRoleDoc | LegacyRoleType | null | undefined,
): IMembershipData => {
  const orgRole = resolveOrgRole(role);
  return {
    orgId: org._id!,
    userId,
    role: orgRole,
    permissions: permissionsForRole(orgRole),
    status: "active",
  };
};
