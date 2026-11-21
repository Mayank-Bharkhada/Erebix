// AGENT GRAPH FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// LANGGRAPH
import { StateGraph, START, END } from "@langchain/langgraph";

// STATE
import { StateAnnotation } from "@/services/ai/modules/agent/domain/state.agent";

// NODES
import plannerNode from "@/services/ai/modules/agent/modules/planner/domain/service.planner";
import analyserNode, { routeAfterAnalysis } from "@/services/ai/modules/agent/modules/analyser/domain/service.analyser";
import {
  browserExecutionNode,
  scraperExecutionNode,
  searchExecutionNode,
  authExecutionNode,
} from "@/services/ai/modules/agent/domain/service.agent";

/*----------------------------------
- GRAPH DEFINITION
----------------------------------*/

// Build the full StateGraph with all nodes and edges
function buildGraph() {
  const graph = new StateGraph(StateAnnotation)
    .addNode("planner", plannerNode)
    .addNode("browser", browserExecutionNode)
    .addNode("scraper", scraperExecutionNode)
    .addNode("search", searchExecutionNode)
    .addNode("auth", authExecutionNode)
    .addNode("analyser", analyserNode);

  // Start → planner
  graph.addEdge(START, "planner");

  // planner → first execution node based on plan step[0].node
  graph.addConditionalEdges("planner", (state) => {
    const firstStep = state.plan?.steps[0];
    if (!firstStep || state.error) return END;
    return firstStep.node;
  });

  // Each execution node → analyser
  graph.addEdge("browser", "analyser");
  graph.addEdge("scraper", "analyser");
  graph.addEdge("search", "analyser");
  graph.addEdge("auth", "analyser");

  // analyser → conditional routing (done/retry/replan)
  graph.addConditionalEdges("analyser", routeAfterAnalysis);

  // Compile and return the graph
  return graph.compile();
}

/*----------------------------------
- COMPILED GRAPH SINGLETON
----------------------------------*/

const compiledGraph = buildGraph();

export default compiledGraph;
