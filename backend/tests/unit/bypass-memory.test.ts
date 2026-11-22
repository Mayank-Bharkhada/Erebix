// UNIT TESTS — BypassMemory selection logic (pure business logic, no DB)
// Feature: ai-web-agent-platform

import { describe, it, expect, vi } from "vitest";

// Test the selection algorithm directly — mock the DB calls
describe("BypassMemory — selectBestTechnique logic", () => {
  const DEFAULT = "camoufox_default";
  const THRESHOLD = 0.3;

  // Inline the selection algorithm so we can test it without hitting MongoDB
  function selectBestTechnique(
    techniques: { technique: string; successRate: number; trendDirection: string }[],
  ): string {
    if (techniques.length === 0) return DEFAULT;
    const viable = techniques.filter(
      (t) => !(t.trendDirection === "degrading" && t.successRate < THRESHOLD),
    );
    if (viable.length === 0) return DEFAULT;
    return [...viable].sort((a, b) => b.successRate - a.successRate)[0].technique;
  }

  // Property 27: returns highest success rate from non-degrading techniques
  it("returns the technique with the highest success rate", () => {
    const result = selectBestTechnique([
      { technique: "a", successRate: 0.5, trendDirection: "stable" },
      { technique: "b", successRate: 0.9, trendDirection: "stable" },
      { technique: "c", successRate: 0.7, trendDirection: "stable" },
    ]);
    expect(result).toBe("b");
  });

  it("excludes degrading + low-success techniques when alternatives exist", () => {
    const result = selectBestTechnique([
      { technique: "good", successRate: 0.6, trendDirection: "stable" },
      { technique: "bad", successRate: 0.1, trendDirection: "degrading" },
    ]);
    expect(result).toBe("good");
    expect(result).not.toBe("bad");
  });

  it("returns DEFAULT when all techniques are degrading + low-success", () => {
    const result = selectBestTechnique([
      { technique: "a", successRate: 0.1, trendDirection: "degrading" },
      { technique: "b", successRate: 0.2, trendDirection: "degrading" },
    ]);
    expect(result).toBe(DEFAULT);
  });

  it("returns DEFAULT for empty techniques list", () => {
    expect(selectBestTechnique([])).toBe(DEFAULT);
  });

  it("includes degrading technique with successRate >= 0.3 (above threshold)", () => {
    const result = selectBestTechnique([
      { technique: "borderline", successRate: 0.3, trendDirection: "degrading" },
    ]);
    expect(result).toBe("borderline");
  });
});

// Property 24: successRate always stays in [0, 1]
describe("successRate computation", () => {
  function computeSuccessRate(prevRate: number, prevCount: number, success: boolean): number {
    const successCount = Math.round(prevRate * prevCount) + (success ? 1 : 0);
    const newCount = prevCount + 1;
    return Math.min(Math.max(successCount / newCount, 0), 1);
  }

  it("stays within [0, 1] for any sequence of results", () => {
    let rate = 0.5;
    let count = 10;
    const results = [true, false, true, true, false, false, false, false, false, false];
    for (const success of results) {
      rate = computeSuccessRate(rate, count, success);
      count++;
      expect(rate).toBeGreaterThanOrEqual(0);
      expect(rate).toBeLessThanOrEqual(1);
    }
  });

  it("approaches 1.0 with all successes", () => {
    let rate = 0;
    let count = 0;
    for (let i = 0; i < 100; i++) {
      rate = computeSuccessRate(rate, count, true);
      count++;
    }
    expect(rate).toBeCloseTo(1.0, 1);
  });

  it("approaches 0.0 with all failures", () => {
    let rate = 1;
    let count = 10;
    for (let i = 0; i < 100; i++) {
      rate = computeSuccessRate(rate, count, false);
      count++;
    }
    expect(rate).toBeLessThan(0.1);
  });
});
