// USER SEED FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// CONFIG
import envConfigs from "@/configs/env.config";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// TYPES
import { IRoleData, IUserData } from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- SEED
----------------------------------*/

const seedUsers = async () => {
  try {
    const RoleModel = connections["auth"].model<IRoleData>("Role");
    const UserModel = connections["auth"].model<IUserData>("User");

    const email = envConfigs.default.admin.email;
    const existing = await UserModel.findOne({ email }).lean();

    if (!existing) {
      let adminRole = await RoleModel.where("type").equals("admin").findOne().lean();
      if (!adminRole) {
        adminRole = await RoleModel.create({
          type: "admin",
          description: "Administrator role with full permissions.",
        });
      }

      await UserModel.create({
        email,
        password: envConfigs.default.admin.password,
        role: adminRole._id,
      });

      Logger.info("✅ Default admin user created.", { email });
    }
  } catch (error) {
    Logger.error("❌ Error seeding default user:", error);
  }
};

export default seedUsers;
