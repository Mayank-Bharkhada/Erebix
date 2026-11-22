// NOTIFY NODE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BASE
import BaseNode, { NodeState, NodeResult } from "./base.node";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

/*----------------------------------
- CLASS
----------------------------------*/

// Logs the result for now — will dispatch webhook / email in a future iteration
class NotifyNode extends BaseNode {
  async execute(state: NodeState): Promise<NodeResult> {
    Logger.info(`NotifyNode: task '${state.taskId}' result — ${JSON.stringify(state.result)}`);

    return {
      executionPath: ["notify:log"],
      currentNode: "notify",
      currentStepIndex: state.currentStepIndex + 1,
      analysisResult: null,
    };
  }
}

export default new NotifyNode();
