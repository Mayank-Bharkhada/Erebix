// BASE GRAPH

/*----------------------------------
- IMPORTS
----------------------------------*/

// LANGGRAPH
import { CompiledStateGraph } from "@langchain/langgraph";

// STATE
import { StateAnnotation } from "@/services/ai/modules/agent/domain/state.agent";

/*----------------------------------
- TYPES
----------------------------------*/

export type AgentGraphState = typeof StateAnnotation.State;

/*----------------------------------
- CLASS
----------------------------------*/

// Abstract base — each concrete graph implements build() and gets invoke() for free
abstract class BaseGraph {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected compiled: CompiledStateGraph<any, any, any, any, any, any>;

  constructor() {
    this.compiled = this.build();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected abstract build(): CompiledStateGraph<any, any, any, any, any, any>;

  async invoke(state: AgentGraphState): Promise<AgentGraphState> {
    return this.compiled.invoke(state) as Promise<AgentGraphState>;
  }
}

export default BaseGraph;
