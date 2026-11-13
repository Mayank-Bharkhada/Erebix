// OUTPUT FILTER MODEL

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Schema, Types } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

/*----------------------------------
- TYPES
----------------------------------*/

export type IOutputFilterData = {
  _id?: Types.ObjectId;
  userId: string;
  domain: string;
  pattern: string;
  status: "pending" | "confirmed";
  hits: number;
  unusedRunCount: number;
  createdAt: Date;
};

/*----------------------------------
- SCHEMA
----------------------------------*/

export const outputFilterSchema = new Schema<IOutputFilterData>(
  {
    userId: { type: String, required: true, index: true },
    domain: { type: String, required: true, index: true },
    pattern: { type: String, required: true },
    status: { type: String, enum: ["pending", "confirmed"], default: "pending" },
    hits: { type: Number, default: 0 },
    unusedRunCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

/*----------------------------------
- MODEL
----------------------------------*/

const getOutputFilterModel = () =>
  connections["auth"].model<IOutputFilterData>("OutputFilter", outputFilterSchema);

export default getOutputFilterModel;
