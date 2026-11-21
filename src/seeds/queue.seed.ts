// QUEUE SEED FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Types } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// TYPES
import { IQueueData } from "@/services/queue/modules/queues/contract/types.queues";
import { IJobData } from "@/services/queue/modules/jobs/contract/types.jobs";

/*----------------------------------
- SEED
----------------------------------*/

const seedQueue = async () => {
  try {
    const QueueModel = connections["queue"].model<IQueueData>("Queue");
    const JobModel = connections["queue"].model<IJobData>("Job");

    let logQueue = await QueueModel.findOne({ name: "log" }).lean();
    if (!logQueue) {
      logQueue = await QueueModel.create({ name: "log", jobs: [], data: {}, status: "active" });
      Logger.info("Created default log queue");
    }

    let logJob = await JobModel.where("name").equals("log").findOne().lean();
    if (!logJob) {
      logJob = await JobModel.create({
        name: "log",
        queue: logQueue._id,
        options: { repeat: { pattern: "*/1 * * * *", tz: "UTC" } },
        status: "active",
      });

      await QueueModel.findByIdAndUpdate(logQueue._id, {
        $push: { jobs: logJob._id as Types.ObjectId },
      });

      Logger.info("Created default log job");
    }
  } catch (error) {
    Logger.error("❌ Error seeding queue data:", error);
  }
};

export default seedQueue;
