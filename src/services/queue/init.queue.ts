// INIT QUEUE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// SERVICES
import { QueueService } from "@/services/queue/modules/queues/domain/service.queues";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// QUEUE
import QueueRegistry from "./shared/base/registry.queue";
import BaseQueue from "./shared/base/base.queue";

// TYPES
import { IJobData } from "@/services/queue/modules/jobs/contract/types.jobs";

/*----------------------------------
- INIT
----------------------------------*/

// Loads all active queues + jobs from DB and registers them at startup
const initQueue = async (): Promise<BaseQueue[]> => {
  const queueService = new QueueService();
  const queueRegistry = new QueueRegistry();
  const allQueues: BaseQueue[] = [];

  try {
    const queues = await queueService.getActive();

    for (const queue of queues) {
      Logger.info(`Processing Init For Active Queue: ${queue.name}`);
      queueRegistry.addQueue(queue.name);

      for (const job of queue.jobs as IJobData[]) {
        Logger.info(`Processing Init For Active Job: ${job.name}`);
        queueRegistry.addJob({
          queueName: queue.name,
          jobName: job.name,
          configs: job.configs,
          options: job.options,
        });
      }
    }

    const allRegisteredQueues = queueRegistry.getAllQueues();
    allQueues.push(...allRegisteredQueues);
    Logger.info("Queue system initialized.");
  } catch (error) {
    Logger.error("❌ Error initializing queue system:", error);
  }

  return allQueues;
};

export default initQueue;
