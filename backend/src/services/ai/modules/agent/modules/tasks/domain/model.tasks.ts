// TASK MODEL FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// MONGOOSE
import { Schema, Types } from "mongoose";

// CONNECTIONS
import { connections } from "@/shared/constants/db.constant";

// SHARED AI TYPES
import { TaskPlan, NetworkRequest } from "@/services/ai/shared/types/types.ai";

/*----------------------------------
- TYPES
----------------------------------*/

export type ITaskData = {
  _id?: Types.ObjectId;
  orgId: string;
  userId: string;
  prompt: string;
  status: "planning" | "executing" | "completed" | "failed" | "cancelled";
  plan: TaskPlan | null;
  executionPath: string[];
  result: any;
  error: string | null;
  retryCount: number;
  replanCount: number;
  bullJobId?: string;
  lastRunAt?: Date;
  networkLog: NetworkRequest[];
  createdAt: Date;
  updatedAt: Date;
};

/*----------------------------------
- SCHEMA
----------------------------------*/

export const taskSchema = new Schema<ITaskData>(
  {
    orgId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    prompt: { type: String, required: true },
    status: {
      type: String,
      enum: ["planning", "executing", "completed", "failed", "cancelled"],
      default: "planning",
    },
    plan: { type: Schema.Types.Mixed, default: null },
    executionPath: { type: [String], default: [] },
    result: { type: Schema.Types.Mixed, default: null },
    error: { type: String, default: null },
    retryCount: { type: Number, default: 0 },
    replanCount: { type: Number, default: 0 },
    bullJobId: { type: String },
    lastRunAt: { type: Date },
    networkLog: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true },
);

// Tenant-scoped queries always include orgId (P1-06)
taskSchema.index({ orgId: 1, userId: 1, createdAt: -1 });

/*----------------------------------
- MODEL
----------------------------------*/

const getTaskModel = () => connections["auth"].model<ITaskData>("AgentTask", taskSchema);

export default getTaskModel;
