// BASE BROWSER ENGINE

/*----------------------------------
- IMPORTS
----------------------------------*/

// SHARED AI TYPES
import { NetworkRequest } from "@/services/ai/shared/types/types.ai";

// BROWSER TYPES
import { EngineOptions } from "@/services/browser/shared/types/types.browser";

class BrowserEngineError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = "BrowserEngineError";
  }
}

/*----------------------------------
- ABSTRACT CLASSES
----------------------------------*/

// Abstract base — all concrete browser engines must implement launch() and close()
abstract class BaseBrowserEngine {
  abstract launch(options: EngineOptions): Promise<BaseBrowserContext>;
  abstract close(): Promise<void>;
}

// Abstract base — all concrete browser contexts must implement these methods
abstract class BaseBrowserContext {
  abstract navigate(url: string): Promise<void>;
  abstract click(selector: string): Promise<void>;
  abstract fill(selector: string, value: string): Promise<void>;
  abstract evaluate<T, A = undefined>(fn: (arg: A) => T, arg?: A): Promise<T>;
  abstract screenshot(): Promise<Buffer>;
  abstract getNetworkLog(): NetworkRequest[];
  abstract close(): Promise<void>;
}

export default BaseBrowserEngine;
export { BaseBrowserContext, BrowserEngineError };
