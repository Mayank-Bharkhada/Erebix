// SEARCH NODE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE
import BaseNode, { NodeState, NodeResult } from "./base.node";

// BROWSER SERVICE
import BrowserService from "@/services/browser/domain/service.browser";

// SHARED AI TYPES
import { SearchResult } from "@/services/ai/shared/types/types.ai";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

/*----------------------------------
- CLASS
----------------------------------*/

// Runs a DuckDuckGo search for the current step's query (or falls back to the prompt)
class SearchNode extends BaseNode {
  async execute(state: NodeState): Promise<NodeResult> {
    const currentStep = state.plan?.steps[state.currentStepIndex];
    const query = currentStep?.params.query ?? state.prompt;

    try {
      Logger.info(`SearchNode: querying for "${query}"`);
      const results: SearchResult[] = await BrowserService.search(query);
      Logger.info(`SearchNode: got ${results.length} results`);

      return {
        executionPath: ["search:query"],
        searchResults: results,
        currentNode: "search",
        currentStepIndex: state.currentStepIndex + 1,
        analysisResult: null,
      };
    } catch (error) {
      Logger.error(`SearchNode failed: ${error instanceof Error ? error.message : String(error)}`);
      return {
        error: `SearchNode failed: ${error instanceof Error ? error.message : String(error)}`,
        currentNode: "search",
      };
    }
  }
}

export default new SearchNode();
