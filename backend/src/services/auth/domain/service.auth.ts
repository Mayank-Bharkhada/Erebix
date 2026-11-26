// AUTH SERVICE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BCRYPT
import bcrypt from "bcrypt";

// UTILS
import { generateToken } from "@/services/auth/shared/utils/jwt.utils";

// SERVICES
import UserService from "@/services/auth/modules/users/domain/service.users";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import {
  ActiveOrganizationData,
  AuthMeResult,
  AvailableOrganization,
  IMembershipData,
  IOrganizationData,
  IUserData,
  SignInResult,
} from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- HELPERS
----------------------------------*/

const membershipModel = () => connections["auth"].model<IMembershipData>("Membership");
const organizationModel = () => connections["auth"].model<IOrganizationData>("Organization");

/*----------------------------------
- SERVICE
----------------------------------*/

export default class AuthService {
  private userService: UserService;

  constructor() {
    this.userService = new UserService();
  }

  /**
   * P1-03: authenticate a global user and resolve their active organization.
   * The single active org today is their P1-02 backfilled membership; P1-05
   * will add explicit selection/switching. Inactive memberships/orgs cannot
   * be used for sign-in.
   */
  async signIn(email: string, password: string): Promise<SignInResult | null> {
    const user = await this.userService.findByEmailForAuth(email);
    if (!user) return null;

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return null;

    const membership = await membershipModel()
      .findOne({ userId: user._id, status: "active" })
      .sort({ createdAt: 1 })
      .lean();

    if (!membership) return null;

    const org = await organizationModel()
      .findOne({ _id: membership.orgId, status: "active" })
      .lean();

    if (!org) return null;

    const id = (user._id as { toString(): string }).toString();
    const orgId = (org._id as { toString(): string }).toString();

    const activeOrganization: ActiveOrganizationData = {
      id: orgId,
      slug: org.slug,
      name: org.name,
      role: membership.role,
      permissions: membership.permissions,
      status: membership.status,
    };

    const token = generateToken({ id, orgId, orgSlug: org.slug });

    return {
      user: { id, email: user.email },
      token,
      activeOrganization,
    };
  }

  /** P1-05: current user + active org + all organizations they can switch to. */
  async me(userId: string, activeOrgId: string): Promise<AuthMeResult | null> {
    const user = await this.userService.findById(userId);
    if (!user) return null;

    const memberships = await membershipModel()
      .find({ userId, status: "active" })
      .lean();

    const orgIds = memberships.map((m) => m.orgId);
    const orgs = await organizationModel()
      .find({ _id: { $in: orgIds }, status: "active" })
      .lean();

    const orgById = new Map(orgs.map((o) => [(o._id as { toString(): string }).toString(), o]));
    const activeOrg = orgById.get(activeOrgId);
    const activeMembership = memberships.find(
      (m) => (m.orgId as { toString(): string }).toString() === activeOrgId,
    );

    if (!activeOrg || !activeMembership) return null;

    const activeOrganization: ActiveOrganizationData = {
      id: activeOrgId,
      slug: activeOrg.slug,
      name: activeOrg.name,
      role: activeMembership.role,
      permissions: activeMembership.permissions,
      status: activeMembership.status,
    };

    const organizations: AvailableOrganization[] = memberships.flatMap((m) => {
      const org = orgById.get((m.orgId as { toString(): string }).toString());
      if (!org) return [];
      return [{
        id: (org._id as { toString(): string }).toString(),
        slug: org.slug,
        name: org.name,
        status: org.status,
        role: m.role,
        permissions: m.permissions,
        membershipStatus: m.status,
      }];
    });

    return {
      user: { id: userId, email: user.email },
      activeOrganization,
      organizations,
    };
  }

  /** P1-05: validate a switch target and issue a token for that org. */
  async switchOrg(userId: string, orgId: string): Promise<{ token: string; activeOrganization: ActiveOrganizationData } | null> {
    const membership = await membershipModel()
      .findOne({ userId, orgId, status: "active" })
      .lean();

    if (!membership) return null;

    const org = await organizationModel()
      .findOne({ _id: orgId, status: "active" })
      .lean();

    if (!org) return null;

    const id = (org._id as { toString(): string }).toString();
    return {
      token: generateToken({ id: userId, orgId: id, orgSlug: org.slug }),
      activeOrganization: {
        id,
        slug: org.slug,
        name: org.name,
        role: membership.role,
        permissions: membership.permissions,
        status: membership.status,
      },
    };
  }
}
