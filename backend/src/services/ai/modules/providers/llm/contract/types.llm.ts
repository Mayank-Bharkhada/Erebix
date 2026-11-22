// LLM PROVIDER TYPES

/*----------------------------------
- IMPORTS
----------------------------------*/

// ZOD
import { ZodSchema } from "zod";

/*----------------------------------
- TYPES
----------------------------------*/

export type LLMOptions = {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
};

export type ILLMProvider = {
  generate(prompt: string, options?: LLMOptions): Promise<string>;
  generateStructured<T>(prompt: string, schema: ZodSchema<T>, options?: LLMOptions): Promise<T>;
};
