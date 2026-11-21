// QUEUES TYPES FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { HydratedDocument, Types } from "mongoose";

// TYPES
import { IJobData } from "@/services/queue/modules/jobs/contract/types.jobs";
import { QueueName } from "@/services/queue/shared/types/types";

/*----------------------------------
- TYPES
----------------------------------*/

// Plain data shape — no Document clash
export interface IQueueData {
  _id?: Types.ObjectId;
  name: QueueName;
  jobs: Types.ObjectId[] | IJobData[];
  data: Record<string, unknown>;
  status: "active" | "deactive";
}

// Hydrated document type for mongoose operations
export type IQueue = HydratedDocument<IQueueData>;
