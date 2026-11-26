// PLANNER NODE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE
import BaseNode, { NodeState, NodeResult } from "@/services/ai/modules/agent/modules/nodes/base.node";

// PROVIDERS
import LLMRegistry from "@/services/ai/modules/providers/llm/contract/registry.llm";
import EmbeddingsRegistry from "@/services/ai/modules/providers/embeddings/contract/registry.embeddings";

// KNOWLEDGE — Phase 7: only verified, org-scoped patterns may seed a plan.
import VerifiedMemoryService, {
  verifiedPatternToPlan,
} from "@/services/ai/modules/knowledge/memory/verified/domain/service.verifiedmemory";

// CONFIGS
import envConfig from "@/configs/env.config";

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
      // Reuse only patterns verified by a completed Run in this org+user scope.
      const embeddingsProvider = EmbeddingsRegistry.resolve(envConfig.providers.embeddings.provider);
      const promptVector = await embeddingsProvider.embed(state.prompt);
      const similar = await new VerifiedMemoryService().search(
        promptVector, state.orgId, state.userId, 0.92,
      );

      if (similar) {
        return {
          plan: verifiedPatternToPlan(similar),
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
        "Allowed actions: browser → navigate|click|fill (params.url, params.selector, params.value); scraper → extract; search → query (params.query); auth → login; notify → log.",
        "Use simple selectors that are likely to exist (a, button, input[name=...]); never invent class names such as .learn-more.",
        'Example: {"steps":[{"node":"browser","action":"navigate","params":{"url":"https://example.com"}},{"node":"scraper","action":"extract","params":{}}]}',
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
