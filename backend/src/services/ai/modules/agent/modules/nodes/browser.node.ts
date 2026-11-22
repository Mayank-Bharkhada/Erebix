// BROWSER NODE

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

// Executes the current plan step (navigate / click / fill) via the stealth browser
class BrowserNode extends BaseNode {
  async execute(state: NodeState): Promise<NodeResult> {
    const currentStep = state.plan?.steps[state.currentStepIndex];

    if (!currentStep) {
      return { analysisResult: "done" };
    }

    try {
      const { session, context } = await BrowserService.acquireSession(
        new URL(currentStep.params.url ?? "https://example.com").hostname,
        state.userId,
      );

      try {
        if (currentStep.action === "navigate" && currentStep.params.url) {
          await context.navigate(currentStep.params.url);
        } else if (currentStep.action === "click" && currentStep.params.selector) {
          await context.click(currentStep.params.selector);
        } else if (currentStep.action === "fill" && currentStep.params.selector) {
          await context.fill(currentStep.params.selector, currentStep.params.value ?? "");
        }

        return {
          executionPath: [`${currentStep.node}:${currentStep.action}`],
          networkLog: context.getNetworkLog(),
          browserSessionId: session.id,
          currentNode: "browser",
          currentStepIndex: state.currentStepIndex + 1,
          analysisResult: null,
        };
      } finally {
        await BrowserService.releaseSession(session.id, state.userId);
      }
    } catch (error) {
      return {
        error: `BrowserNode failed: ${error instanceof Error ? error.message : String(error)}`,
        currentNode: "browser",
      };
    }
  }
}

export default new BrowserNode();
