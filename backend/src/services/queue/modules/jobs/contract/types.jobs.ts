// JOBS TYPES FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { HydratedDocument, Types } from "mongoose";

// BULLMQ
import { JobsOptions } from "bullmq";

// TYPES
import { IQueueData } from "@/services/queue/modules/queues/contract/types.queues";
import { JobName } from "@/services/queue/shared/types/types";

/*----------------------------------
- TYPES
----------------------------------*/

// How often a job runs and over what evaluation window
export type IFrequencyConfig = {
  name: string;
  runEvery: number;
  evaluationPeriod: number;
};

export type IJobConfigs = {
  frequencies: IFrequencyConfig[];
};

// Plain data shape — no Document clash
export interface IJobData {
  _id?: Types.ObjectId;
  name: JobName;
  queue: Types.ObjectId | IQueueData;
  options: JobsOptions;
  configs: IJobConfigs;
  status: "active" | "deactive";
}

// Hydrated document type for mongoose operations
export type IJob = HydratedDocument<IJobData>;
