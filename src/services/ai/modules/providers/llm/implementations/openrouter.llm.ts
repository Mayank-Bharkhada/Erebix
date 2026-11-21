// OPENROUTER LLM PROVIDER

/*----------------------------------
- IMPORTS
----------------------------------*/

// ZOD
import { z, ZodSchema } from "zod";

// CONFIGS
import { axiosConfig } from "@/configs/axios.config";
import envConfig from "@/configs/env.config";

// BASE
import BaseLLMProvider from "../contract/base.llm";

// REGISTRY
import LLMRegistry from "../contract/registry.llm";

// TYPES
import { LLMOptions } from "../contract/types.llm";

/*----------------------------------
- CONFIG
----------------------------------*/

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

/*----------------------------------
- CLASS
----------------------------------*/

class OpenRouterLLM extends BaseLLMProvider {
  private client = axiosConfig({
    baseURL: OPENROUTER_BASE_URL,
    headers: {
      Authorization: `Bearer ${envConfig.providers.llm.apiKey ?? ""}`,
      "Content-Type": "application/json",
    } as any,
  });

  private get model(): string {
    return envConfig.providers.llm.model;
  }

  async generate(prompt: string, options?: LLMOptions): Promise<string> {
    const response = await this.client.post("/chat/completions", {
      model: options?.model ?? this.model,
      messages: [
        ...(options?.systemPrompt
          ? [{ role: "system", content: options.systemPrompt }]
          : []),
        { role: "user", content: prompt },
      ],
      temperature: options?.temperature,
      max_tokens: options?.maxTokens,
    });

    return response.data.choices[0].message.content as string;
  }

  async generateStructured<T>(
    prompt: string,
    schema: ZodSchema<T>,
    options?: LLMOptions,
  ): Promise<T> {
    // Build a schema hint to guide the LLM's JSON output
    let schemaHint = "";
    try {
      schemaHint = JSON.stringify(z.toJSONSchema(schema), null, 2);
    } catch {
      // z.toJSONSchema may not exist in all Zod versions — skip hint
    }

    const systemPrompt = [
      options?.systemPrompt,
      "Respond with valid JSON only. Do not include markdown code fences.",
      schemaHint ? `The JSON must match this schema:\n${schemaHint}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const raw = await this.generate(prompt, { ...options, systemPrompt });

    // Strip markdown code fences if the LLM included them despite instructions
    const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      throw new Error(`OpenRouterLLM: response is not valid JSON — ${raw}`);
    }

    const result = schema.safeParse(parsed);
    if (!result.success) {
      throw new Error(
        `OpenRouterLLM: response does not match expected schema — ${JSON.stringify(result.error.issues)}`,
      );
    }

    return result.data;
  }
}

/*----------------------------------
- REGISTRATION
----------------------------------*/

// Auto-register under 'openrouter' at module init
LLMRegistry.register("openrouter", new OpenRouterLLM());

export default OpenRouterLLM;
