// UNIT TESTS — P1-03 sign-in active-org resolution and sanitization

import { describe, it, expect, vi, beforeEach } from "vitest";
import bcrypt from "bcrypt";
import { connections } from "@/shared/constants/db.constant";
import AuthService from "@/services/auth/domain/service.auth";
import UserService from "@/services/auth/modules/users/domain/service.users";
import type { IMembershipData, IOrganizationData } from "@/services/auth/shared/types/types.auth";

const USER_ID = "507f1f77bcf86cd799439011";
const ORG_ID = "507f1f77bcf86cd799439012";

const user = {
  _id: USER_ID,
  email: "admin@example.com",
  password: "hashed",
  role: "507f1f77bcf86cd799439013",
};

const membership: IMembershipData = {
  orgId: ORG_ID as never,
  userId: USER_ID as never,
  role: "admin",
  permissions: ["org:read", "member:read", "run:create"],
  status: "active",
};

const org: IOrganizationData = {
  _id: ORG_ID as never,
  name: "Default Organization",
  slug: "default",
  settings: {},
  quota: {},
  status: "active",
};

describe("AuthService.signIn (P1-03)", () => {
  let findById: ReturnType<typeof vi.fn>;
  let findOneMembership: ReturnType<typeof vi.fn>;
  let findOneOrg: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.spyOn(bcrypt, "compare").mockResolvedValue(true as never);
    vi.spyOn(UserService.prototype, "findByEmailForAuth").mockResolvedValue(user as never);

    findOneMembership = vi.fn().mockReturnValue({
      sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(membership) }),
    });
    findOneOrg = vi.fn().mockImplementation((filter: { status?: string }) => ({
      lean: vi.fn().mockResolvedValue(filter.status === "active" ? org : null),
    }));
    findById = vi.fn();

    connections["auth"] = {
      model: (name: string) => {
        if (name === "Membership") return { findOne: findOneMembership };
        if (name === "Organization") return { findOne: findOneOrg };
        return {};
      },
    } as never;
  });

  it("returns sanitized user, token, and active-org summary", async () => {
    const result = await new AuthService().signIn(user.email, "password");

    expect(result).not.toBeNull();
    expect(result!.user).toEqual({ id: USER_ID, email: user.email });
    expect(JSON.stringify(result)).not.toContain("password");
    expect(result!.activeOrganization).toEqual({
      id: ORG_ID,
      slug: "default",
      name: "Default Organization",
      role: "admin",
      permissions: membership.permissions,
      status: "active",
    });
    expect(typeof result!.token).toBe("string");
  });

  it("rejects sign-in when the user has no active membership", async () => {
    findOneMembership.mockReturnValue({
      sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(null) }),
    });

    expect(await new AuthService().signIn(user.email, "password")).toBeNull();
  });

  it("requires an active org and rejects sign-in when none is found", async () => {
    findOneOrg.mockReturnValue({ lean: vi.fn().mockResolvedValue(null) });

    expect(await new AuthService().signIn(user.email, "password")).toBeNull();
    expect(findOneOrg).toHaveBeenCalledWith(
      expect.objectContaining({ _id: ORG_ID, status: "active" }),
    );
  });

  it("rejects a wrong password without querying memberships", async () => {
    vi.spyOn(bcrypt, "compare").mockResolvedValue(false as never);

    expect(await new AuthService().signIn(user.email, "wrong")).toBeNull();
    expect(findOneMembership).not.toHaveBeenCalled();
  });
});
