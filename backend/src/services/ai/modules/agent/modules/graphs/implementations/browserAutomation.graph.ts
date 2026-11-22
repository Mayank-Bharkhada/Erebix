// BROWSER AUTOMATION GRAPH
// For tasks that require interacting with a website: navigate, click, fill, auth, scrape

/*----------------------------------
- IMPORTS
----------------------------------*/

// LANGGRAPH
import { StateGraph, START, END } from "@langchain/langgraph";

// BASE
import BaseGraph from "@/services/ai/modules/agent/modules/graphs/contract/base.graph";

// REGISTRY
import GraphRegistry from "@/services/ai/modules/agent/modules/graphs/contract/registry.graph";

// TYPES
import { AgentGraphState } from "@/services/ai/modules/agent/modules/graphs/contract/types.graph";

// STATE
import { StateAnnotation } from "@/services/ai/modules/agent/domain/state.agent";

// CONFIGS
import envConfig from "@/configs/env.config";

// NODES
import plannerNode  from "@/services/ai/modules/agent/modules/planner/domain/service.planner";
import analyserNode from "@/services/ai/modules/agent/modules/analyser/domain/service.analyser";
import routerNode   from "@/services/ai/modules/agent/modules/nodes/router.node";
import browserNode  from "@/services/ai/modules/agent/modules/nodes/browser.node";
import scraperNode  from "@/services/ai/modules/agent/modules/nodes/scraper.node";
import authNode     from "@/services/ai/modules/agent/modules/nodes/auth.node";
import searchNode   from "@/services/ai/modules/agent/modules/nodes/search.node";
import notifyNode   from "@/services/ai/modules/agent/modules/nodes/notify.node";

/*----------------------------------
- CLASS
----------------------------------*/

class BrowserAutomationGraph extends BaseGraph {
  // Reads analysisResult and routes to the next node, retries, replans, or ends
  private routeAfterAnalyser(state: AgentGraphState): string {
    if (state.analysisResult === "retry") {
      return state.retryCount >= envConfig.agent.maxRetries ? "analyser" : "router";
    }
    if (state.analysisResult === "replan") {
      return state.replanCount >= envConfig.agent.maxReplans ? END : "planner";
    }
    // "done" — go back to router; it will return "__end__" if no more steps
    return "router";
  }

  // Routes from router node to the correct execution node (or END)
  private routeFromRouter(state: AgentGraphState): string {
    if (state.currentNode === "__end__" || state.error) return END;
    return state.currentNode;
  }

  protected build() {
    const graph = new StateGraph(StateAnnotation)
      .addNode("planner",  plannerNode.handler)
      .addNode("router",   routerNode.handler)
      .addNode("browser",  browserNode.handler)
      .addNode("scraper",  scraperNode.handler)
      .addNode("auth",     authNode.handler)
      .addNode("search",   searchNode.handler)
      .addNode("notify",   notifyNode.handler)
      .addNode("analyser", analyserNode.handler);

    // START → planner → router
    graph.addEdge(START, "planner");
    graph.addEdge("planner", "router");

    // router → execution node or END
    graph.addConditionalEdges("router", (s) => this.routeFromRouter(s));

    // Every execution node → analyser
    graph.addEdge("browser", "analyser");
    graph.addEdge("scraper", "analyser");
    graph.addEdge("auth",    "analyser");
    graph.addEdge("search",  "analyser");
    graph.addEdge("notify",  "analyser");

    // analyser → router (next step / retry) | planner (replan) | END
    graph.addConditionalEdges("analyser", (s) => this.routeAfterAnalyser(s));

    return graph.compile();
  }
}

const browserAutomationGraph = new BrowserAutomationGraph();
GraphRegistry.register("browserAutomation", browserAutomationGraph);

export default browserAutomationGraph;
