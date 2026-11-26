// UNIT TESTS — Phase 3 dashboard & quota visibility

import { describe, it, expect, vi, beforeEach } from "vitest";
import { redisCloud } from "@/configs/redis.config";
import QuotaService from "@/services/quotas/domain/service.quotas";
import { dashboardHtml, dashboardJs, dashboardCss } from "@/services/dashboard/api/page.dashboard";

describe("QuotaService.usage", () => {
  beforeEach(() => {
    vi.spyOn(redisCloud, "zcard").mockResolvedValue(2);
    vi.spyOn(redisCloud, "get").mockResolvedValue("5");
  });

  it("returns active and daily counts from Redis", async () => {
    expect(await new QuotaService().usage("org-1", { maxConcurrentRuns: 7, dailyRunLimit: 20 })).toEqual({
      available: true,
      config: { maxConcurrentRuns: 7, dailyRunLimit: 20 },
      activeRuns: 2,
      dailyRuns: 5,
    });
  });

  it("reports unavailable without pretending usage is zero-capacity", async () => {
    vi.spyOn(redisCloud, "zcard").mockRejectedValue(new Error("down"));
    const result = await new QuotaService().usage("org-1");
    expect(result.available).toBe(false);
    expect(result.config.maxConcurrentRuns).toBeGreaterThan(0);
  });
});

describe("Dashboard assets", () => {
  it("uses the same API endpoints instead of direct DB access", () => {
    for (const path of [
      "/api/auth/signin", "/api/auth/me", "/api/auth/switch-org", "/api/organizations/usage",
      "/api/automations", "/api/automations/runs/all", "/api/organizations/members",
      "/api/schedules", "/api/notifications",
    ]) {
      expect(dashboardJs).toContain(path);
    }
    expect(dashboardJs).toContain('/runs", { method: "POST"');
  });

  it("loads external scripts/styles so Helmet's CSP is respected", () => {
    expect(dashboardHtml).toContain('<script src="/dashboard/app.js" defer>');
    expect(dashboardHtml).toContain('<link rel="stylesheet" href="/dashboard/app.css">');
    expect(dashboardJs).not.toContain("<script");
    expect(dashboardCss.length).toBeGreaterThan(10);
  });

  it("never embeds credentials or secret values", () => {
    for (const content of [dashboardHtml, dashboardJs, dashboardCss]) {
      expect(content.toLowerCase()).not.toMatch(/api[_-]?key|password\s*=\s*["'][^"']+["']/);
    }
  });

  it("uses tab navigation with six panels", () => {
    for (const name of ["overview", "automations", "runs", "schedules", "inbox", "members"]) {
      expect(dashboardHtml).toContain('data-tab="' + name + '"');
    }
    expect(dashboardHtml).toContain('role="tablist"');
    expect(dashboardHtml).toContain('id="inbox-badge"');
    expect((dashboardHtml.match(/class="tab-panel"/g) || []).length).toBe(6);
    expect(dashboardJs).toContain("setActiveTab");
    expect(dashboardJs).toContain("clearInterval");
    expect(dashboardJs).toContain('"hidden"');
  });

  it("renders evidence safely without raw detail dumps", () => {
    expect(dashboardJs).toContain("data:image/png;base64,");
    expect(dashboardJs).toContain('loading="lazy"');
    expect(dashboardJs).toContain("textContent");
    expect(dashboardJs).toContain("readableValue");
    expect(dashboardJs).not.toContain("JSON.stringify(detail");
    expect(dashboardJs).not.toContain("innerHTML");
  });

  it("reports unavailable quotas and uses membership ids for removal", () => {
    expect(dashboardJs).toContain("quotas.available");
    expect(dashboardJs).toContain('"/api/organizations/members/" + m.id');
    expect(dashboardJs).not.toContain("m._id");
  });
});
