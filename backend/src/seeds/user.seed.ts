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
import { IUserData } from "@/services/auth/shared/types/types.auth";

/*----------------------------------
- SEED
----------------------------------*/

const seedUsers = async () => {
  try {
    const UserModel = connections["auth"].model<IUserData>("User");

    const email = envConfigs.default.admin.email;
    const existing = await UserModel.findOne({ email }).lean();

    if (!existing) {
      await UserModel.create({
        email,
        password: envConfigs.default.admin.password,
      });

      Logger.info("✅ Default admin user created.", { email });
    }
  } catch (error) {
    Logger.error("❌ Error seeding default user:", error);
  }
};

export default seedUsers;
