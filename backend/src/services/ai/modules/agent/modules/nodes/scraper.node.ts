// SCRAPER NODE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE
import BaseNode, { NodeState, NodeResult } from "./base.node";

// BROWSER SERVICE
import BrowserService from "@/services/browser/domain/service.browser";

/*----------------------------------
- CLASS
----------------------------------*/

// Extracts text, links, and structured data from the current browser session
class ScraperNode extends BaseNode {
  async execute(state: NodeState): Promise<NodeResult> {
    const currentStep = state.plan?.steps[state.currentStepIndex];
    const domain = currentStep?.params.url
      ? new URL(currentStep.params.url).hostname
      : "example.com";

    try {
      const { session, context } = await BrowserService.acquireSession(
        domain, state.orgId, state.userId,
        { runId: state.taskId, reuseSessionId: state.browserSessionId },
      );

      const text = await context.evaluate(() => document.body.innerText);
      const links = await context.evaluate(() =>
        Array.from(document.querySelectorAll("a[href]")).map((a) => ({
          href: (a as HTMLAnchorElement).href,
          text: (a as HTMLAnchorElement).textContent?.trim() ?? "",
        })),
      );

      return {
        executionPath: ["scraper:extract"],
        scrapedData: [{ text, links }],
        browserSessionId: session.id,
        currentNode: "scraper",
        currentStepIndex: state.currentStepIndex + 1,
        analysisResult: null,
      };
      // Contexts are released once by RunRunner after the graph finishes.
    } catch (error) {
      return {
        error: `ScraperNode failed: ${error instanceof Error ? error.message : String(error)}`,
        currentNode: "scraper",
      };
    }
  }
}

export default new ScraperNode();
