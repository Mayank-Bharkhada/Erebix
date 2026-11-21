// QDRANT VECTOR STORE PROVIDER

/*----------------------------------
- IMPORTS
----------------------------------*/

// QDRANT
import { QdrantClient } from "@qdrant/js-client-rest";

// CONFIGS
import envConfig from "@/configs/env.config";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

// BASE
import BaseVectorStoreProvider from "../contract/base.vectorstore";

// REGISTRY
import VectorStoreRegistry from "../contract/registry.vectorstore";

// TYPES
import { VectorSearchResult } from "../contract/types.vectorstore";

/*----------------------------------
- ERROR
----------------------------------*/

// Wraps all Qdrant client errors so raw errors never propagate to callers
class VectorStoreError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = "VectorStoreError";
  }
}

/*----------------------------------
- CLASS
----------------------------------*/

class QdrantVectorStore extends BaseVectorStoreProvider {
  private client: QdrantClient;

  constructor() {
    super();
    this.client = new QdrantClient({
      url: envConfig.providers.vectorStore.url,
      checkCompatibility: false,
      // https must be explicitly false when using HTTP with an API key
      // (the client defaults to https:true whenever apiKey is set)
      https: envConfig.providers.vectorStore.url.startsWith("https"),
      ...(envConfig.providers.vectorStore.apiKey
        ? { apiKey: envConfig.providers.vectorStore.apiKey }
        : {}),
    });
  }

  private get defaultCollection(): string {
    return envConfig.providers.vectorStore.collection;
  }

  async upsert(
    collection: string,
    id: string,
    vector: number[],
    payload: object,
  ): Promise<void> {
    try {
      await this.client.upsert(collection, {
        wait: true,
        points: [{ id, vector, payload: payload as Record<string, unknown> }],
      });
    } catch (error) {
      throw new VectorStoreError(
        `Qdrant upsert failed for collection '${collection}', id '${id}'`,
        error,
      );
    }
  }

  async search(
    collection: string,
    vector: number[],
    topK: number,
    filter?: object,
  ): Promise<VectorSearchResult[]> {
    try {
      const response = await this.client.query(collection, {
        query: vector,
        limit: topK,
        filter: filter as any,
        with_payload: true,
      });

      return response.points.map((point: any) => ({
        id: String(point.id),
        score: point.score,
        payload: (point.payload as object) ?? {},
      }));
    } catch (error) {
      throw new VectorStoreError(
        `Qdrant search failed for collection '${collection}'`,
        error,
      );
    }
  }

  async delete(collection: string, id: string): Promise<void> {
    try {
      await this.client.delete(collection, {
        wait: true,
        points: [id],
      });
    } catch (error) {
      throw new VectorStoreError(
        `Qdrant delete failed for collection '${collection}', id '${id}'`,
        error,
      );
    }
  }
}

/*----------------------------------
- REGISTRATION
----------------------------------*/

// Auto-register under 'qdrant' at module init
// Connection errors during init log a warning but do not crash non-AI services
try {
  VectorStoreRegistry.register("qdrant", new QdrantVectorStore());
} catch (error) {
  Logger.warn(
    `Failed to initialise QdrantVectorStore — vector store operations will not be available: ${
      error instanceof Error ? error.message : String(error)
    }`,
  );
}

export default QdrantVectorStore;
export { VectorStoreError };
