import { dataBlock } from "../../llm/data-block.js";
import type { JobAnalysis } from "./analysis.js";
import type { ResumeDocument } from "./document.js";

/** A draft under this percent of Keyword Coverage gets one more writer call. */
export const COVERAGE_THRESHOLD = 70;

export interface UncoveredRequirement {
  requirement: string;
  keywords: string[];
}

export interface Coverage {
  /** Must-haves the Career Library evidences (status match or partial). */
  evidenced: number;
  /** Evidenced must-haves with at least one keyword in the document. */
  covered: number;
  /** Covered over evidenced, a whole percent; null when nothing is evidenced. */
  percent: number | null;
  uncovered: UncoveredRequirement[];
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Letters and numbers, not `\b`, bound a keyword so `C#`, `Node.js` and `CI/CD` match. */
function keywordPattern(keyword: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(keyword)}(?![\\p{L}\\p{N}])`, "iu");
}

/** Headline, summary, item texts, bullets and skills: where an ATS scan looks for a keyword. */
function searchableText(doc: ResumeDocument): string {
  return [
    doc.headline,
    doc.summary,
    ...doc.items.flatMap((item) => [item.text, ...item.bullets, ...item.skills]),
  ].join("\n");
}

/** Keyword Coverage of a Resume Document over the must-haves the library evidences. */
export function keywordCoverage(doc: ResumeDocument, analysis: JobAnalysis): Coverage {
  const text = searchableText(doc);
  const evidenced = analysis.requirements.filter(
    (r) => r.priority === "must" && r.status !== "none",
  );
  const uncovered: UncoveredRequirement[] = [];
  for (const r of evidenced) {
    if (!r.keywords.some((keyword) => keywordPattern(keyword).test(text))) {
      uncovered.push({ requirement: r.requirement, keywords: r.keywords });
    }
  }
  const covered = evidenced.length - uncovered.length;
  return {
    evidenced: evidenced.length,
    covered,
    percent: evidenced.length === 0 ? null : Math.round((covered / evidenced.length) * 100),
    uncovered,
  };
}

/** The KEYWORDS_TO_COVER data block of the regeneration call; empty when nothing is uncovered. */
export function keywordsBlock(uncovered: UncoveredRequirement[]): string {
  if (uncovered.length === 0) return "";
  return dataBlock(
    "KEYWORDS_TO_COVER",
    uncovered.map((u) => `- ${u.requirement} | keywords: ${u.keywords.join(", ")}`).join("\n"),
  );
}
