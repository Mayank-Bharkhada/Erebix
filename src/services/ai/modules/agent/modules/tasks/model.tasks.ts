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
  userId: string;
  prompt: string;
  mode: "on-demand" | "persistent";
  status: "planning" | "executing" | "completed" | "failed" | "monitoring" | "condition_met" | "cancelled";
  plan: TaskPlan | null;
  executionPath: string[];
  result: any;
  error: string | null;
  retryCount: number;
  replanCount: number;
  condition?: string;
  interval?: number;
  bullJobId?: string;
  lastRunAt?: Date;
  nextRunAt?: Date;
  networkLog: NetworkRequest[];
  createdAt: Date;
  updatedAt: Date;
};

/*----------------------------------
- SCHEMA
----------------------------------*/

export const taskSchema = new Schema<ITaskData>(
  {
    userId: { type: String, required: true, index: true },
    prompt: { type: String, required: true },
    mode: { type: String, enum: ["on-demand", "persistent"], required: true },
    status: {
      type: String,
      enum: ["planning", "executing", "completed", "failed", "monitoring", "condition_met", "cancelled"],
      default: "planning",
    },
    plan: { type: Schema.Types.Mixed, default: null },
    executionPath: { type: [String], default: [] },
    result: { type: Schema.Types.Mixed, default: null },
    error: { type: String, default: null },
    retryCount: { type: Number, default: 0 },
    replanCount: { type: Number, default: 0 },
    condition: { type: String },
    interval: { type: Number },
    bullJobId: { type: String },
    lastRunAt: { type: Date },
    nextRunAt: { type: Date },
    networkLog: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true },
);

/*----------------------------------
- MODEL
----------------------------------*/

const getTaskModel = () => connections["auth"].model<ITaskData>("AgentTask", taskSchema);

export default getTaskModel;
