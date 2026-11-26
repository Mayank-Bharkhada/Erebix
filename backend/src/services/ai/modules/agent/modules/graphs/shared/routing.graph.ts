// SHARED GRAPH ROUTING (pure functions used by all graph implementations)

import { AgentGraphState } from "@/services/ai/modules/agent/modules/graphs/contract/types.graph";
import envConfig from "@/configs/env.config";

export const ROUTE_END = "__end__";

/** Decide the next node after the analyser node. */
export const routeAfterAnalysis = (
  state: Pick<AgentGraphState, "analysisResult" | "retryCount" | "replanCount">,
  maxRetries: number = envConfig.agent.maxRetries,
  maxReplans: number = envConfig.agent.maxReplans,
): string => {
  if (state.analysisResult === "retry") {
    return state.retryCount >= maxRetries ? "analyser" : "router";
  }
  if (state.analysisResult === "replan") {
    return state.replanCount >= maxReplans ? ROUTE_END : "planner";
  }
  // "done" (or no decision) returns to the router, which ends the graph when
  // no plan steps remain.
  return "router";
};

/** Decide the execution node for the current plan step (or end the graph). */
export const routeFromRouter = (
  state: Pick<AgentGraphState, "currentNode" | "error">,
): string => {
  if (state.currentNode === ROUTE_END || state.error) return ROUTE_END;
  return state.currentNode;
};
