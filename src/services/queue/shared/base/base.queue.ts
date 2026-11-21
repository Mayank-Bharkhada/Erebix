// BASE QUEUE FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BULLMQ
import { Queue, Worker, Job } from "bullmq";

// CONFIG
import { redisQueue } from "@/configs/redis.config";

// SERVICES
import { JobService } from "@/services/queue/modules/jobs/domain/service.jobs";

// PACKAGES
import JobRegistry from "@/services/queue/modules/jobs/contract/registry.job";

// TYPES
import { addJobOptions, JobName, upsertJobOptions } from "../types/types";

/*----------------------------------
- CLASS
----------------------------------*/

abstract class BaseQueue {
  protected queue: Queue;
  protected worker: Worker;

  constructor(public queueName: string) {
    this.queue = new Queue(queueName, { connection: redisQueue });
    this.worker = new Worker(queueName, this.process.bind(this), {
      connection: redisQueue,
      concurrency: 1,
      lockDuration: 24 * 60 * 60 * 1000, // 24h lock to prevent duplicate runs
    });
  }

  // Called by BullMQ worker for each job — resolves concrete job from registry
  async process(job: Job): Promise<void> {
    try {
      const currentJob = await JobService.getByName(job.name);

      if (!currentJob) {
        return console.warn(`${job.name} no job found in DB.`);
      }

      if (currentJob?.status !== "active") {
        return console.warn(`${job.name} is deactive.`);
      }

      const { job: currentJobToProcess } = new JobRegistry(job.name as JobName);
      await this.upsertJob({
        job,
        options: currentJob?.options ?? {},
        configs: currentJob?.configs ?? {},
      });

      console.log(`${job.name} Started:`, job.data);
      console.time(`${job.name}_${job.id}`);
      const result = await currentJobToProcess?.process(
        currentJob?.configs ?? {},
      );
      console.timeEnd(`${job.name}_${job.id}`);
      console.log(`${job.name} Completed:`, job.data);
      return result;
    } catch (err) {
      console.error(err);
      throw err;
    }
  }

  // Schedule or add a one-off job to this queue
  public addJob(options: addJobOptions) {
    this.queue.add(options.jobName, options.configs, options.options);
  }

  // Re-sync the BullMQ scheduler when job options change in DB
  public async upsertJob(options: upsertJobOptions) {
    const { job, options: newOptions, configs: newConfigs } = options;

    try {
      const repeatOptions = (newOptions as any).repeat || {};

      if (!job?.id) {
        return console.error(
          `Failed to update job pattern for ${Job.name}:`,
          "No Job Id",
        );
      }

      // BullMQ repeat job IDs follow the pattern repeat:<schedulerId>:<timestamp>
      const repeatJobPattern = /^repeat:[a-zA-Z0-9]+:\d+$/;
      if (!repeatJobPattern.test(job.id)) {
        return console.error(
          `Failed to update job pattern for ${Job.name}:`,
          "Unmatch Job Id Pattern",
        );
      }

      const schedulerId = job.id.split(":")[1];

      await this.queue.upsertJobScheduler(schedulerId, repeatOptions, {
        name: job.name,
        data: newConfigs,
        opts: newOptions,
      });

      console.log(
        `Successfully upserted job scheduler for ${job.name} with scheduler ID ${schedulerId}.`,
      );
    } catch (error) {
      console.error(`Failed to update job pattern for ${job.name}:`, error);
    }
  }

  // Exposed for BullMQAdapter / Bull Board dashboard
  public getQueueInstance(): Queue {
    return this.queue;
  }
}

export default BaseQueue;
