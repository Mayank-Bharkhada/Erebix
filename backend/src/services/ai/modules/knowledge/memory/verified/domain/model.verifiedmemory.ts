// VERIFIED MEMORY MODEL (Phase 7)

import { Schema } from "mongoose";
import { connections } from "@/shared/constants/db.constant";
import { IVerifiedPatternData } from "./types.verifiedmemory";

export const verifiedPatternSchema = new Schema<IVerifiedPatternData>({
  orgId: { type: String, required: true, index: true },
  userId: { type: String, required: true, index: true },
  qdrantId: { type: String, required: true },
  canonicalPrompt: { type: String, required: true },
  plan: { type: Schema.Types.Mixed, required: true },
  successCount: { type: Number, default: 1 },
  runCount: { type: Number, default: 1 },
  lastVerifiedAt: { type: Date, default: Date.now },
  provenance: { type: Schema.Types.Mixed, required: true },
}, { timestamps: true });
verifiedPatternSchema.index({ orgId: 1, userId: 1, canonicalPrompt: 1 });
verifiedPatternSchema.index({ orgId: 1, qdrantId: 1 });

const getVerifiedPatternModel = () =>
  connections["auth"].model<IVerifiedPatternData>("VerifiedPattern", verifiedPatternSchema);

export default getVerifiedPatternModel;
