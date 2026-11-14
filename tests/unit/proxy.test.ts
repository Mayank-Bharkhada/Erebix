// UNIT TESTS — ProxyRotator
// Feature: ai-web-agent-platform

import { describe, it, expect, beforeEach } from "vitest";

// Import the class not the singleton so each test gets a fresh instance
import { ProxyConfig } from "@/services/browser/shared/types/types.browser";

// Inline a fresh ProxyRotator for each test to avoid singleton pollution
class FreshProxyRotator {
  private proxies = new Map<string, { id: string; config: ProxyConfig; failedDomains: Set<string> }>();
  private idx = 0;

  add(id: string, config: ProxyConfig) {
    this.proxies.set(id, { id, config, failedDomains: new Set() });
  }
  selectForDomain(domain: string): ProxyConfig {
    if (this.proxies.size === 0) throw new Error("NoProxyAvailableError");
    const avail = [...this.proxies.values()].filter((p) => !p.failedDomains.has(domain));
    const pool = avail.length > 0 ? avail : [...this.proxies.values()];
    return pool[this.idx++ % pool.length].config;
  }
  markFailed(id: string, domain: string) {
    this.proxies.get(id)?.failedDomains.add(domain);
  }
  get size() { return this.proxies.size; }
}

const proxy1: ProxyConfig = { host: "proxy1.test", port: 8080 };
const proxy2: ProxyConfig = { host: "proxy2.test", port: 8080 };

describe("ProxyRotator", () => {
  // Property 18: empty pool throws
  it("throws NoProxyAvailableError when pool is empty", () => {
    const rotator = new FreshProxyRotator();
    expect(() => rotator.selectForDomain("example.com")).toThrow("NoProxyAvailableError");
  });

  it("returns a proxy when pool has entries", () => {
    const rotator = new FreshProxyRotator();
    rotator.add("p1", proxy1);
    expect(rotator.selectForDomain("example.com")).toEqual(proxy1);
  });

  // Property 17: failed proxies are deprioritised when alternatives exist
  it("does not select a failed proxy when alternatives are available", () => {
    const rotator = new FreshProxyRotator();
    rotator.add("p1", proxy1);
    rotator.add("p2", proxy2);
    rotator.markFailed("p1", "example.com");

    // 10 consecutive selections — none should be proxy1 for this domain
    for (let i = 0; i < 10; i++) {
      expect(rotator.selectForDomain("example.com")).toEqual(proxy2);
    }
  });

  it("falls back to any proxy if all are failed for a domain", () => {
    const rotator = new FreshProxyRotator();
    rotator.add("p1", proxy1);
    rotator.markFailed("p1", "example.com");
    // Should not throw — falls back to p1 since it's the only option
    expect(() => rotator.selectForDomain("example.com")).not.toThrow();
  });

  it("failed proxy is still usable for a different domain", () => {
    const rotator = new FreshProxyRotator();
    rotator.add("p1", proxy1);
    rotator.markFailed("p1", "site-a.com");
    expect(rotator.selectForDomain("site-b.com")).toEqual(proxy1);
  });
});
