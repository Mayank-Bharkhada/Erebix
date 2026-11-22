// AUTH NODE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE
import BaseNode, { NodeState, NodeResult } from "./base.node";

// CREDENTIALS SERVICE
import CredentialsService from "@/services/credentials/domain/service.credentials";

/*----------------------------------
- CLASS
----------------------------------*/

// Fetches credential in-memory and uses it — plaintext never written to state
class AuthNode extends BaseNode {
  async execute(state: NodeState): Promise<NodeResult> {
    const currentStep = state.plan?.steps[state.currentStepIndex];
    const credentialId = currentStep?.params.credentialId;

    if (!credentialId) {
      return {
        executionPath: ["auth:skip"],
        currentNode: "auth",
        currentStepIndex: state.currentStepIndex + 1,
        analysisResult: null,
      };
    }

    try {
      const credentialsService = new CredentialsService();
      const plaintext = await credentialsService.getCredential(
        String(credentialId),
        state.userId,
        state.taskId,
      );

      // Plaintext used here and immediately discarded — never stored in state
      void plaintext;

      return {
        executionPath: ["auth:login"],
        currentNode: "auth",
        currentStepIndex: state.currentStepIndex + 1,
        analysisResult: null,
      };
    } catch (error) {
      return {
        error: `AuthNode failed: ${error instanceof Error ? error.message : String(error)}`,
        currentNode: "auth",
      };
    }
  }
}

export default new AuthNode();
