// UNIT TESTS — P1-05 /auth/me and /auth/switch-org service logic

import { describe, it, expect, vi, beforeEach } from "vitest";
import { connections } from "@/shared/constants/db.constant";
import AuthService from "@/services/auth/domain/service.auth";
import UserService from "@/services/auth/modules/users/domain/service.users";
import { verifyToken } from "@/services/auth/shared/utils/jwt.utils";

const USER_ID = "507f1f77bcf86cd799439011";
const ORG_1 = "507f1f77bcf86cd799439012";
const ORG_2 = "507f1f77bcf86cd799439015";

const user = { _id: USER_ID, email: "admin@example.com", password: "hashed", role: "r" };
const orgs = [
  { _id: ORG_1, slug: "default", name: "Default Organization", status: "active" },
  { _id: ORG_2, slug: "second", name: "Second Organization", status: "active" },
];
const memberships = [
  { _id: "m1", orgId: ORG_1, userId: USER_ID, role: "admin", permissions: ["org:read"], status: "active" },
  { _id: "m2", orgId: ORG_2, userId: USER_ID, role: "member", permissions: ["run:read"], status: "active" },
];

describe("AuthService me/switchOrg (P1-05)", () => {
  let findMembership: ReturnType<typeof vi.fn>;
  let findOrg: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.spyOn(UserService.prototype, "findById").mockResolvedValue(user as never);

    const matchMemberships = (filter: { orgId?: string }) => {
      const list = memberships.filter((m) => !filter.orgId || m.orgId === filter.orgId);
      return {
        lean: vi.fn().mockResolvedValue(filter.orgId ? list[0] ?? null : list),
      };
    };
    const matchOrgs = (filter: { _id?: { $in?: string[] } | string }) => {
      const ids = filter._id?.$in ?? [filter._id];
      const list = orgs.filter((o) => ids.includes(o._id));
      return { lean: vi.fn().mockResolvedValue(typeof filter._id === "object" ? list : list[0] ?? null) };
    };

    findMembership = vi.fn().mockImplementation(matchMemberships);
    findOrg = vi.fn().mockImplementation(matchOrgs);

    connections["auth"] = {
      model: (name: string) => {
        if (name === "Membership") return { find: findMembership, findOne: findMembership };
        if (name === "Organization") return { find: findOrg, findOne: findOrg };
        return {};
      },
    } as never;
  });

  it("me() returns identity, active org, and all available orgs", async () => {
    const result = await new AuthService().me(USER_ID, ORG_1);

    expect(result).not.toBeNull();
    expect(result!.user).toEqual({ id: USER_ID, email: user.email });
    expect(result!.activeOrganization).toMatchObject({ id: ORG_1, slug: "default", role: "admin" });
    expect(result!.organizations).toHaveLength(2);
    expect(result!.organizations.map((o) => o.slug)).toEqual(["default", "second"]);
  });

  it("me() rejects when the requested active org is not available", async () => {
    expect(await new AuthService().me(USER_ID, "unknown-org")).toBeNull();
  });

  it("switchOrg() issues a token for the target org", async () => {
    const result = await new AuthService().switchOrg(USER_ID, ORG_2);

    expect(result).not.toBeNull();
    expect(result!.activeOrganization).toMatchObject({ id: ORG_2, slug: "second", role: "member" });
    expect(verifyToken(result!.token)).toMatchObject({ id: USER_ID, orgId: ORG_2, orgSlug: "second" });
  });

  it("switchOrg() rejects an org the user is not a member of", async () => {
    expect(await new AuthService().switchOrg(USER_ID, "unknown-org")).toBeNull();
  });
});
