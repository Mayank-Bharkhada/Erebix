// DURABLE RUN QUEUE (Phase 2)
// MongoDB owns Run state; BullMQ only dispatches work to workers.

import { Job, Queue, Worker } from "bullmq";
import { redisQueue } from "@/configs/redis.config";
import { Logger } from "@/shared/utils/logger.util";
import RunRunner from "@/services/automation/domain/service.runner";

export const RUN_QUEUE_NAME = "runs";
export const EXECUTE_RUN_JOB = "execute-run";

export type RunJobData = {
  orgId: string;
  runId: string;
  admitted: boolean;
};

const runner = new RunRunner();

class RunQueue {
  private queue = new Queue<RunJobData>(RUN_QUEUE_NAME, { connection: redisQueue });
  private worker = new Worker<RunJobData>(
    RUN_QUEUE_NAME,
    (job: Job<RunJobData>) => runner.execute(job.data.runId, job.data.orgId, job.data.admitted),
    { connection: redisQueue, concurrency: 2, lockDuration: 60_000 },
  );

  constructor() {
    this.worker.on("failed", (job, error) => {
      Logger.error(`Run job '${job?.id ?? "unknown"}' failed: ${error.message}`);
    });
    this.worker.on("error", (error) => Logger.error(`Run worker error: ${error.message}`));
  }

  /** jobId derived from runId makes dispatch idempotent across replicas. */
  async enqueue(data: RunJobData): Promise<string> {
    const job = await this.queue.add(EXECUTE_RUN_JOB, data, {
      jobId: data.runId,
      attempts: 1,
      removeOnComplete: { age: 7 * 24 * 3600 },
      removeOnFail: false,
    });
    return job.id!;
  }

  getQueue(): Queue<RunJobData> {
    return this.queue;
  }

  async close(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
  }
}

export default new RunQueue();
