// MEMBERSHIPS SERVICE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Types } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// UTILS
import { permissionsForRole } from "@/services/auth/modules/organizations/shared/utils/tenant.utils";

// TYPES
import {
  IMembershipData,
  IOrganizationData,
  OrgRoleType,
  TenantContext,
} from "@/services/auth/shared/types/types.auth";
import {
  AddMemberInput,
  MembershipView,
} from "@/services/auth/modules/memberships/shared/types/types.memberships";

/*----------------------------------
- HELPERS
----------------------------------*/

const membershipModel = () => connections["auth"].model<IMembershipData>("Membership");
const organizationModel = () => connections["auth"].model<IOrganizationData>("Organization");

/*----------------------------------
- ERRORS
----------------------------------*/

export class LastOwnerError extends Error {
  constructor() {
    super("LastOwnerError: an organization must retain at least one active owner");
    this.name = "LastOwnerError";
  }
}

/*----------------------------------
- SERVICE
----------------------------------*/

export default class MembershipService {
  /**
   * P1-04: resolve the active tenant for a request. The JWT orgId is only a
   * selection hint — the membership and org status are re-validated against
   * MongoDB on every request, so a revoked/demoted member loses access
   * without waiting for token expiry.
   */
  async resolveActiveTenant(
    userId: Types.ObjectId | string,
    orgId: Types.ObjectId | string,
  ): Promise<TenantContext | null> {
    const membership = await membershipModel()
      .findOne({ userId, orgId, status: "active" })
      .lean();

    if (!membership) return null;

    const org = await organizationModel()
      .findOne({ _id: orgId, status: "active" })
      .lean();

    if (!org) return null;

    return {
      orgId: (org._id as { toString(): string }).toString(),
      orgSlug: org.slug,
      userId: (membership.userId as { toString(): string }).toString(),
      role: membership.role,
      permissions: membership.permissions,
      membershipId: (membership._id as { toString(): string }).toString(),
      quota: org.quota ?? {},
    };
  }

  /** All active memberships for a global user — used by /auth/me and switch-org. */
  async listActiveForUser(userId: Types.ObjectId | string): Promise<IMembershipData[]> {
    return membershipModel().find({ userId, status: "active" }).lean();
  }

  /** P1-10: list members of an org. */
  async listForOrg(orgId: string): Promise<MembershipView[]> {
    const docs = await membershipModel().find({ orgId }).lean();
    return docs.map((m) => this.toView(m));
  }

  /** P1-10: add a member. Caller must hold `member:manage`. */
  async addMember(orgId: string, input: AddMemberInput): Promise<MembershipView> {
    const role = input.role;
    const created = await membershipModel().create({
      orgId,
      userId: input.userId,
      role,
      permissions: permissionsForRole(role),
      status: "active",
    });
    return this.toView(created.toObject());
  }

  /**
   * P1-10: change a member's role with atomic last-owner protection.
   * Uses a MongoDB transaction so concurrent demotions cannot remove every
   * Owner. Requires a replica set / sharded cluster for transactions.
   */
  async changeRole(
    orgId: string,
    membershipId: string,
    newRole: OrgRoleType,
  ): Promise<MembershipView | null> {
    const session = await connections["auth"].startSession();
    try {
      let result: MembershipView | null = null;
      await session.withTransaction(async () => {
        const target = await membershipModel()
          .findOne({ _id: membershipId, orgId })
          .session(session);
        if (!target) return;

        const demotingOwner = target.role === "owner" && newRole !== "owner";
        if (demotingOwner) {
          const otherOwners = await membershipModel()
            .countDocuments({ orgId, role: "owner", status: "active", _id: { $ne: target._id } })
            .session(session);
          if (otherOwners === 0) throw new LastOwnerError();
        }

        target.role = newRole;
        target.permissions = permissionsForRole(newRole);
        await target.save({ session });
        result = this.toView(target.toObject());
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  /** P1-10: remove a member with atomic last-owner protection. */
  async removeMember(orgId: string, membershipId: string): Promise<boolean> {
    const session = await connections["auth"].startSession();
    try {
      let removed = false;
      await session.withTransaction(async () => {
        const target = await membershipModel()
          .findOne({ _id: membershipId, orgId })
          .session(session);
        if (!target) return;

        if (target.role === "owner" && target.status === "active") {
          const otherOwners = await membershipModel()
            .countDocuments({ orgId, role: "owner", status: "active", _id: { $ne: target._id } })
            .session(session);
          if (otherOwners === 0) throw new LastOwnerError();
        }

        await membershipModel().deleteOne({ _id: membershipId, orgId }).session(session);
        removed = true;
      });
      return removed;
    } finally {
      await session.endSession();
    }
  }

  /** P1-10: transfer ownership — caller (an Owner) is demoted in the same
   * transaction that promotes the target, preserving at least one Owner. */
  async transferOwnership(
    orgId: string,
    fromMembershipId: string,
    toMembershipId: string,
  ): Promise<boolean> {
    const session = await connections["auth"].startSession();
    try {
      let transferred = false;
      await session.withTransaction(async () => {
        const from = await membershipModel()
          .findOne({ _id: fromMembershipId, orgId, role: "owner", status: "active" })
          .session(session);
        const to = await membershipModel()
          .findOne({ _id: toMembershipId, orgId, status: "active" })
          .session(session);
        if (!from || !to || to.role === "owner") return;

        from.role = "admin";
        from.permissions = permissionsForRole("admin");
        to.role = "owner";
        to.permissions = permissionsForRole("owner");
        await from.save({ session });
        await to.save({ session });
        transferred = true;
      });
      return transferred;
    } finally {
      await session.endSession();
    }
  }

  private toView(m: IMembershipData): MembershipView {
    return {
      id: (m._id as { toString(): string }).toString(),
      orgId: (m.orgId as { toString(): string }).toString(),
      userId: (m.userId as { toString(): string }).toString(),
      role: m.role,
      status: m.status,
      permissions: m.permissions,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
    };
  }
}
