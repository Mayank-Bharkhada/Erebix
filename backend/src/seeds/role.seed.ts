// ROLE SEED FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// TYPES
import { IRoleData } from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- SEED
----------------------------------*/

const seedRoles = async () => {
  try {
    const RoleModel = connections["auth"].model<IRoleData>("Role");
    const roles: Pick<IRoleData, "type" | "description">[] = [
      { type: "owner", description: "Owner role with full permissions." },
      { type: "admin", description: "Administrator role with full permissions." },
      { type: "user", description: "Standard user role with limited permissions." },
    ];

    for (const r of roles) {
      const exists = await RoleModel.where("type").equals(r.type).findOne().lean();
      if (!exists) {
        await RoleModel.create(r);
        Logger.info("Role created.", r);
      }
    }
  } catch (error) {
    Logger.error("❌ Error seeding default roles:", error);
  }
};

export default seedRoles;
