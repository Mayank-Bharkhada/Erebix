// UNIT TESTS — P1-08 RBAC permission matrix

import { describe, it, expect } from "vitest";
import { orgRolePermissions, routePermissions } from "@/services/auth/api/constants.auth";
import { permissionsForRole } from "@/services/auth/modules/organizations/shared/utils/tenant.utils";
import type { OrgRoleType } from "@/services/auth/shared/types/types.auth";

const roles: OrgRoleType[] = ["owner", "admin", "member", "viewer"];

describe("P1-08 RBAC matrix", () => {
  it("matches the backfill permission helper for every role", () => {
    for (const role of roles) {
      expect(new Set(orgRolePermissions[role])).toEqual(new Set(permissionsForRole(role)));
    }
  });

  it("maintains strict privilege ordering", () => {
    const sizes = roles.map((r) => orgRolePermissions[r].length);
    expect(sizes[0]).toBeGreaterThan(sizes[1]);
    expect(sizes[1]).toBeGreaterThan(sizes[2]);
    expect(sizes[2]).toBeGreaterThan(sizes[3]);
  });

  it("grants every named route permission to at least one role", () => {
    const all = new Set(roles.flatMap((r) => orgRolePermissions[r]));
    for (const perms of Object.values(routePermissions)) {
      for (const p of perms) expect(all.has(p)).toBe(true);
    }
  });

  it("reserves org management and transfer for admin/owner", () => {
    expect(orgRolePermissions.viewer).not.toContain("org:manage");
    expect(orgRolePermissions.member).not.toContain("org:manage");
    expect(orgRolePermissions.admin).not.toContain("org:transfer-ownership");
    expect(orgRolePermissions.owner).toContain("org:transfer-ownership");
  });
});
