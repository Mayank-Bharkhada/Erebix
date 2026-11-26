// UNIT TESTS — AgentState + createInitialState
// Feature: ai-web-agent-platform

import { describe, it, expect } from "vitest";
import { createInitialState } from "@/services/ai/modules/agent/domain/state.agent";

describe("createInitialState", () => {
  // Property 30: fully initialised state — no undefined fields
  it("returns a fully initialised state with all required fields", () => {
    const state = createInitialState("task-1", "user-1", "find the price of BTC", "org-1");

    expect(state.taskId).toBe("task-1");
    expect(state.userId).toBe("user-1");
    expect(state.prompt).toBe("find the price of BTC");
    expect(state.orgId).toBe("org-1");
    expect(state).not.toHaveProperty("mode");

    // Arrays must be empty [], not undefined
    expect(state.executionPath).toEqual([]);
    expect(state.networkLog).toEqual([]);
    expect(state.scrapedData).toEqual([]);
    expect(state.searchResults).toEqual([]);

    // Nullables must be null, not undefined
    expect(state.plan).toBeNull();
    expect(state.browserSessionId).toBeNull();
    expect(state.analysisResult).toBeNull();
    expect(state.error).toBeNull();
    expect(state.result).toBeNull();

    // Counters must be 0
    expect(state.retryCount).toBe(0);
    expect(state.replanCount).toBe(0);
  });

  it("defaults orgId for legacy callers", () => {
    const state = createInitialState("task-2", "user-2", "monitor BTC");
    expect(state.orgId).toBe("");
    expect(state.taskId).toBe("task-2");
  });

  it("every field is defined (none are undefined)", () => {
    const state = createInitialState("t", "u", "p", "org-1");
    for (const [key, val] of Object.entries(state)) {
      expect(val, `field '${key}' should not be undefined`).not.toBeUndefined();
    }
  });
});
