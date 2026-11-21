// UNIT TESTS — Provider Registries (LLM, Embeddings, VectorStore)
// Feature: ai-web-agent-platform

import { describe, it, expect } from "vitest";

// Import registries directly — not the singletons, to test resolve() throwing
// We re-instantiate fresh instances for each registry test

describe("LLMRegistry", () => {
  it("resolve() throws a descriptive error for an unknown provider name", async () => {
    const { default: LLMRegistry } = await import(
      "@/services/ai/modules/providers/llm/contract/registry.llm"
    );
    expect(() => LLMRegistry.resolve("non-existent-llm")).toThrow(
      /non-existent-llm.*not registered/i,
    );
  });

  it("resolve() does not return undefined or null for a registered provider", async () => {
    // openrouter is auto-registered via side-effect import in setup
    await import("@/services/ai/modules/providers/llm/implementations/openrouter.llm");
    const { default: LLMRegistry } = await import(
      "@/services/ai/modules/providers/llm/contract/registry.llm"
    );
    expect(LLMRegistry.resolve("openrouter")).toBeDefined();
    expect(LLMRegistry.resolve("openrouter")).not.toBeNull();
  });
});

describe("EmbeddingsRegistry", () => {
  it("resolve() throws a descriptive error for an unknown provider name", async () => {
    const { default: EmbeddingsRegistry } = await import(
      "@/services/ai/modules/providers/embeddings/contract/registry.embeddings"
    );
    expect(() => EmbeddingsRegistry.resolve("non-existent-emb")).toThrow(
      /non-existent-emb.*not registered/i,
    );
  });

  it("resolve() does not return undefined after auto-registration", async () => {
    await import(
      "@/services/ai/modules/providers/embeddings/implementations/ollama.embeddings"
    );
    const { default: EmbeddingsRegistry } = await import(
      "@/services/ai/modules/providers/embeddings/contract/registry.embeddings"
    );
    expect(EmbeddingsRegistry.resolve("ollama")).toBeDefined();
  });
});

describe("VectorStoreRegistry", () => {
  it("resolve() throws a descriptive error for an unknown provider name", async () => {
    const { default: VectorStoreRegistry } = await import(
      "@/services/ai/modules/providers/vectorstore/contract/registry.vectorstore"
    );
    expect(() => VectorStoreRegistry.resolve("non-existent-vs")).toThrow(
      /non-existent-vs.*not registered/i,
    );
  });
});
