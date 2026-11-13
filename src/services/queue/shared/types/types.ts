// QUEUE TYPES FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BULLMQ
import { Job, JobsOptions } from "bullmq";

/*----------------------------------
- TYPES
----------------------------------*/

export type QueueName = "vivid" | "seatgeek" | "skybox" | "match" | "log" | "agent";

export type JobName =
  // VIVID
  | "vividTokens"
  | "vividEvents"
  | "vividListings"
  // SEATGEEK
  | "seatgeekEvents"
  | "seatgeekSales"
  // SKYBOX
  | "skyboxPurchases"
  // MATCH
  | "matchVenues"
  | "matchEvents"
  // LOG
  | "log"
  // AGENT
  | "agent-task";

export type JobRegistryOptions = {
  name: QueueName;
};

export type addJobOptions = {
  queueName: QueueName;
  jobName: JobName;
  configs: object;
  options: JobsOptions;
};

export type upsertJobOptions = {
  job: Job;
  options: JobsOptions;
  configs: object;
};
