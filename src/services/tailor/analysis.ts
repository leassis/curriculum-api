import { z } from "zod";
import { dataBlock } from "../../llm/data-block.js";
import type { CareerItem } from "../career/item.js";
import { describeItem } from "./assessment.js";
import { nameCallIds } from "./call-ids.js";
import { cleanLine } from "./document.js";

export const PRIORITIES = ["must", "nice"] as const;
export const MAPPING_STATUSES = ["match", "partial", "none"] as const;
export const QUESTION_KINDS = ["metric", "title", "evidence", "positioning"] as const;

export const ANALYSIS_BOUNDS = {
  requirementsMax: 60,
  requirementMax: 300,
  keywordsMin: 1,
  keywordsMax: 5,
  keywordMax: 60,
  evidenceMax: 500,
  keywordGroupMax: 30,
  atsPhrasesMax: 15,
  atsPhraseWords: 8,
  postingVerbsMax: 15,
  responsibilitiesMax: 20,
  questionsMax: 5,
  questionMax: 300,
  answerMax: 500,
  fieldMax: 300,
  listItemMax: 300,
} as const;

export const NOT_SPECIFIED = "Not specified";

/**
 * What the analysis model returns, keyed by the per-call ids of the annotated Career Body. Every
 * field is required and described; bounds live in `checkAnalysis`, because strict structured
 * output ignores or rejects some JSON Schema keywords.
 */
export const JobAnalysisOutputSchema = z.object({
  position_title: z
    .string()
    .describe("The job title the posting hires for, as the posting says it"),
  company: z
    .object({
      name: z
        .string()
        .describe("The hiring company; 'Not specified' when the posting does not say"),
      industry: z.string().describe("The company's industry; 'Not specified' when absent"),
      size: z.string().describe("The company's size; 'Not specified' when absent"),
      culture_signals: z
        .string()
        .describe("One short line on the culture the posting signals; 'Not specified' when absent"),
    })
    .describe("What the posting says about the company"),
  requirements: z
    .array(
      z.object({
        requirement: z.string().describe("One requirement of the posting, in one short sentence"),
        priority: z
          .enum(PRIORITIES)
          .describe("must for a must-have requirement, nice for a nice-to-have one"),
        keywords: z
          .array(z.string().describe("One keyword or tool name, spelled as the posting spells it"))
          .describe(
            "One to five keywords an ATS scan would look for to find this requirement, each at most 60 characters",
          ),
        evidence_ids: z
          .array(z.string().describe("The id in brackets after an item title in the CV, e.g. c3"))
          .describe(
            "The CV items that show this requirement, by the ids in the CV; empty when none does. Never invent ids",
          ),
        evidence: z
          .string()
          .describe(
            "One sentence saying what in the CV shows this requirement, or why nothing does",
          ),
        status: z
          .enum(MAPPING_STATUSES)
          .describe(
            "match when the CV clearly shows it, partial when it shows it only in part or only as a listed skill, none when it does not",
          ),
      }),
    )
    .describe("Every requirement of the posting, with its mapping to the CV, most important first"),
  keywords: z
    .object({
      technical: z.array(z.string()).describe("Technical keywords of the posting"),
      soft: z.array(z.string()).describe("Soft-skill keywords of the posting"),
      industry: z.array(z.string()).describe("Industry keywords of the posting"),
    })
    .describe("The posting's keywords by kind, at most 30 each"),
  ats_phrases: z
    .array(z.string().describe("One phrase of at most 8 words, as the posting words it"))
    .describe("Short phrases of the posting an ATS scan would match, at most 15"),
  posting_verbs: z
    .array(z.string().describe("One action verb the posting uses for the work"))
    .describe("The posting's action verbs, at most 15"),
  responsibilities: z
    .array(z.string().describe("One responsibility, in one short sentence"))
    .describe("The posting's responsibilities, in the order the posting lists them, at most 20"),
  language: z
    .string()
    .describe("The language the posting is written in, as its English name, for example English"),
  questions: z
    .array(
      z.object({
        text: z
          .string()
          .describe("One concrete question for the Candidate, at most 300 characters"),
        requirement: z.string().describe("The requirement this question helps to support"),
        kind: z
          .enum(QUESTION_KINDS)
          .describe(
            "metric for a number, title for the real role title, evidence for where a skill was used, positioning for how to present the profile",
          ),
      }),
    )
    .describe("At most 5 questions whose answers would let the resume say more, in priority order"),
});

export type JobAnalysisOutput = z.infer<typeof JobAnalysisOutputSchema>;

const b = ANALYSIS_BOUNDS;
const line = (max: number) => z.string().min(1).max(max);

const RequirementSchema = z.object({
  requirement: line(b.requirementMax),
  priority: z.enum(PRIORITIES),
  keywords: z.array(line(b.keywordMax)).min(b.keywordsMin).max(b.keywordsMax),
  evidenceIds: z.array(z.string().min(1)),
  evidence: z.string().max(b.evidenceMax),
  status: z.enum(MAPPING_STATUSES),
});

const QuestionSchema = z.object({
  id: z.string().regex(/^q[1-5]$/),
  text: line(b.questionMax),
  requirement: line(b.fieldMax),
  kind: z.enum(QUESTION_KINDS),
});

const JobAnalysisSchema = z.object({
  positionTitle: line(b.fieldMax),
  company: z.object({
    name: line(b.fieldMax),
    industry: line(b.fieldMax),
    size: line(b.fieldMax),
    cultureSignals: line(b.fieldMax),
  }),
  requirements: z.array(RequirementSchema).max(b.requirementsMax),
  keywords: z.object({
    technical: z.array(line(b.listItemMax)).max(b.keywordGroupMax),
    soft: z.array(line(b.listItemMax)).max(b.keywordGroupMax),
    industry: z.array(line(b.listItemMax)).max(b.keywordGroupMax),
  }),
  atsPhrases: z.array(line(b.listItemMax)).max(b.atsPhrasesMax),
  postingVerbs: z.array(line(b.listItemMax)).max(b.postingVerbsMax),
  responsibilities: z.array(line(b.listItemMax)).max(b.responsibilitiesMax),
  language: line(b.fieldMax),
  questions: z.array(QuestionSchema).max(b.questionsMax),
});

const ConfirmedFactSchema = z.object({
  questionId: z.string().min(1),
  question: z.string().max(b.questionMax),
  answer: z.string().min(1).max(b.answerMax),
});

/** The single definition of a stored Job Analysis. */
export const StoredAnalysisSchema = z.object({
  version: z.literal(1),
  model: z.string(),
  analysis: JobAnalysisSchema,
  facts: z.array(ConfirmedFactSchema),
});

export type Requirement = z.infer<typeof RequirementSchema>;
export type ClarifyingQuestion = z.infer<typeof QuestionSchema>;
export type JobAnalysis = z.infer<typeof JobAnalysisSchema>;
export type ConfirmedFact = z.infer<typeof ConfirmedFactSchema>;
export type StoredAnalysis = z.infer<typeof StoredAnalysisSchema>;

export type CheckAnalysisResult =
  | { ok: true; analysis: JobAnalysis }
  | { ok: false; reason: "keywords" | "schema" };

/** Cleaned, non-empty entries of a list, in order. */
function lines(values: string[]): string[] {
  return values.map(cleanLine).filter((v) => v !== "");
}

function orNotSpecified(value: string): string {
  const clean = cleanLine(value);
  return clean === "" ? NOT_SPECIFIED : clean;
}

function wordCount(phrase: string): number {
  return phrase.split(/\s+/).filter(Boolean).length;
}

/** The id as the model may echo it: the CV prints `[c3]`, so brackets and case are tolerated. */
function callId(id: string): string {
  return id
    .trim()
    .replace(/^\[|\]$/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Turns the model's analysis into a stored one: maps the per-call ids of the annotated library
 * (`ids`, library id to `cN`) back to library ids and drops unknown ones, downgrades statuses the
 * evidence does not support, trims phrases and questions to their bounds, then checks the bounds.
 */
export function checkAnalysis(
  out: JobAnalysisOutput,
  library: CareerItem[],
  ids: Map<string, string>,
): CheckAnalysisResult {
  const byCall = new Map([...ids].map(([libraryId, callId]) => [callId, libraryId]));
  const kinds = new Map(library.map((item) => [item.id, item.kind]));
  // The model writes ids in its free text too; the Owner reads that text, so it names the items.
  const items = new Map(library.map((item) => [item.id, item]));
  const named = new Map<string, CareerItem>();
  for (const [call, libraryId] of byCall) {
    const found = items.get(libraryId);
    if (found) named.set(call, found);
  }

  const requirements: Requirement[] = [];
  for (const row of out.requirements) {
    const keywords = lines(row.keywords)
      .filter((k) => k.length <= b.keywordMax)
      .slice(0, b.keywordsMax);
    if (keywords.length < b.keywordsMin) return { ok: false, reason: "keywords" };

    const evidenceIds = [
      ...new Set(
        row.evidence_ids.map((id) => byCall.get(callId(id))).filter((id) => id !== undefined),
      ),
    ];
    let status = row.status;
    if (status !== "none" && evidenceIds.length === 0) status = "none";
    if (status === "match" && evidenceIds.every((id) => kinds.get(id) === "skill_group")) {
      status = "partial";
    }
    requirements.push({
      requirement: cleanLine(row.requirement),
      priority: row.priority,
      keywords,
      evidenceIds,
      evidence: cleanLine(row.evidence),
      status,
    });
  }

  const candidate = {
    positionTitle: cleanLine(out.position_title),
    company: {
      name: orNotSpecified(out.company.name),
      industry: orNotSpecified(out.company.industry),
      size: orNotSpecified(out.company.size),
      cultureSignals: orNotSpecified(out.company.culture_signals),
    },
    requirements,
    keywords: {
      technical: lines(out.keywords.technical).slice(0, b.keywordGroupMax),
      soft: lines(out.keywords.soft).slice(0, b.keywordGroupMax),
      industry: lines(out.keywords.industry).slice(0, b.keywordGroupMax),
    },
    atsPhrases: lines(out.ats_phrases)
      .filter((p) => wordCount(p) <= b.atsPhraseWords)
      .slice(0, b.atsPhrasesMax),
    postingVerbs: lines(out.posting_verbs).slice(0, b.postingVerbsMax),
    responsibilities: lines(out.responsibilities).slice(0, b.responsibilitiesMax),
    language: cleanLine(out.language),
    questions: out.questions.slice(0, b.questionsMax).map((q, index) => ({
      id: `q${index + 1}`,
      text: cleanLine(q.text),
      requirement: cleanLine(q.requirement),
      kind: q.kind,
    })),
  };
  const parsed = JobAnalysisSchema.safeParse(candidate);
  if (!parsed.success) return { ok: false, reason: "schema" };
  // After the bounds check: a label is longer than the id it replaces and must not fail the reply.
  const name = (value: string) => nameCallIds(value, named);
  const analysis = parsed.data;
  return {
    ok: true,
    analysis: {
      ...analysis,
      requirements: analysis.requirements.map((r) => ({ ...r, evidence: name(r.evidence) })),
      questions: analysis.questions.map((q) => ({
        ...q,
        text: name(q.text),
        requirement: name(q.requirement),
      })),
    },
  };
}

/** The stored value, or null when it is missing or fails the schema. */
export function parseStoredAnalysis(value: unknown): StoredAnalysis | null {
  const parsed = StoredAnalysisSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

const REMOVED = "(removed from the library)";

/**
 * The JOB_ANALYSIS data block for the writer: the requirements with their mapping, keywords, ATS
 * phrases, posting verbs, responsibilities in posting order and language. Evidence is named by
 * title and organisation, because the writer's own `cN` ids differ from the analysis call's.
 * The Clarifying Questions stay out: their answers reach the writer as Confirmed Facts.
 */
export function analysisBlock(analysis: JobAnalysis, library: CareerItem[]): string {
  const byId = new Map(library.map((item) => [item.id, item]));
  const named = (id: string) => {
    const found = byId.get(id);
    return found ? describeItem(found) : REMOVED;
  };
  const list = (values: string[]) => (values.length > 0 ? values.join(", ") : "none");
  const rows = analysis.requirements.map((r) => {
    const evidence = r.evidenceIds.length > 0 ? r.evidenceIds.map(named).join("; ") : "none";
    return `- [${r.priority}] ${r.requirement} | keywords: ${list(r.keywords)} | status: ${r.status} | evidence: ${evidence} | ${r.evidence}`;
  });
  const text = [
    `Position: ${analysis.positionTitle}`,
    `Language: ${analysis.language}`,
    "",
    "Requirements and their mapping to the CV:",
    ...(rows.length > 0 ? rows : ["none"]),
    "",
    `Technical keywords: ${list(analysis.keywords.technical)}`,
    `Soft-skill keywords: ${list(analysis.keywords.soft)}`,
    `Industry keywords: ${list(analysis.keywords.industry)}`,
    `ATS phrases: ${list(analysis.atsPhrases)}`,
    `Posting verbs: ${list(analysis.postingVerbs)}`,
    "",
    "Responsibilities, in the posting's order:",
    ...(analysis.responsibilities.length > 0
      ? analysis.responsibilities.map((r, i) => `${i + 1}. ${r}`)
      : ["none"]),
  ].join("\n");
  return dataBlock("JOB_ANALYSIS", text);
}
