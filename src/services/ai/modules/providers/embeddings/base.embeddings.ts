// BASE EMBEDDINGS PROVIDER

/*----------------------------------
- IMPORTS
----------------------------------*/

// TYPES
import { EmbeddingsOptions } from "./types.embeddings";

/*----------------------------------
- CLASS
----------------------------------*/

// Abstract base — all concrete embeddings providers must implement embed() and embedBatch()
abstract class BaseEmbeddingsProvider {
  abstract embed(text: string, options?: EmbeddingsOptions): Promise<number[]>;
  abstract embedBatch(texts: string[], options?: EmbeddingsOptions): Promise<number[][]>;
}

export default BaseEmbeddingsProvider;
