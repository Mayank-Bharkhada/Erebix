// ANALYSER NODE SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// PROVIDERS
import LLMRegistry from "@/services/ai/modules/providers/llm/contract/registry.llm";

// KNOWLEDGE
import KnowledgeService from "@/services/ai/modules/knowledge/domain/service.knowledge";

// CONFIGS
import envConfig from "@/configs/env.config";

// STATE
import { StateAnnotation } from "@/services/ai/modules/agent/domain/state.agent";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

/*----------------------------------
- ANALYSER NODE
----------------------------------*/

// analyserNode — LLM-based done/retry/replan decision with escalation logic
async function analyserNode(state: typeof StateAnnotation.State): Promise<Partial<typeof StateAnnotation.State>> {
  // If error already set, fail immediately
  if (state.error) {
    return { analysisResult: "done" };
  }

  // If no result yet and this is the first analysis, just check if we have data
  if (state.scrapedData.length === 0 && state.searchResults.length === 0 && !state.result) {
    Logger.warn(`AnalyserNode: no data collected — searchResults=${state.searchResults.length}, scrapedData=${state.scrapedData.length}, ending task`);
    // No data collected yet — keep going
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
    // Extract keyword — LLM may return "done." or "The task is done" instead of just "done"
    const decision = rawDecision.includes("replan") ? "replan"
      : rawDecision.includes("retry") ? "retry"
      : "done";

    // Escalation: retry → replan at MAX_RETRIES
    if (decision === "retry") {
      if (state.retryCount >= envConfig.agent.maxRetries) {
        // Escalate to replan
        return {
          analysisResult: "replan",
          retryCount: state.retryCount,
        };
      }
      return {
        analysisResult: "retry",
        retryCount: state.retryCount + 1,
      };
    }

    // Escalation: replan → FAIL at MAX_REPLANS
    if (decision === "replan") {
      if (state.replanCount >= envConfig.agent.maxReplans) {
        // Set error and trigger FAIL
        return {
          error: `Max replans (${envConfig.agent.maxReplans}) reached — task could not be completed`,
          analysisResult: "done",
        };
      }
      return {
        analysisResult: "replan",
        replanCount: state.replanCount + 1,
      };
    }

    // Done — synthesize result from collected data, save task memory
    if (decision === "done") {
      // Synthesize a final result from collected data using the LLM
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
          result = state.searchResults.length > 0
            ? state.searchResults
            : state.scrapedData;
        }
      }

      try {
        await KnowledgeService.saveTaskMemory(
          state.userId,
          state.prompt,
          state.executionPath,
          1.0,
        );
      } catch (err) {
        Logger.warn(`AnalyserNode: failed to save task memory: ${err}`);
      }

      return { analysisResult: "done", result };
    }

    // Default to done — synthesize result from collected data
    Logger.warn(`AnalyserNode: unexpected decision '${rawDecision}', defaulting to done`);
    let fallbackResult: any = null;
    if (state.searchResults.length > 0 || state.scrapedData.length > 0) {
      fallbackResult = state.searchResults.length > 0
        ? state.searchResults
        : state.scrapedData;
    }
    return { analysisResult: "done", result: fallbackResult };
  } catch (error) {
    Logger.warn(`AnalyserNode: LLM decision failed, defaulting to done: ${error}`);
    return { analysisResult: "done" };
  }
}

// Conditional edge router — determines next node from analysisResult
export function routeAfterAnalysis(state: typeof StateAnnotation.State): string {
  if (state.analysisResult === "done") {
    return "__end__";
  }

  if (state.analysisResult === "retry") {
    if (state.retryCount >= envConfig.agent.maxRetries) {
      return "analyser";
    }
    return state.currentNode || "browser";
  }

  if (state.analysisResult === "replan") {
    if (state.replanCount >= envConfig.agent.maxReplans) {
      return "__end__";
    }
    return "planner";
  }

  return "__end__";
}

export default analyserNode;
