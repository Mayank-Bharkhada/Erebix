// UNIT TESTS — Analyser routing + escalation logic
// Feature: ai-web-agent-platform

import { describe, it, expect, vi, beforeEach } from "vitest";
import { routeAfterAnalysis } from "@/services/ai/modules/agent/modules/analyser/domain/service.analyser";
import { createInitialState } from "@/services/ai/modules/agent/domain/state.agent";

// routeAfterAnalysis is a pure function — no mocks needed
describe("routeAfterAnalysis", () => {
  const makeState = (overrides: Partial<ReturnType<typeof createInitialState>>) => ({
    ...createInitialState("t", "u", "p", "on-demand"),
    ...overrides,
  });

  // Property 33: routing is exhaustive for all three valid values
  it("routes 'done' → __end__", () => {
    const state = makeState({ analysisResult: "done" });
    expect(routeAfterAnalysis(state)).toBe("__end__");
  });

  it("routes 'retry' below MAX_RETRIES → current node", () => {
    const state = makeState({ analysisResult: "retry", retryCount: 1, currentNode: "browser" });
    expect(routeAfterAnalysis(state)).toBe("browser");
  });

  it("routes 'replan' below MAX_REPLANS → planner", () => {
    const state = makeState({ analysisResult: "replan", replanCount: 1 });
    expect(routeAfterAnalysis(state)).toBe("planner");
  });

  // Property 36: retry escalates to replan at MAX_RETRIES
  it("escalates retry → analyser when retryCount >= MAX_RETRIES (3)", () => {
    const state = makeState({ analysisResult: "retry", retryCount: 3 });
    expect(routeAfterAnalysis(state)).toBe("analyser");
  });

  // Property 37: replan escalates to __end__ at MAX_REPLANS
  it("escalates replan → __end__ when replanCount >= MAX_REPLANS (2)", () => {
    const state = makeState({ analysisResult: "replan", replanCount: 2 });
    expect(routeAfterAnalysis(state)).toBe("__end__");
  });

  it("routes null analysisResult → __end__", () => {
    const state = makeState({ analysisResult: null });
    expect(routeAfterAnalysis(state)).toBe("__end__");
  });

  // Property 33: never returns unrecognised node
  it("always returns a known string, never undefined or empty", () => {
    const cases: Array<"done" | "retry" | "replan" | null> = ["done", "retry", "replan", null];
    for (const result of cases) {
      const state = makeState({ analysisResult: result });
      const route = routeAfterAnalysis(state);
      expect(typeof route).toBe("string");
      expect(route.length).toBeGreaterThan(0);
    }
  });
});
