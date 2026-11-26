// UNIT TESTS — P1-10 membership management + last-owner protection

import { describe, it, expect, vi, beforeEach } from "vitest";
import { connections } from "@/shared/constants/db.constant";
import MembershipService, { LastOwnerError } from "@/services/auth/modules/memberships/domain/service.memberships";

const ORG = "507f1f77bcf86cd799439012";
const OWNER = "m-owner";
const OTHER = "m-other";

const makeTarget = (id: string, role: string) => {
  const target = {
    _id: id,
    role,
    status: "active",
    permissions: [] as string[],
    orgId: ORG,
    userId: `u-${id}`,
    save: vi.fn().mockResolvedValue(undefined),
    toObject: () => ({
      _id: id, role: target.role, status: target.status,
      permissions: target.permissions, orgId: ORG, userId: `u-${id}`,
    }),
  };
  return target;
};

describe("MembershipService last-owner protection (P1-10)", () => {
  let countDocuments: ReturnType<typeof vi.fn>;
  let deleteOne: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    countDocuments = vi.fn();
    deleteOne = vi.fn().mockReturnValue({ session: vi.fn().mockResolvedValue({ deletedCount: 1 }) });
  });

  const setup = (target: ReturnType<typeof makeTarget>, otherOwners: number) => {
    const findOneQuery = { session: vi.fn().mockResolvedValue(target) };
    const findOne = vi.fn().mockReturnValue(findOneQuery);
    countDocuments.mockReturnValue({ session: vi.fn().mockResolvedValue(otherOwners) });
    const session = {
      withTransaction: vi.fn(async (fn: () => Promise<void>) => { await fn(); }),
      endSession: vi.fn().mockResolvedValue(undefined),
    };
    connections["auth"] = {
      startSession: vi.fn().mockResolvedValue(session),
      model: () => ({
        findOne,
        countDocuments,
        deleteOne,
        create: vi.fn().mockResolvedValue({
          ...target, toObject: () => target.toObject(),
        }),
        find: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
      }),
    } as never;
  };

  it("rejects demoting the last owner", async () => {
    setup(makeTarget(OWNER, "owner"), 0);
    await expect(new MembershipService().changeRole(ORG, OWNER, "member")).rejects.toThrow(LastOwnerError);
    expect(countDocuments).toHaveBeenCalledWith(
      expect.objectContaining({ orgId: ORG, role: "owner", status: "active" }),
    );
  });

  it("allows demoting an owner when another owner exists", async () => {
    const target = makeTarget(OWNER, "owner");
    setup(target, 1);
    const result = await new MembershipService().changeRole(ORG, OWNER, "member");
    expect(result?.role).toBe("member");
    expect(target.save).toHaveBeenCalled();
  });

  it("rejects removing the last owner", async () => {
    setup(makeTarget(OWNER, "owner"), 0);
    await expect(new MembershipService().removeMember(ORG, OWNER)).rejects.toThrow(LastOwnerError);
    expect(deleteOne).not.toHaveBeenCalled();
  });

  it("allows removing an owner when another owner exists", async () => {
    setup(makeTarget(OWNER, "owner"), 1);
    expect(await new MembershipService().removeMember(ORG, OWNER)).toBe(true);
    expect(deleteOne).toHaveBeenCalled();
  });

  it("allows non-owner removal without owner count check", async () => {
    setup(makeTarget(OTHER, "member"), 0);
    expect(await new MembershipService().removeMember(ORG, OTHER)).toBe(true);
    expect(countDocuments).not.toHaveBeenCalled();
  });
});
