// BYPASS MEMORY MODEL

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

export type IBypassMemoryData = {
  _id?: Types.ObjectId;
  userId: string;
  domain: string;
  technique: string;
  successRate: number;
  runCount: number;
  successCount: number;
  lastRunAt: Date;
  trendDirection: "improving" | "degrading" | "stable";
  notes: string[];
  createdAt: Date;
};

/*----------------------------------
- SCHEMA
----------------------------------*/

export const bypassMemorySchema = new Schema<IBypassMemoryData>(
  {
    userId: { type: String, required: true, index: true },
    domain: { type: String, required: true, index: true },
    technique: { type: String, required: true },
    successRate: { type: Number, default: 0 },
    runCount: { type: Number, default: 0 },
    successCount: { type: Number, default: 0 },
    trendDirection: {
      type: String,
      enum: ["improving", "degrading", "stable"],
      default: "stable",
    },
    notes: { type: [String], default: [] },
    lastRunAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

/*----------------------------------
- MODEL
----------------------------------*/

const getBypassMemoryModel = () =>
  connections["auth"].model<IBypassMemoryData>("BypassMemory", bypassMemorySchema);

export default getBypassMemoryModel;
