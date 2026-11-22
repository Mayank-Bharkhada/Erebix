// PLANNER NODE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE
import BaseNode, { NodeState, NodeResult } from "@/services/ai/modules/agent/modules/nodes/base.node";

// PROVIDERS
import LLMRegistry from "@/services/ai/modules/providers/llm/contract/registry.llm";
import EmbeddingsRegistry from "@/services/ai/modules/providers/embeddings/contract/registry.embeddings";

// KNOWLEDGE
import KnowledgeService from "@/services/ai/modules/knowledge/domain/service.knowledge";

// CONFIGS
import envConfig from "@/configs/env.config";

// SHARED AI TYPES
import { TaskPlan } from "@/services/ai/shared/types/types.ai";

// ZOD
import { z } from "zod";

/*----------------------------------
- SCHEMA
----------------------------------*/

const TaskPlanSchema = z.object({
  steps: z.array(
    z.object({
      node: z.enum(["browser", "scraper", "search", "auth", "notify"]),
      action: z.string(),
      params: z.record(z.string(), z.any()),
    }),
  ),
  condition: z.string().optional(),
});

/*----------------------------------
- CLASS
----------------------------------*/

// Checks knowledge cache first, falls back to LLM structured generation
class PlannerNode extends BaseNode {
  async execute(state: NodeState): Promise<NodeResult> {
    try {
      // Check knowledge cache first
      const embeddingsProvider = EmbeddingsRegistry.resolve(envConfig.providers.embeddings.provider);
      const promptVector = await embeddingsProvider.embed(state.prompt);
      const similar = await KnowledgeService.searchTaskMemory(promptVector, state.userId, 0.92);

      if (similar && similar.successRate > 0.7) {
        return {
          plan: {
            steps: similar.executionPath.map((s) => ({ node: "browser" as const, action: s, params: {} })),
          } as TaskPlan,
          currentStepIndex: 0,
          executionPath: [],
          analysisResult: null,
        };
      }

      // Cache miss — call LLM for structured plan
      const llmProvider = LLMRegistry.resolve(envConfig.providers.llm.provider);

      const contextParts = [
        `Task: ${state.prompt}`,
        state.error ? `Prior error: ${state.error}` : "",
        state.executionPath.length > 0 ? `Previous steps: ${state.executionPath.join(" → ")}` : "",
        "Create an execution plan for this task. The plan is a JSON object with a 'steps' array.",
        "Each step has: node (one of: browser, scraper, search, auth, notify), action (string), params (object).",
        'Example: {"steps":[{"node":"search","action":"query","params":{"query":"best laptop prices India"}}]}',
      ].filter(Boolean);

      const plan = await llmProvider.generateStructured(contextParts.join("\n\n"), TaskPlanSchema);

      return {
        plan,
        currentStepIndex: 0,
        executionPath: [],
        analysisResult: null,
      };
    } catch (error) {
      return {
        error: `PlannerNode failed: ${error instanceof Error ? error.message : String(error)}`,
        analysisResult: "done",
      };
    }
  }
}

export default new PlannerNode();
