// GRAPH REGISTRY

/*----------------------------------
- IMPORTS
----------------------------------*/

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// BASE
import BaseGraph from "./base.graph";

// TYPES
import { GraphName } from "./types.graph";

/*----------------------------------
- REGISTRY
----------------------------------*/

// Resolves a graph name to its concrete BaseGraph implementation
class GraphRegistry {
  private graphs: Map<GraphName, BaseGraph> = new Map();

  public register(name: GraphName, graph: BaseGraph): void {
    this.graphs.set(name, graph);
    Logger.info(`Graph registered: ${name}`);
  }

  public resolve(name: GraphName): BaseGraph {
    const graph = this.graphs.get(name);
    if (!graph) {
      throw new Error(`Graph '${name}' is not registered. Did you forget to call register()?`);
    }
    return graph;
  }
}

export default new GraphRegistry();
