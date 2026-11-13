// TASK MEMORY MODEL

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

export type ITaskMemoryData = {
  _id?: Types.ObjectId;
  userId: string;
  qdrantId: string;
  canonicalPrompt: string;
  executionPath: string[];
  successRate: number;
  runCount: number;
  lastUsedAt: Date;
  createdAt: Date;
};

/*----------------------------------
- SCHEMA
----------------------------------*/

export const taskMemorySchema = new Schema<ITaskMemoryData>(
  {
    userId: { type: String, required: true, index: true },
    qdrantId: { type: String, required: true },
    canonicalPrompt: { type: String, required: true },
    executionPath: { type: [String], default: [] },
    successRate: { type: Number, default: 0 },
    runCount: { type: Number, default: 0 },
    lastUsedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

/*----------------------------------
- MODEL
----------------------------------*/

const getTaskMemoryModel = () =>
  connections["auth"].model<ITaskMemoryData>("TaskMemory", taskMemorySchema);

export default getTaskMemoryModel;
