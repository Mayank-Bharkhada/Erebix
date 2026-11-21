// PLANNER NODE SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// LANGGRAPH
import { StateGraph } from "@langchain/langgraph";

// PROVIDERS
import LLMRegistry from "@/services/ai/modules/providers/llm/contract/registry.llm";
import EmbeddingsRegistry from "@/services/ai/modules/providers/embeddings/contract/registry.embeddings";

// KNOWLEDGE
import KnowledgeService from "@/services/ai/modules/knowledge/domain/service.knowledge";

// CONFIGS
import envConfig from "@/configs/env.config";

// STATE
import { StateAnnotation } from "@/services/ai/modules/agent/domain/state.agent";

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
  estimatedMode: z.enum(["on-demand", "persistent"]),
  condition: z.string().optional(),
  interval: z.number().optional(),
});

/*----------------------------------
- PLANNER NODE
----------------------------------*/

// plannerNode — knowledge cache check first, falls back to LLM structured generation
async function plannerNode(state: typeof StateAnnotation.State): Promise<Partial<typeof StateAnnotation.State>> {
  try {
    // Check knowledge cache first
    const embeddingsProvider = EmbeddingsRegistry.resolve(
      envConfig.providers.embeddings.provider,
    );
    const promptVector = await embeddingsProvider.embed(state.prompt);

    const similar = await KnowledgeService.searchTaskMemory(
      promptVector,
      state.userId,
      0.92,
    );

    // Cache hit — use the cached plan if success rate is good enough
    if (similar && similar.successRate > 0.7) {
      return {
        plan: { steps: similar.executionPath.map((s) => ({ node: "browser" as const, action: s, params: {} })) } as TaskPlan,
        executionPath: [],
        analysisResult: null,
      };
    }

    // Cache miss — call LLM for structured plan
    const llmProvider = LLMRegistry.resolve(envConfig.providers.llm.provider);

    // Build context with prior error if replanning
    const contextParts = [
      `Task: ${state.prompt}`,
      state.error ? `Prior error: ${state.error}` : "",
      state.executionPath.length > 0 ? `Previous steps: ${state.executionPath.join(" → ")}` : "",
      "Create an execution plan for this task. The plan is a JSON object with a 'steps' array.",
      "Each step has: node (one of: browser, scraper, search, auth, notify), action (string), params (object).",
      "Also include estimatedMode ('on-demand' or 'persistent').",
      'Example: {"steps":[{"node":"search","action":"query","params":{"query":"best laptop prices India"}}],"estimatedMode":"on-demand"}',
    ].filter(Boolean);

    const plan = await llmProvider.generateStructured(
      contextParts.join("\n\n"),
      TaskPlanSchema,
    );

    return {
      plan,
      executionPath: [],
      analysisResult: null,
    };
  } catch (error) {
    // LLM failure — set state.error, never return null plan with null error
    return {
      error: `Planner error: ${error instanceof Error ? error.message : String(error)}`,
      analysisResult: "done", // trigger FAIL route
    };
  }
}

export default plannerNode;
