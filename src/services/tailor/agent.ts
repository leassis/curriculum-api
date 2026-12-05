import { findPii, type PiiField } from "../../llm/pii-guard.js";
import type { CareerItem } from "../career/item.js";
import { ValidationError } from "../errors.js";
import { checkAnalysis, type JobAnalysisOutput, type StoredAnalysis } from "./analysis.js";
import { checkAnswers } from "./answers.js";
import { assemble } from "./assemble.js";
import {
  type Assessment,
  checkAssessment,
  courseNotes,
  filterMissingSkills,
} from "./assessment.js";
import { cleanLine, type ResumeDocument } from "./document.js";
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

/**
 * An Assessment sent without a document, under the same bounds as `agentDocument`. The omissions
 * are the agent's, then the library courses the stored `doc` leaves out (none when there is no doc).
 */
export function agentAssessment(
  library: CareerItem[],
  doc: ResumeDocument | null,
  given: AgentAssessment,
): { ok: true; assessment: Assessment } | { ok: false; reason: string } {
  const out: TailorOutput = {
    headline: "",
    summary: "",
    items: [],
    skill_groups: [],
    job_description_short: "",
    ...given,
  };
  if (!checkAssessment(out)) return { ok: false, reason: REJECTIONS.assessment };
  return {
    ok: true,
    assessment: {
      score: given.score,
      rationale: cleanLine(given.score_rationale),
      missingSkills: filterMissingSkills(given.missing_skills, library),
      omissions: [
        ...given.omissions.map((o) => ({ what: cleanLine(o.what), reason: cleanLine(o.reason) })),
        ...(doc ? courseNotes(library, doc) : []),
      ],
    },
  };
}

export interface AgentAnalysisInput {
  /** A new Job Analysis; its `evidence_ids` are library UUIDs. */
  analysis?: JobAnalysisOutput;
  /** Confirmed Facts by question id. */
  answers?: Record<string, string>;
  /** The resume's stored analysis, when it has one. */
  stored?: StoredAnalysis | null;
}

export type AgentAnalysisResult =
  | { ok: true; stored: StoredAnalysis | null }
  | { ok: false; reason: string };

const NO_ANALYSIS = "Send a Job Analysis before its answers";
const CHECK_REJECTIONS = {
  keywords: "a requirement needs one to five keywords of at most 60 characters",
  schema: "the job analysis breaks its field limits",
} as const;

/** Every string the analysis holds, at any depth. */
function stringsOf(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsOf);
  if (value !== null && typeof value === "object") return Object.values(value).flatMap(stringsOf);
  return [];
}

/** Throws the admin's kind of ValidationError when the text holds a Personal Info Field or the full name. */
function guardAnalysis(analysis: JobAnalysisOutput, fields: PiiField[], fullName: string): void {
  const text = stringsOf(analysis).join("\n");
  const found = findPii(text, fields)[0];
  if (found) {
    throw new ValidationError(
      `Your ${found.label} is in the job analysis — keep contact data in Personal info`,
    );
  }
  const name = fullName.trim().toLowerCase();
  if (name !== "" && text.toLowerCase().includes(name)) {
    throw new ValidationError("Your full name is in the job analysis — it is added when printed");
  }
}

/**
 * An agent's Job Analysis and Confirmed Facts under the app's own checks: evidence ids are library
 * UUIDs (identity map), `checkAnalysis` and `checkAnswers` run as for the app's analysis step, and
 * no analysis string may hold personal data. Returns what to store (null when nothing was given)
 * or a reason; personal data and bad answers throw the admin's `ValidationError`.
 */
export function agentAnalysis(
  library: CareerItem[],
  input: AgentAnalysisInput,
  guards: { fields: PiiField[]; fullName: string; model: string },
): AgentAnalysisResult {
  const { analysis, answers, stored } = input;
  if (answers !== undefined && !analysis && !stored) return { ok: false, reason: NO_ANALYSIS };
  if (!analysis && answers === undefined) return { ok: true, stored: null };

  let base: StoredAnalysis;
  if (analysis) {
    guardAnalysis(analysis, guards.fields, guards.fullName);
    const known = new Set(library.map((i) => i.id));
    for (const requirement of analysis.requirements) {
      const unknown = requirement.evidence_ids.find((id) => !known.has(id));
      if (unknown !== undefined) {
        return { ok: false, reason: `evidence id ${unknown} is not a Career Item` };
      }
    }
    const checked = checkAnalysis(analysis, library, new Map([...known].map((id) => [id, id])));
    if (!checked.ok) return { ok: false, reason: CHECK_REJECTIONS[checked.reason] };
    base = { version: 1, model: guards.model, analysis: checked.analysis, facts: [] };
  } else {
    base = stored as StoredAnalysis;
  }
  if (answers === undefined) return { ok: true, stored: base };

  const questions = base.analysis.questions;
  const unknownQuestion = Object.keys(answers).find((id) => !questions.some((q) => q.id === id));
  if (unknownQuestion !== undefined) {
    return {
      ok: false,
      reason: `answer ${unknownQuestion} names a question the job analysis does not have`,
    };
  }
  const facts = checkAnswers(questions, answers, guards.fields, guards.fullName);
  return { ok: true, stored: { ...base, facts } };
}
