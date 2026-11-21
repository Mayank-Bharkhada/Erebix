// QUEUES MODEL FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Schema } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { IQueueData } from "../contract/types.queues";

/*----------------------------------
- SCHEMA
----------------------------------*/

export const queueSchema = new Schema<IQueueData>(
  {
    name: { type: String, required: true, unique: true },
    jobs: [{ type: Schema.Types.ObjectId, ref: "Job" }],
    data: { type: Object, default: {} },
    status: {
      type: String,
      enum: ["active", "deactive"],
      default: "deactive",
    },
  },
  { timestamps: true }
);

/*----------------------------------
- MODEL
----------------------------------*/

const getQueueModel = () => connections["queue"].model<IQueueData>("Queue", queueSchema);
export { getQueueModel };
