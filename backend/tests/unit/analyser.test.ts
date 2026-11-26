// UNIT TESTS — Graph routing (shared production routing functions)

import { describe, it, expect } from "vitest";
import {
  routeAfterAnalysis, routeFromRouter, ROUTE_END,
} from "@/services/ai/modules/agent/modules/graphs/shared/routing.graph";
import { createInitialState } from "@/services/ai/modules/agent/domain/state.agent";

const makeState = (overrides: Partial<ReturnType<typeof createInitialState>>) => ({
  ...createInitialState("t", "u", "p", "org-1"),
  ...overrides,
});

describe("routeAfterAnalysis", () => {
  it("routes 'done' and no decision back to the router", () => {
    expect(routeAfterAnalysis(makeState({ analysisResult: "done" }), 3, 2)).toBe("router");
    expect(routeAfterAnalysis(makeState({ analysisResult: null }), 3, 2)).toBe("router");
  });

  it("routes 'retry' below the limit back to the router", () => {
    expect(routeAfterAnalysis(makeState({ analysisResult: "retry", retryCount: 1 }), 3, 2)).toBe("router");
  });

  it("routes 'replan' below the limit to the planner", () => {
    expect(routeAfterAnalysis(makeState({ analysisResult: "replan", replanCount: 1 }), 3, 2)).toBe("planner");
  });

  it("escalates retry at the limit to the analyser and replan at the limit to END", () => {
    expect(routeAfterAnalysis(makeState({ analysisResult: "retry", retryCount: 3 }), 3, 2)).toBe("analyser");
    expect(routeAfterAnalysis(makeState({ analysisResult: "replan", replanCount: 2 }), 3, 2)).toBe(ROUTE_END);
  });

  it("always returns a known non-empty node name", () => {
    const known = new Set([ROUTE_END, "router", "planner", "analyser"]);
    for (const result of ["done", "retry", "replan", null] as const) {
      for (const count of [0, 1, 3]) {
        const route = routeAfterAnalysis(
          makeState({ analysisResult: result, retryCount: count, replanCount: count }), 3, 2,
        );
        expect(known.has(route)).toBe(true);
      }
    }
  });
});

describe("routeFromRouter", () => {
  it("routes to the current step, but ends on error or the sentinel", () => {
    expect(routeFromRouter(makeState({ currentNode: "browser" }))).toBe("browser");
    expect(routeFromRouter(makeState({ currentNode: "browser", error: "boom" }))).toBe(ROUTE_END);
    expect(routeFromRouter(makeState({ currentNode: ROUTE_END }))).toBe(ROUTE_END);
  });
});
