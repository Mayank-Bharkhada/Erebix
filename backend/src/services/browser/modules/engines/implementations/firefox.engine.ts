// FIREFOX ENGINE — Camoufox (C++ fingerprint spoofing)

/*----------------------------------
- IMPORTS
----------------------------------*/

// CAMOUFOX
import { Camoufox } from "camoufox-js";

// PLAYWRIGHT
import { Browser, BrowserContext, Page } from "playwright";

// BASE
import BaseBrowserEngine, { BaseBrowserContext, BrowserEngineError } from "../contract/base.engine";

// BROWSER TYPES
import { EngineOptions, ProxyConfig } from "@/services/browser/shared/types/types.browser";

// SHARED AI TYPES
import { NetworkRequest } from "@/services/ai/shared/types/types.ai";

/*----------------------------------
- CONTEXT IMPLEMENTATION
----------------------------------*/

class FirefoxBrowserContext extends BaseBrowserContext {
  private page: Page;
  private networkLog: NetworkRequest[] = [];

  constructor(page: Page) {
    super();
    this.page = page;
    this.attachNetworkInterceptor();
  }

  private attachNetworkInterceptor() {
    this.page.on("request", (request) => {
      this.networkLog.push({
        url: request.url(),
        method: request.method(),
        status: 0,
        responseTimeMs: 0,
        payloadSizeBytes: 0,
        usedByNode: false,
        proxyUsed: "",
        blocked: false,
      });
    });

    this.page.on("response", (response) => {
      const entry = this.networkLog.find(
        (e) => e.url === response.url() && e.status === 0,
      );
      if (entry) {
        entry.status = response.status();
        entry.payloadSizeBytes = Number(
          response.headers()["content-length"] ?? 0,
        );
      }
    });
  }

  async navigate(url: string): Promise<void> {
    await this.page.goto(url, { waitUntil: "domcontentloaded" });
  }

  async click(selector: string): Promise<void> {
    await this.page.click(selector);
  }

  async fill(selector: string, value: string): Promise<void> {
    await this.page.fill(selector, value);
  }

  async evaluate<T, A = undefined>(fn: (arg: A) => T, arg?: A): Promise<T> {
    return await this.page.evaluate(fn as never, arg as never);
  }

  async screenshot(): Promise<Buffer> {
    return (await this.page.screenshot()) as Buffer;
  }

  getNetworkLog(): NetworkRequest[] {
    return this.networkLog;
  }

  async close(): Promise<void> {
    await this.page.close();
  }
}

/*----------------------------------
- ENGINE IMPLEMENTATION
----------------------------------*/

class FirefoxEngine extends BaseBrowserEngine {
  private browser: Browser | null = null;

  async launch(options: EngineOptions): Promise<BaseBrowserContext> {
    try {
      const launchOpts: Record<string, any> = {
        headless: options.headless,
        locale: options.fingerprint.locale,
        geoip: false,
      };

      if (options.proxy) {
        launchOpts.proxy = this.buildProxy(options.proxy);
      }

      // Camoufox applies fingerprint spoofing at C++ level
      this.browser = await Camoufox(launchOpts);
      if (!this.browser) {
        throw new BrowserEngineError("Camoufox returned null browser");
      }

      const context = await this.browser.newContext({
        viewport: options.fingerprint.viewport,
        locale: options.fingerprint.locale,
        timezoneId: options.fingerprint.timezone,
      });

      const page = await context.newPage();
      return new FirefoxBrowserContext(page);
    } catch (error) {
      throw new BrowserEngineError(
        `FirefoxEngine launch failed: ${error instanceof Error ? error.message : String(error)}`,
        error,
      );
    }
  }

  private buildProxy(proxy: ProxyConfig): Record<string, any> {
    return {
      server: `${proxy.protocol ?? "http"}://${proxy.host}:${proxy.port}`,
      username: proxy.username,
      password: proxy.password,
    };
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}

export default FirefoxEngine;
