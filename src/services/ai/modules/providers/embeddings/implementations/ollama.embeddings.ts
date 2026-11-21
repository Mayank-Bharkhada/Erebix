// OLLAMA EMBEDDINGS PROVIDER

/*----------------------------------
- IMPORTS
----------------------------------*/

// CONFIGS
import { axiosConfig } from "@/configs/axios.config";
import envConfig from "@/configs/env.config";

// BASE
import BaseEmbeddingsProvider from "../contract/base.embeddings";

// REGISTRY
import EmbeddingsRegistry from "../contract/registry.embeddings";

// TYPES
import { EmbeddingsOptions } from "../contract/types.embeddings";

/*----------------------------------
- CLASS
----------------------------------*/

class OllamaEmbeddings extends BaseEmbeddingsProvider {
  private client = axiosConfig({
    baseURL: envConfig.providers.embeddings.url,
    headers: envConfig.providers.embeddings.apiKey
      ? { Authorization: `Bearer ${envConfig.providers.embeddings.apiKey}` } as any
      : undefined,
  });

  private get model(): string {
    return envConfig.providers.embeddings.model;
  }

  async embed(text: string, options?: EmbeddingsOptions): Promise<number[]> {
    const response = await this.client.post("/api/embeddings", {
      model: options?.model ?? this.model,
      prompt: text,
    });
    return response.data.embedding as number[];
  }

  async embedBatch(texts: string[], options?: EmbeddingsOptions): Promise<number[][]> {
    const results = await Promise.all(texts.map((text) => this.embed(text, options)));
    return results;
  }
}

/*----------------------------------
- REGISTRATION
----------------------------------*/

// Auto-register under 'ollama' at module init
EmbeddingsRegistry.register("ollama", new OllamaEmbeddings());

export default OllamaEmbeddings;
