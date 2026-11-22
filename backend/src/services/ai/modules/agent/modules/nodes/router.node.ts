// ROUTER NODE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE
import BaseNode, { NodeState, NodeResult } from "./base.node";

/*----------------------------------
- CLASS
----------------------------------*/

// Reads the current plan step and writes currentNode into state so the graph
// can route to the correct execution node via a conditional edge
class RouterNode extends BaseNode {
  async execute(state: NodeState): Promise<NodeResult> {
    if (state.error) {
      return { currentNode: "__end__" };
    }

    const nextStep = state.plan?.steps[state.currentStepIndex];

    if (!nextStep) {
      return { currentNode: "__end__" };
    }

    return { currentNode: nextStep.node };
  }
}

export default new RouterNode();
