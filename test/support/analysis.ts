import {
  checkAnalysis,
  type JobAnalysisOutput,
  type StoredAnalysis,
} from "../../src/services/tailor/analysis";
import { annotate } from "../../src/services/tailor/output";
import { sampleLibrary } from "./career";

type RequirementOut = JobAnalysisOutput["requirements"][number];

/** A requirement of the posting as the model returns it; `c1` is the Globex role of `sampleLibrary`. */
export function requirementOut(overrides: Partial<RequirementOut> = {}): RequirementOut {
  return {
    requirement: "Build backend services in TypeScript",
    priority: "must",
    keywords: ["TypeScript"],
    evidence_ids: ["c1"],
    evidence: "Led the platform team in TypeScript.",
    status: "match",
    ...overrides,
  };
}

/** The analysis model's reply for `sampleLibrary`: two evidenced must-haves and one question. */
export function analysisReply(overrides: Partial<JobAnalysisOutput> = {}): JobAnalysisOutput {
  return {
    position_title: "Senior Backend Engineer",
    company: {
      name: "Not specified",
      industry: "Fintech",
      size: "Not specified",
      culture_signals: "Not specified",
    },
    requirements: [
      requirementOut(),
      requirementOut({
        requirement: "Run Postgres in production",
        keywords: ["Postgres"],
      }),
    ],
    keywords: { technical: ["TypeScript", "Postgres"], soft: [], industry: [] },
    ats_phrases: ["distributed systems"],
    posting_verbs: ["Design", "Lead"],
    responsibilities: ["Design backend services", "Lead the platform team"],
    language: "English",
    questions: [
      {
        text: "How many engineers did you lead?",
        requirement: "Build backend services in TypeScript",
        kind: "metric",
      },
    ],
    ...overrides,
  };
}

/** The stored Job Analysis a successful analysis of `sampleLibrary` leaves on a resume. */
export function storedAnalysis(
  overrides: Partial<JobAnalysisOutput> = {},
  facts: StoredAnalysis["facts"] = [],
): StoredAnalysis {
  const library = sampleLibrary().items;
  const checked = checkAnalysis(analysisReply(overrides), library, annotate(library));
  if (!checked.ok) throw new Error(`fixture analysis rejected: ${checked.reason}`);
  return { version: 1, model: "vendor/analyze", analysis: checked.analysis, facts };
}
