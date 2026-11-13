// BASE LLM PROVIDER

/*----------------------------------
- IMPORTS
----------------------------------*/

// TYPES
import { ZodSchema } from "zod";
import { LLMOptions } from "./types.llm";

/*----------------------------------
- CLASS
----------------------------------*/

// Abstract base — all concrete LLM providers must implement generate() and generateStructured()
abstract class BaseLLMProvider {
  abstract generate(prompt: string, options?: LLMOptions): Promise<string>;
  abstract generateStructured<T>(prompt: string, schema: ZodSchema<T>, options?: LLMOptions): Promise<T>;
}

export default BaseLLMProvider;
