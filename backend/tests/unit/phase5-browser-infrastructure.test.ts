// UNIT TESTS — Phase 5 browser infrastructure

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import SessionManager from "@/services/browser/modules/session/domain/service.session";
import { PacingService } from "@/services/browser/modules/pacing/domain/service.pacing";
import { collectEvidence } from "@/services/automation/domain/service.runner";

const context = () => ({
  navigate: vi.fn(), click: vi.fn(), fill: vi.fn(), evaluate: vi.fn(),
  screenshot: vi.fn(), getNetworkLog: vi.fn().mockReturnValue([]),
  close: vi.fn().mockResolvedValue(undefined),
});

describe("session isolation and TTL", () => {
  beforeEach(async () => {
    await SessionManager.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("rejects cross-org and cross-user access to a session", () => {
    const ctx = context();
    const session = SessionManager.register(ctx as never, "org-1", "user-1", "example.com", { runId: "run-1" });
    expect(() => SessionManager.getContext(session.id, "org-2", "user-1")).toThrow(/ownership/i);
    expect(() => SessionManager.getContext(session.id, "org-1", "user-2")).toThrow(/ownership/i);
    expect(SessionManager.listByRun("run-1", "org-1", "user-1")).toHaveLength(1);
    expect(SessionManager.listByRun("run-2", "org-1", "user-1")).toHaveLength(0);
  });

  it("expires sessions and closes their contexts", async () => {
    const ctx = context();
    const session = SessionManager.register(ctx as never, "org-1", "user-1", "example.com", { ttlMs: 1000 });
    vi.advanceTimersByTime(1500);
    const removed = await SessionManager.sweepExpired();
    expect(removed).toBe(1);
    expect(ctx.close).toHaveBeenCalled();
    expect(SessionManager.count).toBe(0);
    expect(() => SessionManager.get(session.id, "org-1", "user-1")).toThrow();
  });

  it("refreshes TTL on use", async () => {
    const ctx = context();
    const session = SessionManager.register(ctx as never, "org-1", "user-1", "example.com", { ttlMs: 1000 });
    vi.advanceTimersByTime(800);
    SessionManager.get(session.id, "org-1", "user-1");
    vi.advanceTimersByTime(800);
    expect(await SessionManager.sweepExpired()).toBe(0);
  });
});

describe("pacing", () => {
  it("bounds exponential backoff and adds jitter", () => {
    const service = new PacingService();
    for (const attempt of [0, 1, 5, 20]) {
      const delay = service.backoffMs(attempt, 200, 1000);
      expect(delay).toBeGreaterThanOrEqual(0);
      expect(delay).toBeLessThanOrEqual(1000);
    }
  });
});

describe("evidence capture", () => {
  it("stores screenshots as evidence alongside extracted data", () => {
    const evidence = collectEvidence({
      screenshots: ["YmFzZTY0"],
      scrapedData: [{ title: "x" }],
      searchResults: [],
      networkLog: [],
    });
    expect(evidence[0]).toEqual({ kind: "screenshot", data: { encoding: "base64", bytes: "YmFzZTY0" } });
    expect(evidence[1].kind).toBe("extracted_data");
  });
});
