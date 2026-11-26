// BROWSER NODE (Phase 5)
// Executes a plan step in a run-scoped, isolated browser context.

import BaseNode, { NodeState, NodeResult } from "./base.node";
import BrowserService from "@/services/browser/domain/service.browser";
import PacingService from "@/services/browser/modules/pacing/domain/service.pacing";
import {
  AccessChallengeError, detectChallenge,
} from "@/services/browser/modules/challenge/domain/service.challenge";

class BrowserNode extends BaseNode {
  // LLM plans sometimes invent class names (e.g. `a.learn-more`). Fall back to
  // simple element selectors rather than failing the whole run on a 30s timeout.
  private fallbackSelectors(selector: string): string[] {
    const s = String(selector || "");
    const candidates: string[] = [];
    if (/^a[.#\[]/.test(s) || /learn/i.test(s)) candidates.push("a");
    if (/button/i.test(s)) candidates.push("button");
    candidates.push("a, button");
    return candidates.filter((candidate) => candidate !== s);
  }

  async execute(state: NodeState): Promise<NodeResult> {
    const currentStep = state.plan?.steps[state.currentStepIndex];
    if (!currentStep) return { analysisResult: "done" };

    try {
      const domain = new URL(currentStep.params.url ?? "https://example.com").hostname;
      const { session, context } = await BrowserService.acquireSession(
        domain, state.orgId, state.userId,
        { runId: state.taskId, reuseSessionId: state.browserSessionId },
      );

      await PacingService.pause();
      // LLM-generated plans commonly say "open"; treat it as "navigate" so the
      // page actually loads before a scraper step reads it.
      const action = currentStep.action === "open" ? "navigate" : currentStep.action;
      if (action === "navigate" && currentStep.params.url) {
        await context.navigate(currentStep.params.url);
        if (await detectChallenge(context)) throw new AccessChallengeError();
      } else if (action === "click" && currentStep.params.selector) {
        const selector = String(currentStep.params.selector);
        try {
          await context.click(selector);
        } catch (firstError) {
          let clicked = false;
          for (const fallback of this.fallbackSelectors(selector)) {
            try {
              await context.click(fallback);
              clicked = true;
              break;
            } catch { /* try the next simple selector */ }
          }
          if (!clicked) throw firstError;
        }
      } else if (action === "fill" && currentStep.params.selector) {
        await context.fill(currentStep.params.selector, currentStep.params.value ?? "");
      }

      const screenshot = await context.screenshot().catch(() => null);
      return {
        executionPath: [`${currentStep.node}:${currentStep.action}`],
        networkLog: context.getNetworkLog(),
        browserSessionId: session.id,
        screenshots: screenshot ? [screenshot.toString("base64")] : [],
        currentNode: "browser",
        currentStepIndex: state.currentStepIndex + 1,
        analysisResult: null,
      };
      // Contexts are released once by RunRunner after the graph finishes.
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : String(error),
        currentNode: "browser",
      };
    }
  }
}

export default new BrowserNode();
