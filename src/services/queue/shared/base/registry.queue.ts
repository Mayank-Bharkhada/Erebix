// QUEUE REGISTRY FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// BASE
import BaseQueue from "@/services/queue/shared/base/base.queue";

// TYPES
import { addJobOptions, QueueName } from "@/services/queue/shared/types/types";

// QUEUE
import SetQueue from "../helpers/setQueue.helper";

/*----------------------------------
- REGISTRY
----------------------------------*/

// Manages all active queue instances — resolves QueueName to its BaseQueue
class QueueRegistry {
  private queues: Map<QueueName, BaseQueue> = new Map();

  constructor() {}

  // Instantiate and register a new queue by name
  public addQueue(name: QueueName) {
    if (this.queues.has(name)) {
      throw new Error(`Queue ${name} already exists`);
    }
    this.queues.set(name, new SetQueue(name));
    Logger.info(`Queue registered: ${name}`);
  }

  public getQueue(name: QueueName): BaseQueue | undefined {
    return this.queues.get(name);
  }

  // Delegate job addition to the correct queue instance
  public addJob(options: addJobOptions) {
    const queue = this.queues.get(options.queueName);
    if (!queue) return Logger.error(`Queue ${options.queueName} not found`);
    queue.addJob(options);
  }

  public getAllQueues(): BaseQueue[] {
    return Array.from(this.queues.values());
  }
}

export default QueueRegistry;
