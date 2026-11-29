import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { LanguageModel } from "ai";
import type { ReasoningEffort } from "./reasoning.js";

export interface ModelOptions {
  /** Require providers to honour response_format and heal malformed JSON (non-streaming calls). */
  structured?: boolean;
  /**
   * Reasoning effort. Reasoning counts against `maxOutputTokens`, so a reasoning model left at
   * its default can spend the whole budget thinking and return no text. Effort, not a token cap:
   * adaptive-thinking models (Claude 4.6+, e.g. Haiku 5.5) ignore `reasoning.max_tokens`.
   */
  reasoningEffort?: ReasoningEffort;
}

/** Resolves an OpenRouter model ID to a language model. Tests inject a recording mock instead. */
export type ModelFactory = (modelId: string, opts?: ModelOptions) => LanguageModel;

export function createProvider(apiKey: string): ModelFactory {
  const provider = createOpenRouter({ apiKey });
  return (modelId, opts) => {
    const reasoning =
      opts?.reasoningEffort === undefined ? {} : { reasoning: { effort: opts.reasoningEffort } };
    return opts?.structured
      ? provider(modelId, {
          provider: { require_parameters: true },
          plugins: [{ id: "response-healing" }],
          ...reasoning,
        })
      : provider(modelId, reasoning);
  };
}
