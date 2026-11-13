// BROWSER ENGINE TYPES

/*----------------------------------
- IMPORTS
----------------------------------*/

// SHARED AI TYPES
import { NetworkRequest } from "@/services/ai/shared/types/types.ai";

// BROWSER TYPES
import { EngineOptions } from "@/services/browser/shared/types/types.browser";

/*----------------------------------
- RE-EXPORTS
----------------------------------*/

export type { EngineOptions };

/*----------------------------------
- TYPES
----------------------------------*/

// Contract for a browser context — what execution nodes interact with
export type IBrowserContext = {
  navigate(url: string): Promise<void>;
  click(selector: string): Promise<void>;
  fill(selector: string, value: string): Promise<void>;
  evaluate<T>(fn: () => T): Promise<T>;
  screenshot(): Promise<Buffer>;
  getNetworkLog(): NetworkRequest[];
  close(): Promise<void>;
};

// Contract for a browser engine — launches and manages browser instances
export type IBrowserEngine = {
  launch(options: EngineOptions): Promise<IBrowserContext>;
  close(): Promise<void>;
};
