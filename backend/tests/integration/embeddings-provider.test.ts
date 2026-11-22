// INTEGRATION TESTS — Ollama Embeddings Provider
// Requires: Ollama running locally with nomic-embed-text pulled
// Feature: ai-web-agent-platform

import { describe, it, expect, beforeAll } from "vitest";

describe("OllamaEmbeddings — integration", { timeout: 30000 }, () => {
  let provider: Awaited<ReturnType<
    typeof import("@/services/ai/modules/providers/embeddings/contract/registry.embeddings")["default"]["resolve"]
  >>;

  beforeAll(async () => {
    await import(
      "@/services/ai/modules/providers/embeddings/implementations/ollama.embeddings"
    );
    const { default: EmbeddingsRegistry } = await import(
      "@/services/ai/modules/providers/embeddings/contract/registry.embeddings"
    );
    provider = EmbeddingsRegistry.resolve("ollama");
  });

  it("embed() returns a numeric array", async () => {
    const vector = await provider.embed("Hello world");
    expect(Array.isArray(vector)).toBe(true);
    expect(vector.length).toBeGreaterThan(0);
    expect(typeof vector[0]).toBe("number");
  });

  it("embed() returns consistent dimensionality for different inputs", async () => {
    const v1 = await provider.embed("first sentence");
    const v2 = await provider.embed("completely different text");
    expect(v1.length).toBe(v2.length);
  });

  it("embedBatch() returns one vector per input", async () => {
    const texts = ["one", "two", "three"];
    const vectors = await provider.embedBatch(texts);
    expect(vectors.length).toBe(texts.length);
    for (const v of vectors) {
      expect(Array.isArray(v)).toBe(true);
    }
  });

  it("semantically similar texts produce higher cosine similarity than unrelated texts", async () => {
    const cosineSim = (a: number[], b: number[]) => {
      const dot = a.reduce((s, v, i) => s + v * b[i], 0);
      const magA = Math.sqrt(a.reduce((s, v) => s + v * v, 0));
      const magB = Math.sqrt(b.reduce((s, v) => s + v * v, 0));
      return dot / (magA * magB);
    };

    const [cat1, cat2, unrelated] = await provider.embedBatch([
      "the cat sat on the mat",
      "a cat is sitting on a mat",
      "quantum physics equations",
    ]);

    const relatedSim = cosineSim(cat1, cat2);
    const unrelatedSim = cosineSim(cat1, unrelated);
    expect(relatedSim).toBeGreaterThan(unrelatedSim);
  });
});
