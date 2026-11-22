// INIT SEED FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// SEEDS
import seedRoles from "./role.seed";
import seedUsers from "./user.seed";
import seedProvider from "./provider.seed";
import seedQueue from "./queue.seed";

/*----------------------------------
- SEED
----------------------------------*/

// Runs all seed functions in dependency order at startup
const initSeed = async () => {
  try {
    await seedRoles();
    await seedUsers();
    await seedProvider();
    await seedQueue();

    Logger.info("Seeding completed");
  } catch (error) {
    Logger.error("❌ Error initializing seed data:", error);
  }
};

export default initSeed;
