import { z } from "zod";
import type { ResumeRow } from "../../repositories/resume.repository.js";
import type { Assessment } from "./assessment.js";
import { parseDocument, type ResumeDocument } from "./document.js";

const StoredOmissions = z.array(z.object({ what: z.string(), reason: z.string() }));

export const RESUME_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AssessmentRowFields = Pick<
  ResumeRow,
  "score" | "scoreRationale" | "missingSkills" | "omissions"
>;

/** Parses the stored assessment columns; returns `null` until the first successful generation. */
export function parseAssessment(row: AssessmentRowFields): Assessment | null {
  if (row.score === null) return null;
  const parsedOmissions = StoredOmissions.safeParse(row.omissions);
  return {
    score: row.score,
    rationale: row.scoreRationale,
    missingSkills: row.missingSkills,
    omissions: parsedOmissions.success ? parsedOmissions.data : [],
  };
}

export interface ParsedResumeDocument {
  document: ResumeDocument | null;
  invalid: boolean;
  path?: string;
}

/** Parses the stored `structured` jsonb column without throwing on invalid data. */
export function parseResumeDocument(structured: unknown): ParsedResumeDocument {
  if (structured === null || structured === undefined) {
    return { document: null, invalid: false };
  }
  const parsed = parseDocument(structured);
  if (parsed.ok) return { document: parsed.doc, invalid: false };
  return { document: null, invalid: true, path: parsed.path };
}
