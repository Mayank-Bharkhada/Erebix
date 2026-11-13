// LLM REGISTRY

/*----------------------------------
- IMPORTS
----------------------------------*/

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// BASE
import BaseLLMProvider from "./base.llm";

/*----------------------------------
- REGISTRY
----------------------------------*/

// Resolves a provider name to its concrete BaseLLMProvider implementation
class LLMRegistry {
  private providers: Map<string, BaseLLMProvider> = new Map();

  public register(name: string, provider: BaseLLMProvider): void {
    this.providers.set(name, provider);
    Logger.info(`LLM provider registered: ${name}`);
  }

  public resolve(name: string): BaseLLMProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(`LLM provider '${name}' is not registered. Did you forget to call register()?`);
    }
    return provider;
  }
}

export default new LLMRegistry();
