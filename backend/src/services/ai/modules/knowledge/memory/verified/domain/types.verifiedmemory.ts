// VERIFIED MEMORY TYPES (Phase 7)

import { Types } from "mongoose";
import { TaskPlan } from "@/services/ai/shared/types/types.ai";

export type MemoryProvenance = {
  runId: string;
  automationId: string;
  versionId: string;
  orgId: string;
  userId: string;
};

export type IVerifiedPatternData = {
  _id?: Types.ObjectId;
  orgId: string;
  userId: string;
  qdrantId: string;
  canonicalPrompt: string;
  plan: TaskPlan;
  successCount: number;
  runCount: number;
  lastVerifiedAt: Date;
  provenance: MemoryProvenance;
  createdAt?: Date;
  updatedAt?: Date;
};
