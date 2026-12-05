import type { CareerItem } from "../career/item.js";
import { assemble } from "./assemble.js";
import type { Assessment } from "./assessment.js";
import type { ResumeDocument } from "./document.js";
import { finish, markEarlyCareer } from "./finish.js";
import type { TailorOutput } from "./output.js";

/** What an agent sends for the document: item ids are library UUIDs, not per-call tags. */
export type AgentTailored = Pick<TailorOutput, "headline" | "summary" | "items" | "skill_groups">;

/** The agent's Assessment, in the tailor's output field names. */
export type AgentAssessment = Pick<
  TailorOutput,
  "score" | "score_rationale" | "missing_skills" | "omissions"
>;

export type AgentDocumentResult =
  | { ok: true; doc: ResumeDocument; assessment: Assessment | null }
  | { ok: false; reason: string };

const REJECTIONS = {
  unknown_id: "an item names an id that is not a Career Item",
  duplicate_id: "an item id appears twice",
  schema: "the document breaks the Resume Document limits",
  assessment:
    "the assessment is out of bounds (integer score 0-100, rationale, missing skills and omissions within their limits)",
} as const;

/**
 * An agent's tailored document under the tailor's rules: typed fields come from the library, ids
 * are library UUIDs (identity map), Early Career roles are marked, and the Assessment is checked
 * only when given.
 */
export function agentDocument(
  library: CareerItem[],
  tailored: AgentTailored,
  opts: { earlyCareer: Set<string>; assessment?: AgentAssessment },
): AgentDocumentResult {
  const ids = new Map(library.map((i) => [i.id, i.id]));
  const out: TailorOutput = {
    ...tailored,
    score: 0,
    score_rationale: "",
    missing_skills: [],
    omissions: [],
    job_description_short: "",
    ...opts.assessment,
  };
  if (opts.assessment) {
    const result = finish(library, ids, out, { earlyCareer: opts.earlyCareer });
    return result.ok
      ? { ok: true, doc: result.doc, assessment: result.assessment }
      : { ok: false, reason: REJECTIONS[result.reason] };
  }
  const assembled = assemble(library, ids, out);
  if (!assembled.ok) return { ok: false, reason: REJECTIONS[assembled.reason] };
  return { ok: true, doc: markEarlyCareer(assembled.doc, opts.earlyCareer), assessment: null };
}
