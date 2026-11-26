// UNIT TESTS — P1-02 tenant backfill helpers

import { describe, it, expect } from "vitest";
import { Types } from "mongoose";

import {
  buildBackfillMembership,
  permissionsForRole,
  permissionsNeedSync,
  resolveOrgRole,
} from "@/services/auth/modules/organizations/shared/utils/tenant.utils";
import type {
  IOrganizationData,
  Permission,
} from "@/services/auth/shared/types/types.auth";

describe("resolveOrgRole", () => {
  it("maps legacy roles to the approved org roles", () => {
    expect(resolveOrgRole("owner")).toBe("owner");
    expect(resolveOrgRole("admin")).toBe("admin");
    expect(resolveOrgRole("user")).toBe("member");
  });

  it("accepts a populated legacy role document", () => {
    expect(resolveOrgRole({ _id: new Types.ObjectId(), type: "admin", description: "" })).toBe("admin");
  });

  it("falls back to viewer for unknown or absent roles", () => {
    expect(resolveOrgRole(null)).toBe("viewer");
    expect(resolveOrgRole(undefined)).toBe("viewer");
    expect(resolveOrgRole({ type: "hacker" as never, description: "" })).toBe("viewer");
  });
});

describe("permissionsForRole", () => {
  it("grants owners every permission", () => {
    const owner = new Set<Permission>(permissionsForRole("owner"));
    const all = new Set<Permission>([
      ...permissionsForRole("admin"),
      ...permissionsForRole("member"),
      ...permissionsForRole("viewer"),
    ]);
    for (const permission of all) expect(owner.has(permission)).toBe(true);
  });

  it("reserves org ownership transfer for owners", () => {
    expect(permissionsForRole("owner")).toContain("org:transfer-ownership");
    expect(permissionsForRole("admin")).not.toContain("org:transfer-ownership");
  });

  it("gives viewers read-only permissions", () => {
    expect(permissionsForRole("viewer").every((p) => p.endsWith(":read"))).toBe(true);
  });
});

describe("permissionsNeedSync", () => {
  it("detects stale, missing and extra permissions for a role", () => {
    expect(permissionsNeedSync("admin", permissionsForRole("admin"))).toBe(false);
    expect(permissionsNeedSync("admin", ["automation:read"])).toBe(true);
    expect(permissionsNeedSync("viewer", [...permissionsForRole("viewer"), "automation:write"])).toBe(true);
    expect(permissionsNeedSync("viewer", undefined)).toBe(true);
  });
});

describe("buildBackfillMembership", () => {
  it("builds an active membership with the mapped role and permissions", () => {
    const org: IOrganizationData = {
      _id: new Types.ObjectId(),
      name: "Default Organization",
      slug: "default",
      settings: {},
      quota: {},
      status: "active",
    };
    const userId = new Types.ObjectId();

    const membership = buildBackfillMembership(org, userId, "admin");

    expect(membership).toEqual({
      orgId: org._id,
      userId,
      role: "admin",
      permissions: permissionsForRole("admin"),
      status: "active",
    });
  });
});
