// INTEGRATION TESTS — OpenRouter LLM Provider
// Requires: DEFAULT_LLM_API_KEY set in .env
// Feature: ai-web-agent-platform

import { describe, it, expect, beforeAll } from "vitest";
import { z } from "zod";

describe("OpenRouterLLM — integration", { timeout: 30000 }, () => {
  let provider: Awaited<ReturnType<
    typeof import("@/services/ai/modules/providers/llm/contract/registry.llm")["default"]["resolve"]
  >>;

  beforeAll(async () => {
    await import("@/services/ai/modules/providers/llm/implementations/openrouter.llm");
    const { default: LLMRegistry } = await import(
      "@/services/ai/modules/providers/llm/contract/registry.llm"
    );
    provider = LLMRegistry.resolve("openrouter");
  });

  it("generate() returns a non-empty string response", async () => {
    const response = await provider.generate("Reply with exactly one word: hello");
    expect(typeof response).toBe("string");
    expect(response.trim().length).toBeGreaterThan(0);
  });

  // Property 4: generateStructured() throws when response does not match schema
  it("generateStructured() throws when LLM response does not match schema", async () => {
    const strictSchema = z.object({
      field_that_wont_exist: z.number(),
      another_required_field: z.string(),
    });
    await expect(
      provider.generateStructured(
        "Reply with exactly the word: hello",
        strictSchema,
      ),
    ).rejects.toThrow();
  });

  it("generateStructured() returns a validated object for a matching schema", async () => {
    const schema = z.object({ greeting: z.string() });
    const result = await provider.generateStructured(
      'Reply with a JSON object containing a "greeting" key with value "hello"',
      schema,
    );
    expect(result).toHaveProperty("greeting");
    expect(typeof result.greeting).toBe("string");
  });
});
