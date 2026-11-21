// BROWSER POOL SERVICE

/*----------------------------------
- IMPORTS
----------------------------------*/

// CONFIGS
import envConfig from "@/configs/env.config";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// ENGINE
import BaseBrowserEngine, { BaseBrowserContext } from "@/services/browser/modules/engines/contract/base.engine";
import { getBrowserEngine } from "@/services/browser/modules/engines/contract/factory.engine";

// SESSION
import SessionManager from "@/services/browser/modules/session/domain/service.session";

// FINGERPRINT
import FingerprintService from "@/services/browser/modules/fingerprint/domain/service.fingerprint";

// PROXY
import ProxyRotator from "@/services/browser/modules/proxy/domain/service.proxy";

// NETWORK
import NetworkInterceptor from "@/services/browser/modules/network/domain/service.network";

// BROWSER TYPES
import { BrowserSession } from "@/services/browser/shared/types/types.browser";

/*----------------------------------
- ERROR
----------------------------------*/

class PoolExhaustedError extends Error {
  constructor(maxSize: number) {
    super(`PoolExhaustedError: browser pool is full (max ${maxSize})`);
    this.name = "PoolExhaustedError";
  }
}

/*----------------------------------
- CONSTANTS
----------------------------------*/

const MAX_CONCURRENT_PER_DOMAIN = 3;

/*----------------------------------
- SERVICE
----------------------------------*/

// BrowserPoolService — manages browser instances with pool size limits
class BrowserPoolService {
  private engine: BaseBrowserEngine;
  private activeCount = 0;
  private maxPoolSize: number;

  constructor() {
    this.engine = getBrowserEngine();
    this.maxPoolSize = envConfig.browser.poolSize;
  }

  // Acquire a new browser session — throws if pool is full or domain concurrency exceeded
  async acquireSession(domain: string, userId: string): Promise<{ session: BrowserSession; context: BaseBrowserContext }> {
    if (this.activeCount >= this.maxPoolSize) {
      throw new PoolExhaustedError(this.maxPoolSize);
    }

    // Domain concurrency check
    if (SessionManager.getDomainCount(domain) >= MAX_CONCURRENT_PER_DOMAIN) {
      throw new PoolExhaustedError(MAX_CONCURRENT_PER_DOMAIN);
    }

    // Generate fingerprint and select proxy for this domain
    const fingerprint = FingerprintService.generate(domain);
    let proxy;
    try {
      proxy = ProxyRotator.selectForDomain(domain);
    } catch {
      Logger.warn(`BrowserPoolService: no proxy available for domain '${domain}' — continuing without proxy`);
      proxy = undefined;
    }

    // Launch browser and create context
    const context = await this.engine.launch({
      fingerprint,
      proxy,
      headless: true,
    });

    // Register session
    const session = SessionManager.register(context, userId, domain);
    this.activeCount++;

    return { session, context };
  }

  // Release a session — processes network log, closes context, cleans up
  async releaseSession(sessionId: string, userId: string): Promise<void> {
    try {
      const context = SessionManager.getContext(sessionId, userId);
      const session = SessionManager.get(sessionId, userId).session;

      // Process network log through NetworkInterceptor
      const networkLog = context.getNetworkLog();
      NetworkInterceptor.processNetworkLog(networkLog, session.domain);

      // Close the browser context
      await context.close();

      // Unregister from SessionManager
      SessionManager.unregister(sessionId, userId);

      this.activeCount--;
      if (this.activeCount < 0) this.activeCount = 0;
    } catch (error) {
      Logger.error(`BrowserPoolService: error releasing session '${sessionId}': ${error}`);
    }
  }

  // Close all pooled resources
  async closeAll(): Promise<void> {
    await this.engine.close();
    this.activeCount = 0;
  }

  get poolSize(): number {
    return this.maxPoolSize;
  }

  get activeSessions(): number {
    return this.activeCount;
  }
}

export default new BrowserPoolService();
export { PoolExhaustedError };
