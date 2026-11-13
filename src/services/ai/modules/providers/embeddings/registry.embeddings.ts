// EMBEDDINGS REGISTRY

/*----------------------------------
- IMPORTS
----------------------------------*/

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// BASE
import BaseEmbeddingsProvider from "./base.embeddings";

/*----------------------------------
- REGISTRY
----------------------------------*/

// Resolves a provider name to its concrete BaseEmbeddingsProvider implementation
class EmbeddingsRegistry {
  private providers: Map<string, BaseEmbeddingsProvider> = new Map();

  public register(name: string, provider: BaseEmbeddingsProvider): void {
    this.providers.set(name, provider);
    Logger.info(`Embeddings provider registered: ${name}`);
  }

  public resolve(name: string): BaseEmbeddingsProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(`Embeddings provider '${name}' is not registered. Did you forget to call register()?`);
    }
    return provider;
  }
}

export default new EmbeddingsRegistry();
