// TENANT SEED FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// CONFIG
import envConfigs from "@/configs/env.config";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// TYPES
import {
  IOrganizationData,
  IMembershipData,
  IUserData,
  Permission,
} from "@/services/auth/shared/types/types.auth";
import {
  buildBackfillMembership,
  permissionsForRole,
  permissionsNeedSync,
} from "@/services/auth/modules/organizations/shared/utils/tenant.utils";

/*----------------------------------
- SEED
----------------------------------*/

/**
 * P1-02: create the default organisation and backfill one active membership
 * per existing global user (new users get viewer until assigned by an Owner).
 *
 * Idempotent: the org is found by its unique slug and memberships are skipped
 * when a record already exists for {orgId, userId}. Existing roles are never
 * overwritten, but stale permissions[] are reconciled to the role's canonical
 * set and an Owner is bootstrapped if the org has none.
 */
const seedTenants = async () => {
  try {
    const OrganizationModel = connections["auth"].model<IOrganizationData>("Organization");
    const MembershipModel = connections["auth"].model<IMembershipData>("Membership");
    const UserModel = connections["auth"].model<IUserData>("User");

    const { slug, name } = envConfigs.default.org;

    const org = await OrganizationModel.findOneAndUpdate(
      { slug },
      { $setOnInsert: { name, slug, status: "active", settings: {}, quota: {} } },
      { new: true, upsert: true, lean: true },
    );

    if (!org?._id) {
      throw new Error("Default organization could not be resolved after upsert");
    }

    const users = await UserModel.find().lean();
    let created = 0;

    for (const user of users) {
      if (!user._id) continue;

      // P1-11: legacy User.role is gone. Users created after the P1-02
      // backfill receive viewer until explicitly assigned by an Owner.
      const membership = buildBackfillMembership(org, user._id, null);
      const result = await MembershipModel.updateOne(
        { orgId: org._id, userId: user._id },
        { $setOnInsert: membership },
        { upsert: true },
      );
      if (result.upsertedCount > 0) created += 1;
    }

    // Reconcile drift: earlier phases could leave a membership with a role but
    // a permissions[] array from an older matrix. Route guards read the stored
    // array, so they must match the canonical set for the current role.
    const memberships = await MembershipModel.find({ orgId: org._id })
      .sort({ createdAt: 1 })
      .lean();
    let synced = 0;
    for (const membership of memberships) {
      if (!permissionsNeedSync(membership.role, membership.permissions)) continue;
      const expected = permissionsForRole(membership.role) as Permission[];
      await MembershipModel.updateOne(
        { _id: membership._id },
        { $set: { permissions: expected } },
      );
      synced += 1;
    }

    // An org with no active Owner cannot be administered (only Owners can
    // assign roles). Bootstrap the oldest active membership as Owner so the
    // default deployment remains usable. Idempotent once an Owner exists.
    const hasOwner = memberships.some(
      (m) => m.role === "owner" && m.status === "active",
    );
    if (!hasOwner) {
      const bootstrap = memberships.find((m) => m.status === "active");
      if (bootstrap) {
        await MembershipModel.updateOne(
          { _id: bootstrap._id },
          { $set: { role: "owner", permissions: permissionsForRole("owner") } },
        );
        Logger.info("Bootstrapped default organization owner.", {
          membershipId: bootstrap._id!.toString(),
          userId: bootstrap.userId.toString(),
        });
      }
    }

    if (synced > 0) {
      Logger.info(`Reconciled permissions for ${synced} membership(s).`);
    }

    // P1-06: backfill orgId on legacy records that lack it. Assign every
    // pre-tenant record to the default org. Idempotent — only documents without
    // orgId are touched.
    const defaultOrgId = org._id.toString();
    const backfillTargets = [
      { name: "AgentTask", model: "AgentTask" },
      { name: "Credential", model: "Credential" },
      { name: "CredentialAuditLog", model: "CredentialAuditLog" },
    ] as const;

    for (const target of backfillTargets) {
      const result = await connections["auth"]
        .model(target.model)
        .updateMany({ orgId: { $exists: false } }, { $set: { orgId: defaultOrgId } });
      if (result.modifiedCount > 0) {
        Logger.info(`P1-06: backfilled orgId on ${result.modifiedCount} ${target.name} records.`);
      }
    }

    Logger.info("✅ Default organization and memberships seeded.", {
      orgId: org._id.toString(),
      slug,
      users: users.length,
      membershipsCreated: created,
    });
  } catch (error) {
    Logger.error("❌ Error seeding default organization and memberships:", error);
  }
};

export default seedTenants;
