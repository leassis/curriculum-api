import type { CareerItem } from "../career/item.js";
import { type AssembleFailure, assemble } from "./assemble.js";
import {
  type Assessment,
  checkAssessment,
  courseNotes,
  describeItem,
  filterMissingSkills,
  restoreNote,
} from "./assessment.js";
import { cleanLine, type ResumeDocument } from "./document.js";
import type { TailorOutput } from "./output.js";
import { shortJobDescription } from "./short-description.js";

export type FinishResult =
  | {
      ok: true;
      doc: ResumeDocument;
      assessment: Assessment;
      jobDescriptionShort: string | null;
      restored: number;
    }
  | { ok: false; reason: AssembleFailure | "assessment" };

/** Marks the items whose library source is in `ids` as Early Career. */
export function markEarlyCareer(doc: ResumeDocument, ids: Set<string>): ResumeDocument {
  return {
    ...doc,
    items: doc.items.map((i) =>
      i.sourceId !== null && ids.has(i.sourceId) ? { ...i, earlyCareer: true } : i,
    ),
  };
}

/**
 * Turns the model's output into the stored document and assessment: assembles the document, marks
 * Early Career roles, and orders omissions as the model's cuts, then code's restores, then the
 * courses left out.
 */
export function finish(
  library: CareerItem[],
  ids: Map<string, string>,
  out: TailorOutput,
  opts: { earlyCareer: Set<string> },
): FinishResult {
  const assembled = assemble(library, ids, out);
  if (!assembled.ok) return assembled;
  if (!checkAssessment(out)) return { ok: false, reason: "assessment" };
  const doc = markEarlyCareer(assembled.doc, opts.earlyCareer);
  const restoreNotes = assembled.restored.filter((i) => i.kind === "experience").map(restoreNote);
  // The model sees items as per-call ids (c1, c2…); stored omissions name the item instead.
  const labels = new Map(library.map((i) => [ids.get(i.id), describeItem(i)]));
  const named = (s: string) => s.replace(/\bc\d+\b/g, (id) => labels.get(id) ?? id);
  const otherTitles = library
    .filter((i) => i.kind !== "experience")
    .map((i) => i.title.trim().toLowerCase())
    .filter((t) => t !== "");
  // What was left out lists experience only: drop model omissions that name a non-experience item.
  const modelCuts = out.omissions
    .map((o) => ({ what: named(o.what), reason: named(o.reason) }))
    .filter((o) => {
      const what = o.what.toLowerCase();
      return !otherTitles.some((t) => what.includes(t));
    });
  return {
    ok: true,
    doc,
    assessment: {
      score: out.score,
      rationale: cleanLine(out.score_rationale),
      missingSkills: filterMissingSkills(out.missing_skills, library),
      omissions: [
        ...modelCuts.map((o) => ({ what: cleanLine(o.what), reason: cleanLine(o.reason) })),
        ...restoreNotes,
        ...courseNotes(library, doc),
      ],
    },
    jobDescriptionShort: shortJobDescription(out.job_description_short),
    restored: restoreNotes.length,
  };
}
