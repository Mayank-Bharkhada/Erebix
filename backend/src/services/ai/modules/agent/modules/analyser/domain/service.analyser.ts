// ANALYSER NODE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE
import BaseNode, { NodeState, NodeResult } from "@/services/ai/modules/agent/modules/nodes/base.node";

// PROVIDERS
import LLMRegistry from "@/services/ai/modules/providers/llm/contract/registry.llm";

// KNOWLEDGE
import KnowledgeService from "@/services/ai/modules/knowledge/domain/service.knowledge";

// CONFIGS
import envConfig from "@/configs/env.config";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

/*----------------------------------
- CLASS
----------------------------------*/

// LLM-based done/retry/replan decision with escalation logic and result synthesis
class AnalyserNode extends BaseNode {
  async execute(state: NodeState): Promise<NodeResult> {
    // Error already set — fail immediately
    if (state.error) {
      return { analysisResult: "done" };
    }

    // No data collected yet — end rather than loop forever
    if (state.scrapedData.length === 0 && state.searchResults.length === 0 && !state.result) {
      Logger.warn(`AnalyserNode: no data collected — ending task`);
      return { analysisResult: "done" };
    }

    try {
      const llmProvider = LLMRegistry.resolve(envConfig.providers.llm.provider);

      const prompt = [
        `Task: ${state.prompt}`,
        `Data collected: ${JSON.stringify(state.scrapedData.slice(-5))}`,
        `Search results: ${JSON.stringify(state.searchResults.slice(-5))}`,
        `Current result: ${JSON.stringify(state.result)}`,
        "",
        "Decide: is the task done, should we retry the current step, or should we replan?",
        "Respond with exactly one word: done, retry, or replan",
      ].join("\n");

      const rawDecision = (await llmProvider.generate(prompt)).trim().toLowerCase();
      const decision = rawDecision.includes("replan") ? "replan"
        : rawDecision.includes("retry") ? "retry"
        : "done";

      if (decision === "retry") {
        if (state.retryCount >= envConfig.agent.maxRetries) {
          return { analysisResult: "replan", retryCount: state.retryCount };
        }
        return { analysisResult: "retry", retryCount: state.retryCount + 1 };
      }

      if (decision === "replan") {
        if (state.replanCount >= envConfig.agent.maxReplans) {
          return {
            error: `Max replans (${envConfig.agent.maxReplans}) reached — task could not be completed`,
            analysisResult: "done",
          };
        }
        return { analysisResult: "replan", replanCount: state.replanCount + 1 };
      }

      // Done — synthesize result and save task memory
      let result: any = null;
      if (state.searchResults.length > 0 || state.scrapedData.length > 0) {
        try {
          const summaryPrompt = [
            `Task: ${state.prompt}`,
            `Search results: ${JSON.stringify(state.searchResults.slice(-10))}`,
            `Scraped data: ${JSON.stringify(state.scrapedData.slice(-5))}`,
            "",
            "Based on the data collected, provide a clear, concise answer to the task.",
          ].join("\n");
          result = await llmProvider.generate(summaryPrompt);
        } catch (err) {
          Logger.warn(`AnalyserNode: failed to synthesize result, using raw data: ${err}`);
          result = state.searchResults.length > 0 ? state.searchResults : state.scrapedData;
        }
      }

      try {
        await KnowledgeService.saveTaskMemory(state.userId, state.prompt, state.executionPath, 1.0);
      } catch (err) {
        Logger.warn(`AnalyserNode: failed to save task memory: ${err}`);
      }

      return { analysisResult: "done", result };
    } catch (error) {
      Logger.warn(`AnalyserNode: LLM decision failed, defaulting to done: ${error}`);
      return { analysisResult: "done" };
    }
  }
}

export default new AnalyserNode();
