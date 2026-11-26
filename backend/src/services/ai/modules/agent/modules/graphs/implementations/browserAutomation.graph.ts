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

// ROUTING
import { routeAfterAnalysis, routeFromRouter } from "@/services/ai/modules/agent/modules/graphs/shared/routing.graph";

// STATE
import { StateAnnotation } from "@/services/ai/modules/agent/domain/state.agent";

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
    graph.addConditionalEdges("router", (s) => routeFromRouter(s));

    // Every execution node → analyser
    graph.addEdge("browser", "analyser");
    graph.addEdge("scraper", "analyser");
    graph.addEdge("auth",    "analyser");
    graph.addEdge("search",  "analyser");
    graph.addEdge("notify",  "analyser");

    // analyser → router (next step / retry) | planner (replan) | END
    graph.addConditionalEdges("analyser", (s) => routeAfterAnalysis(s));

    return graph.compile();
  }
}

const browserAutomationGraph = new BrowserAutomationGraph();
GraphRegistry.register("browserAutomation", browserAutomationGraph);

export default browserAutomationGraph;
