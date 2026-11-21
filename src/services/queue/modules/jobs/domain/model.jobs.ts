// JOBS MODEL FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Schema } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// TYPES
import { IJobData } from "../contract/types.jobs";

/*----------------------------------
- SCHEMA
----------------------------------*/

const FrequencySchema = new Schema(
  {
    name: { type: String, required: true },
    runEvery: { type: Number, required: true },
    evaluationPeriod: { type: Number, required: true },
  },
  { _id: false }
);

const ConfigSchema = new Schema(
  {
    frequencies: { type: [FrequencySchema], default: [] },
  },
  { _id: false }
);

export const jobSchema = new Schema<IJobData>(
  {
    name: { type: String, unique: true, required: true },
    queue: { type: Schema.Types.ObjectId, ref: "Queue", required: true, index: true },
    options: { type: Object, default: {} },
    configs: { type: ConfigSchema, default: {} },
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

const getJobModel = () => connections["queue"].model<IJobData>("Job", jobSchema);
export { getJobModel };
