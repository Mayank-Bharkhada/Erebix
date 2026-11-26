// AUTH CONSTANTS FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// TYPES
import {
  OrgRoleType,
  Permission,
} from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- CONSTANTS
----------------------------------*/

// P1-08: canonical permission matrix for org roles. Authoritative derivation
// lives in permissionsForRole() (tenant.utils.ts); this map is the route-guard
// reference used by docs and tests.
export const orgRolePermissions: Record<OrgRoleType, readonly Permission[]> = {
  owner: [
    "org:read", "org:manage", "org:transfer-ownership",
    "member:read", "member:manage",
    "automation:read", "automation:write", "automation:publish",
    "run:read", "run:create", "run:cancel",
    "credential:read", "credential:write",
    "evidence:read", "notification:read",
  ],
  admin: [
    "org:read", "org:manage",
    "member:read", "member:manage",
    "automation:read", "automation:write", "automation:publish",
    "run:read", "run:create", "run:cancel",
    "credential:read", "credential:write",
    "evidence:read", "notification:read",
  ],
  member: [
    "org:read", "member:read",
    "automation:read", "automation:write", "automation:publish",
    "run:read", "run:create", "run:cancel",
    "credential:read", "credential:write",
    "evidence:read", "notification:read",
  ],
  viewer: [
    "org:read", "member:read", "automation:read",
    "run:read", "evidence:read", "notification:read",
  ],
};

// Named route permission sets — single source for route guards
export const routePermissions = {
  taskCreate: ["run:create"] as Permission[],
  taskRead: ["run:read"] as Permission[],
  taskCancel: ["run:cancel"] as Permission[],
  credentialRead: ["credential:read"] as Permission[],
  credentialWrite: ["credential:write"] as Permission[],
  orgRead: ["org:read"] as Permission[],
  orgManage: ["org:manage"] as Permission[],
  memberRead: ["member:read"] as Permission[],
  memberManage: ["member:manage"] as Permission[],
  ownershipTransfer: ["org:transfer-ownership"] as Permission[],
  automationRead: ["automation:read"] as Permission[],
  automationWrite: ["automation:write"] as Permission[],
  automationPublish: ["automation:publish"] as Permission[],
  runRead: ["run:read"] as Permission[],
  runCreate: ["run:create"] as Permission[],
  runCancel: ["run:cancel"] as Permission[],
  notificationRead: ["notification:read"] as Permission[],
} as const;
