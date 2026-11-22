// BASE NODE

/*----------------------------------
- IMPORTS
----------------------------------*/

// STATE
import { StateAnnotation } from "@/services/ai/modules/agent/domain/state.agent";

/*----------------------------------
- TYPES
----------------------------------*/

export type NodeState = typeof StateAnnotation.State;
export type NodeResult = Partial<NodeState>;

/*----------------------------------
- CLASS
----------------------------------*/

// Abstract base — all concrete nodes must implement execute()
// handler() is a bound wrapper LangGraph calls directly
abstract class BaseNode {
  abstract execute(state: NodeState): Promise<NodeResult>;

  handler = (state: NodeState): Promise<NodeResult> => {
    return this.execute(state);
  };
}

export default BaseNode;
