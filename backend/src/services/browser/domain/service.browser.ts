// BROWSER SERVICE FACADE

/*----------------------------------
- IMPORTS
----------------------------------*/

// POOL
import BrowserPoolService, { PoolExhaustedError } from "@/services/browser/modules/pool/domain/service.pool";

// SESSION
import SessionManager, { SessionOwnershipError } from "@/services/browser/modules/session/domain/service.session";

// SCRAPER
import ScraperService from "@/services/browser/modules/scraper/domain/service.scraper";

// SEARCH
import SearchService from "@/services/browser/modules/search/domain/service.search";

// CAPTCHA
import CaptchaSolverRegistry from "@/services/browser/modules/captcha/contract/registry.captcha";

// BASE
import { BaseBrowserContext } from "@/services/browser/modules/engines/contract/base.engine";

// BROWSER TYPES
import { BrowserSession } from "@/services/browser/shared/types/types.browser";

// SHARED AI TYPES
import { SearchResult } from "@/services/ai/shared/types/types.ai";

/*----------------------------------
- SERVICE
----------------------------------*/

// BrowserService — facade exposing pool, scrape, search, and captcha
class BrowserService {
  // Acquire a browser session for a domain
  async acquireSession(
    domain: string,
    orgId: string,
    userId: string,
    options: { runId?: string; reuseSessionId?: string | null } = {},
  ): Promise<{ session: BrowserSession; context: BaseBrowserContext }> {
    return await BrowserPoolService.acquireSession(domain, orgId, userId, options);
  }

  // Release a browser session
  async releaseSession(sessionId: string, orgId: string, userId: string): Promise<void> {
    await BrowserPoolService.releaseSession(sessionId, orgId, userId);
  }

  // Scrape text from the current page
  async scrapeText(context: BaseBrowserContext): Promise<string> {
    return await ScraperService.extractText(context);
  }

  // Scrape links from the current page
  async scrapeLinks(context: BaseBrowserContext): Promise<{ href: string; text: string }[]> {
    return await ScraperService.extractLinks(context);
  }

  // Scrape structured data
  async scrapeStructured<T>(context: BaseBrowserContext, extractFn: () => T): Promise<T> {
    return await ScraperService.extractStructured(context, "", extractFn);
  }

  // Search the web (independent HTTP call, no browser needed)
  async search(query: string, maxResults?: number): Promise<SearchResult[]> {
    return await SearchService.query(query, maxResults);
  }

  // Resolve a CAPTCHA solver by name
  resolveCaptchaSolver(name: string) {
    return CaptchaSolverRegistry.resolve(name);
  }

  /** Release all browser contexts belonging to one durable Run. */
  async releaseRunSessions(runId: string, orgId: string, userId: string): Promise<void> {
    await BrowserPoolService.releaseRunSessions(runId, orgId, userId);
  }

  async sweepExpiredSessions(): Promise<number> {
    return BrowserPoolService.sweepExpired();
  }

  // Close all pooled browser instances
  async closeAll(): Promise<void> {
    await BrowserPoolService.closeAll();
  }
}

export default new BrowserService();
export { BrowserPoolService, SessionManager, CaptchaSolverRegistry };
