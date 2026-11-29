/**
 * Reasoning effort levels OpenRouter accepts (`reasoning.effort`). Effort is the most portable
 * reasoning control: adaptive-thinking models (Claude 4.6+, e.g. Haiku 5.5) ignore a token cap.
 * `none` turns reasoning off where the model allows it.
 */
export const REASONING_EFFORTS = ["xhigh", "high", "medium", "low", "minimal", "none"] as const;
export type ReasoningEffort = (typeof REASONING_EFFORTS)[number];

export function isReasoningEffort(value: string): value is ReasoningEffort {
  return (REASONING_EFFORTS as readonly string[]).includes(value);
}
