// INTEGRATION TESTS — QdrantVectorStore
// Requires: Qdrant running locally on port 6333
// docker run -p 6333:6333 qdrant/qdrant
// Feature: ai-web-agent-platform

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { QdrantClient } from "@qdrant/js-client-rest";
import { VectorStoreError } from "@/services/ai/modules/providers/vectorstore/implementations/qdrant.vectorstore";

const TEST_COLLECTION = "test_collection_vitest";
const VECTOR_SIZE = 4;

describe("QdrantVectorStore — integration", { timeout: 30000 }, () => {
  let store: Awaited<ReturnType<
    typeof import("@/services/ai/modules/providers/vectorstore/registry.vectorstore")["default"]["resolve"]
  >>;
  const client = new QdrantClient({ url: "http://localhost:6333" });

  beforeAll(async () => {
    // Create a test collection
    try {
      await client.createCollection(TEST_COLLECTION, {
        vectors: { size: VECTOR_SIZE, distance: "Cosine" },
      });
    } catch {
      // May already exist from a previous run — that's OK
    }

    await import(
      "@/services/ai/modules/providers/vectorstore/implementations/qdrant.vectorstore"
    );
    const { default: VectorStoreRegistry } = await import(
      "@/services/ai/modules/providers/vectorstore/registry.vectorstore"
    );
    store = VectorStoreRegistry.resolve("qdrant");
  });

  afterAll(async () => {
    try { await client.deleteCollection(TEST_COLLECTION); } catch {}
  });

  it("upsert() inserts a point without throwing", async () => {
    await expect(
      store.upsert(TEST_COLLECTION, "test-id-1", [0.1, 0.2, 0.3, 0.4], { tag: "unit-test" }),
    ).resolves.not.toThrow();
  });

  it("search() returns results after upserting", async () => {
    await store.upsert(TEST_COLLECTION, "test-id-2", [0.9, 0.8, 0.7, 0.6], { tag: "search-test" });
    const results = await store.search(TEST_COLLECTION, [0.9, 0.8, 0.7, 0.6], 1);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]).toHaveProperty("id");
    expect(results[0]).toHaveProperty("score");
    expect(results[0]).toHaveProperty("payload");
  });

  it("delete() removes the point without throwing", async () => {
    await store.upsert(TEST_COLLECTION, "test-id-delete", [0.5, 0.5, 0.5, 0.5], {});
    await expect(store.delete(TEST_COLLECTION, "test-id-delete")).resolves.not.toThrow();
  });

  // Property 5: all Qdrant errors are wrapped as VectorStoreError
  it("wraps Qdrant errors as VectorStoreError — not raw client errors", async () => {
    await expect(
      store.search("non_existent_collection_xyz", [1, 2, 3, 4], 1),
    ).rejects.toMatchObject({ name: "VectorStoreError" });
  });
});
