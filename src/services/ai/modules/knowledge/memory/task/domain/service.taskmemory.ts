// TASK MEMORY SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// PROVIDERS
import VectorStoreRegistry from "@/services/ai/modules/providers/vectorstore/contract/registry.vectorstore";
import EmbeddingsRegistry from "@/services/ai/modules/providers/embeddings/contract/registry.embeddings";

// MODEL
import getTaskMemoryModel, { ITaskMemoryData } from "./model.taskmemory";

// CONFIGS
import envConfig from "@/configs/env.config";

/*----------------------------------
- SERVICE
----------------------------------*/

class TaskMemoryService {
  // Save a task execution to memory — embeds prompt, upserts to Qdrant + MongoDB
  async save(
    userId: string,
    prompt: string,
    executionPath: string[],
    successRate: number,
  ): Promise<void> {
    try {
      // Embed the prompt
      const embeddingsProvider = EmbeddingsRegistry.resolve(
        envConfig.providers.embeddings.provider,
      );
      const vector = await embeddingsProvider.embed(prompt);

      // Generate a unique Qdrant ID
      const qdrantId = `${userId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;

      // Upsert to Qdrant
      const vectorStore = VectorStoreRegistry.resolve(
        envConfig.providers.vectorStore.provider,
      );
      await vectorStore.upsert(
        envConfig.providers.vectorStore.collection,
        qdrantId,
        vector,
        { userId, prompt },
      );

      // Save to MongoDB
      const TaskMemoryModel = getTaskMemoryModel();
      await TaskMemoryModel.create({
        userId,
        qdrantId,
        canonicalPrompt: prompt,
        executionPath,
        successRate,
        runCount: 1,
        lastUsedAt: new Date(),
      });
    } catch (error) {
      // Graceful degradation — never crash the agent on memory save failure
      Logger.warn(`TaskMemoryService: save failed — continuing without memory: ${error}`);
    }
  }

  // Search for similar task memories — returns null on Qdrant failure
  async search(
    promptVector: number[],
    userId: string,
    threshold: number = 0.92,
  ): Promise<ITaskMemoryData | null> {
    try {
      const vectorStore = VectorStoreRegistry.resolve(
        envConfig.providers.vectorStore.provider,
      );

      const results = await vectorStore.search(
        envConfig.providers.vectorStore.collection,
        promptVector,
        1,
        { userId },
      );

      if (results.length === 0 || results[0].score < threshold) {
        return null;
      }

      // Look up in MongoDB by qdrantId from payload
      const qdrantId = results[0].id;
      const TaskMemoryModel = getTaskMemoryModel();
      const memory = await TaskMemoryModel.findOne({ qdrantId, userId });

      return memory;
    } catch (error) {
      // Graceful degradation — return null on failure, never throw
      Logger.warn(`TaskMemoryService: search failed — returning null: ${error}`);
      return null;
    }
  }

  // Update success rate for an existing memory entry
  async updateSuccessRate(
    qdrantId: string,
    userId: string,
    success: boolean,
  ): Promise<void> {
    try {
      const TaskMemoryModel = getTaskMemoryModel();
      const memory = await TaskMemoryModel.findOne({ qdrantId, userId });
      if (!memory) return;

      const newRunCount = memory.runCount + 1;
      const successCount = Math.round(memory.successRate * memory.runCount) + (success ? 1 : 0);
      memory.successRate = Math.min(Math.max(successCount / newRunCount, 0), 1);
      memory.runCount = newRunCount;
      memory.lastUsedAt = new Date();
      await memory.save();
    } catch (error) {
      Logger.warn(`TaskMemoryService: updateSuccessRate failed: ${error}`);
    }
  }
}

export default new TaskMemoryService();
