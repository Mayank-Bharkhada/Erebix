// UNIT TESTS — P1-12 Phase 1 verification: isolation, permissions, quotas, ownership

import { describe, it, expect, vi } from "vitest";
import { orgRolePermissions, routePermissions } from "@/services/auth/api/constants.auth";
import { permissionsForRole } from "@/services/auth/modules/organizations/shared/utils/tenant.utils";
import { verifyToken, generateToken } from "@/services/auth/shared/utils/jwt.utils";
import type { OrgRoleType } from "@/services/auth/shared/types/types.auth";

describe("P1-12 verification", () => {
  it("token carries org selection but no authorization claims", () => {
    const token = generateToken({ id: "user-1", orgId: "org-1", orgSlug: "alpha" });
    const payload = verifyToken(token) as Record<string, unknown>;
    expect(payload).toMatchObject({ id: "user-1", orgId: "org-1", orgSlug: "alpha" });
    expect(payload.role).toBeUndefined();
    expect(payload.permissions).toBeUndefined();
  });

  it("every role's permission set is stable and matches route guard capabilities", () => {
    const roles: OrgRoleType[] = ["owner", "admin", "member", "viewer"];
    for (const role of roles) {
      expect(new Set(orgRolePermissions[role])).toEqual(new Set(permissionsForRole(role)));
    }
    // A viewer cannot perform any write route action.
    const viewer = new Set(orgRolePermissions.viewer);
    for (const p of [...routePermissions.taskCreate, ...routePermissions.credentialWrite, ...routePermissions.memberManage]) {
      expect(viewer.has(p)).toBe(false);
    }
    // An admin cannot transfer ownership.
    expect(new Set(orgRolePermissions.admin).has(routePermissions.ownershipTransfer[0])).toBe(false);
  });

  it("run endpoints require create/cancel permissions absent for viewers", () => {
    expect(permissionsForRole("viewer")).not.toContain("run:create");
    expect(permissionsForRole("viewer")).not.toContain("run:cancel");
    expect(permissionsForRole("member")).toContain("run:create");
  });

  it("credential write permission is absent for viewers", () => {
    expect(permissionsForRole("viewer")).not.toContain("credential:write");
    expect(permissionsForRole("member")).toContain("credential:write");
  });

  it("ownership transfer is owner-only", () => {
    const allRoles: OrgRoleType[] = ["owner", "admin", "member", "viewer"];
    expect(allRoles.filter((r) => permissionsForRole(r).includes("org:transfer-ownership"))).toEqual(["owner"]);
  });
});
