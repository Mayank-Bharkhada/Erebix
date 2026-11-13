// PROXY ROTATOR SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// BROWSER TYPES
import { ProxyConfig } from "@/services/browser/shared/types/types.browser";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

/*----------------------------------
- ERROR
----------------------------------*/

class NoProxyAvailableError extends Error {
  constructor() {
    super("NoProxyAvailableError: proxy pool is empty — no proxies available");
    this.name = "NoProxyAvailableError";
  }
}

/*----------------------------------
- TYPES
----------------------------------*/

type ProxyEntry = {
  id: string;
  config: ProxyConfig;
  failedDomains: Set<string>;
  failedCount: number;
};

/*----------------------------------
- SERVICE
----------------------------------*/

// ProxyRotator with failure tracking and domain-aware selection
class ProxyRotator {
  private proxies: Map<string, ProxyEntry> = new Map();
  private roundRobinIndex = 0;

  // Add a proxy to the pool
  add(id: string, config: ProxyConfig): void {
    this.proxies.set(id, {
      id,
      config,
      failedDomains: new Set(),
      failedCount: 0,
    });
  }

  // Select a proxy for the given domain — skips failed proxies when alternatives exist
  selectForDomain(domain: string): ProxyConfig {
    if (this.proxies.size === 0) {
      throw new NoProxyAvailableError();
    }

    const available = Array.from(this.proxies.values()).filter(
      (p) => !p.failedDomains.has(domain),
    );

    // If all proxies are failed for this domain, fall back to any proxy
    const pool = available.length > 0 ? available : Array.from(this.proxies.values());

    // Round-robin selection
    const selected = pool[this.roundRobinIndex % pool.length];
    this.roundRobinIndex++;

    return selected.config;
  }

  // Mark a proxy as failed for a specific domain
  markFailed(proxyId: string, domain: string): void {
    const entry = this.proxies.get(proxyId);
    if (!entry) {
      Logger.warn(`ProxyRotator: proxy '${proxyId}' not found — cannot mark failed`);
      return;
    }
    entry.failedDomains.add(domain);
    entry.failedCount++;
  }

  // Get the pool size
  get size(): number {
    return this.proxies.size;
  }
}

export default new ProxyRotator();
export { NoProxyAvailableError };
