// VERIFIED MEMORY SERVICE (Phase 7)
// Learns only from verified, org-scoped outcomes with provenance.

import { Logger } from "@/shared/utils/logger.util";
import EmbeddingsRegistry from "@/services/ai/modules/providers/embeddings/contract/registry.embeddings";
import VectorStoreRegistry from "@/services/ai/modules/providers/vectorstore/contract/registry.vectorstore";
import envConfig from "@/configs/env.config";
import getVerifiedPatternModel from "./model.verifiedmemory";
import { IVerifiedPatternData, MemoryProvenance } from "./types.verifiedmemory";
import { TaskPlan } from "@/services/ai/shared/types/types.ai";

export const verifiedPatternToPlan = (pattern: IVerifiedPatternData): TaskPlan => ({
  steps: (pattern.plan?.steps ?? []).map((step) => ({
    node: step.node,
    action: step.action,
    params: step.params ?? {},
  })),
});

export default class VerifiedMemoryService {
  /** Only call this with `verification === "verified"` and a completed Run. */
  async recordVerified(params: {
    orgId: string;
    userId: string;
    prompt: string;
    plan: TaskPlan;
    provenance: MemoryProvenance;
  }): Promise<void> {
    try {
      if (!params.plan.steps.length) return;
      const Model = getVerifiedPatternModel();
      const existing = await Model.findOne({
        orgId: params.orgId,
        userId: params.userId,
        canonicalPrompt: params.prompt,
      });

      if (existing) {
        existing.successCount += 1;
        existing.runCount += 1;
        existing.lastVerifiedAt = new Date();
        existing.plan = params.plan;
        existing.provenance = params.provenance;
        await existing.save();
        return;
      }

      const embeddingsProvider = EmbeddingsRegistry.resolve(envConfig.providers.embeddings.provider);
      const vector = await embeddingsProvider.embed(params.prompt);
      const qdrantId = `verified-${params.orgId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      await VectorStoreRegistry.resolve(envConfig.providers.vectorStore.provider).upsert(
        envConfig.providers.vectorStore.collection,
        qdrantId,
        vector,
        { orgId: params.orgId, userId: params.userId, prompt: params.prompt, qdrantId },
      );
      await Model.create({
        orgId: params.orgId,
        userId: params.userId,
        qdrantId,
        canonicalPrompt: params.prompt,
        plan: params.plan,
        successCount: 1,
        runCount: 1,
        lastVerifiedAt: new Date(),
        provenance: params.provenance,
      });
    } catch (error) {
      // Memory is an optimisation — never fail a verified run because of it.
      Logger.warn(`VerifiedMemoryService: record failed — continuing: ${error}`);
    }
  }

  /** Returns a verified pattern only; outages and low scores are misses. */
  async search(
    promptVector: number[],
    orgId: string,
    userId: string,
    threshold = 0.92,
  ): Promise<IVerifiedPatternData | null> {
    try {
      const results = await VectorStoreRegistry.resolve(envConfig.providers.vectorStore.provider).search(
        envConfig.providers.vectorStore.collection,
        promptVector,
        1,
        { orgId, userId },
      );
      if (!results.length || results[0].score < threshold) return null;
      const pattern = await getVerifiedPatternModel().findOne({
        qdrantId: results[0].id, orgId, userId,
      }).lean();
      if (!pattern || pattern.successCount < 1) return null;
      return pattern;
    } catch (error) {
      Logger.warn(`VerifiedMemoryService: search failed — treating as miss: ${error}`);
      return null;
    }
  }
}
