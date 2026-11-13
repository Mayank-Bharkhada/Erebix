// VECTOR STORE REGISTRY

/*----------------------------------
- IMPORTS
----------------------------------*/

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// BASE
import BaseVectorStoreProvider from "./base.vectorstore";

/*----------------------------------
- REGISTRY
----------------------------------*/

// Resolves a provider name to its concrete BaseVectorStoreProvider implementation
class VectorStoreRegistry {
  private providers: Map<string, BaseVectorStoreProvider> = new Map();

  public register(name: string, provider: BaseVectorStoreProvider): void {
    this.providers.set(name, provider);
    Logger.info(`Vector store provider registered: ${name}`);
  }

  public resolve(name: string): BaseVectorStoreProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(
        `Vector store provider '${name}' is not registered. Did you forget to call register()?`,
      );
    }
    return provider;
  }
}

export default new VectorStoreRegistry();
