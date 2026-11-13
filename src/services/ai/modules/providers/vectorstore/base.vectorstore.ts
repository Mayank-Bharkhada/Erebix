// BASE VECTOR STORE PROVIDER

/*----------------------------------
- IMPORTS
----------------------------------*/

// TYPES
import { VectorSearchResult } from "./types.vectorstore";

/*----------------------------------
- CLASS
----------------------------------*/

// Abstract base — all concrete vector store providers must implement upsert/search/delete
abstract class BaseVectorStoreProvider {
  abstract upsert(collection: string, id: string, vector: number[], payload: object): Promise<void>;
  abstract search(
    collection: string,
    vector: number[],
    topK: number,
    filter?: object,
  ): Promise<VectorSearchResult[]>;
  abstract delete(collection: string, id: string): Promise<void>;
}

export default BaseVectorStoreProvider;
