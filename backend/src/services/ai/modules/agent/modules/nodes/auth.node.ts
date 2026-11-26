// AUTH NODE (Phase 4)
// Runs user-configured login against an isolated browser context.
// Credential plaintext is decrypted inside AuthFlowService and never stored in state.

import BaseNode, { NodeState, NodeResult } from "./base.node";
import BrowserService from "@/services/browser/domain/service.browser";
import AuthFlowService from "@/services/automation/domain/service.auth";

class AuthNode extends BaseNode {
  async execute(state: NodeState): Promise<NodeResult> {
    const config = state.loginConfig;
    const currentStep = state.plan?.steps[state.currentStepIndex];
    const credentialRef = config?.credentialRef ?? currentStep?.params?.credentialId;

    if (!config || !credentialRef) {
      return {
        executionPath: ["auth:skip"],
        currentNode: "auth",
        currentStepIndex: state.currentStepIndex + 1,
        analysisResult: null,
      };
    }

    let domain = config.website;
    try {
      domain = new URL(config.loginUrl).hostname;
    } catch {
      // validateLoginConfig will reject an invalid URL in AuthFlowService
    }

    const { session, context } = await BrowserService.acquireSession(
      domain.replace(/^https?:\/\//i, "").split("/")[0],
      state.orgId,
      state.userId,
      { runId: state.taskId, reuseSessionId: state.browserSessionId },
    );

    try {
      await new AuthFlowService().login(context, config, state.orgId, state.userId, state.taskId);
      return {
        executionPath: ["auth:login"],
        browserSessionId: session.id,
        currentNode: "auth",
        currentStepIndex: state.currentStepIndex + 1,
        analysisResult: null,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { error: message, currentNode: "auth" };
    }
    // Contexts are released once by RunRunner after the graph finishes.
  }
}

export default new AuthNode();
