import { describe, expect, it } from "vitest";
import type { CareerItem } from "../../../../src/services/career/item";
import {
  analysisBlock,
  type CheckAnalysisResult,
  checkAnalysis,
  type JobAnalysis,
  type JobAnalysisOutput,
  JobAnalysisOutputSchema,
  parseStoredAnalysis,
} from "../../../../src/services/tailor/analysis";
import { annotate } from "../../../../src/services/tailor/output";
import { item } from "../../../support/career";

const backend = item("experience", { title: "Backend Engineer", organisation: "Acme" });
const group = item("skill_group", { title: "Backend", skills: ["Go", "SQL"] });
const library: CareerItem[] = [backend, group];
const ids = annotate(library);

type RequirementOut = JobAnalysisOutput["requirements"][number];

function requirement(overrides: Partial<RequirementOut> = {}): RequirementOut {
  return {
    requirement: "Build APIs",
    priority: "must",
    keywords: ["REST"],
    evidence_ids: ["c1"],
    evidence: "Built APIs at Acme.",
    status: "match",
    ...overrides,
  };
}

function output(overrides: Partial<JobAnalysisOutput> = {}): JobAnalysisOutput {
  return {
    position_title: "Senior Backend Engineer",
    company: {
      name: "Globex",
      industry: "Fintech",
      size: "200 people",
      culture_signals: "Remote first",
    },
    requirements: [requirement()],
    keywords: { technical: ["Go"], soft: ["Mentoring"], industry: ["Payments"] },
    ats_phrases: ["distributed systems"],
    posting_verbs: ["Design"],
    responsibilities: ["Design services"],
    language: "English",
    questions: [],
    ...overrides,
  };
}

function checked(out: JobAnalysisOutput): JobAnalysis {
  const result: CheckAnalysisResult = checkAnalysis(out, library, ids);
  if (!result.ok) throw new Error(`expected ok, got ${result.reason}`);
  return result.analysis;
}

describe("job analysis", () => {
  it("the output schema requires every field", () => {
    expect(JobAnalysisOutputSchema.safeParse(output()).success).toBe(true);
    const full = output() as Record<string, unknown>;
    for (const key of Object.keys(full)) {
      const { [key]: _omit, ...rest } = full;
      expect(JobAnalysisOutputSchema.safeParse(rest).success, key).toBe(false);
    }
    for (const key of Object.keys(output().company)) {
      const { [key as keyof JobAnalysisOutput["company"]]: _omit, ...company } = output().company;
      expect(JobAnalysisOutputSchema.safeParse(output({ company } as never)).success, key).toBe(
        false,
      );
    }
  });

  it("keeps 1 to 5 keywords of at most 60 characters", () => {
    const seven = ["a", "b", "c", "d", "e", "f", "g"];
    expect(
      checked(output({ requirements: [requirement({ keywords: seven })] })).requirements[0],
    ).toMatchObject({ keywords: ["a", "b", "c", "d", "e"] });

    const long = "k".repeat(61);
    const edge = "k".repeat(60);
    const kept = checked(output({ requirements: [requirement({ keywords: [long, edge] })] }));
    expect(kept.requirements[0]?.keywords).toEqual([edge]);

    for (const keywords of [[], ["  "], [long]]) {
      expect(
        checkAnalysis(output({ requirements: [requirement({ keywords })] }), library, ids),
      ).toEqual({
        ok: false,
        reason: "keywords",
      });
    }
  });

  it("drops ats phrases over 8 words and caps phrases and verbs at 15", () => {
    const eight = "one two three four five six seven eight";
    const nine = `${eight} nine`;
    expect(checked(output({ ats_phrases: [nine, eight] })).atsPhrases).toEqual([eight]);

    const many = Array.from({ length: 20 }, (_, n) => `phrase ${n}`);
    const analysis = checked(output({ ats_phrases: many, posting_verbs: many }));
    expect(analysis.atsPhrases).toEqual(many.slice(0, 15));
    expect(analysis.postingVerbs).toEqual(many.slice(0, 15));

    const valid = Array.from({ length: 15 }, (_, n) => `valid ${n}`);
    const filtered = checked(output({ ats_phrases: [nine, ...valid] }));
    expect(filtered.atsPhrases).toEqual(valid);
  });

  it("stores each requirement with its mapping", () => {
    const analysis = checked(
      output({
        requirements: [
          requirement(),
          requirement({
            requirement: "Mentor engineers",
            priority: "nice",
            keywords: ["mentoring", "coaching"],
            evidence_ids: [],
            evidence: "Nothing in the CV.",
            status: "none",
          }),
        ],
      }),
    );
    expect(analysis.requirements).toEqual([
      {
        requirement: "Build APIs",
        priority: "must",
        keywords: ["REST"],
        evidenceIds: [backend.id],
        evidence: "Built APIs at Acme.",
        status: "match",
      },
      {
        requirement: "Mentor engineers",
        priority: "nice",
        keywords: ["mentoring", "coaching"],
        evidenceIds: [],
        evidence: "Nothing in the CV.",
        status: "none",
      },
    ]);
  });

  it("drops unknown evidence ids and maps the rest to library ids", () => {
    const analysis = checked(
      output({ requirements: [requirement({ evidence_ids: ["c2", "c9", backend.id, "c1"] })] }),
    );
    expect(analysis.requirements[0]?.evidenceIds).toEqual([group.id, backend.id]);

    const echoed = checked(
      output({ requirements: [requirement({ evidence_ids: ["[c1]", "C2", " [c1] "] })] }),
    );
    expect(echoed.requirements[0]?.evidenceIds).toEqual([backend.id, group.id]);
  });

  it("stores a status without evidence as none", () => {
    const rows = ["match", "partial"] as const;
    for (const status of rows) {
      const analysis = checked(
        output({ requirements: [requirement({ status, evidence_ids: ["c9"] })] }),
      );
      expect(analysis.requirements[0]).toMatchObject({ status: "none", evidenceIds: [] });
    }
  });

  it("downgrades a skill-group-only match to partial", () => {
    const only = checked(
      output({ requirements: [requirement({ status: "match", evidence_ids: ["c2"] })] }),
    );
    expect(only.requirements[0]?.status).toBe("partial");
    const mixed = checked(
      output({ requirements: [requirement({ status: "match", evidence_ids: ["c1", "c2"] })] }),
    );
    expect(mixed.requirements[0]?.status).toBe("match");
    const partial = checked(
      output({ requirements: [requirement({ status: "partial", evidence_ids: ["c2"] })] }),
    );
    expect(partial.requirements[0]?.status).toBe("partial");
  });

  it("keeps questions with text, requirement and kind", () => {
    const text = "q".repeat(300);
    const analysis = checked(
      output({
        questions: [
          { text, requirement: "Build APIs", kind: "metric" },
          { text: "Which title?", requirement: "Lead teams", kind: "title" },
          { text: "Where did you use SQL?", requirement: "SQL", kind: "evidence" },
          { text: "Backend or full stack?", requirement: "Role", kind: "positioning" },
        ],
      }),
    );
    expect(analysis.questions.map((q) => [q.text, q.requirement, q.kind])).toEqual([
      [text, "Build APIs", "metric"],
      ["Which title?", "Lead teams", "title"],
      ["Where did you use SQL?", "SQL", "evidence"],
      ["Backend or full stack?", "Role", "positioning"],
    ]);
    const bad = { text: "x", requirement: "r", kind: "other" };
    expect(JobAnalysisOutputSchema.safeParse(output({ questions: [bad] } as never)).success).toBe(
      false,
    );
  });

  it("keeps the first 5 questions as q1 to q5", () => {
    const six = Array.from({ length: 6 }, (_, n) => ({
      text: `Question ${n + 1}`,
      requirement: "Build APIs",
      kind: "metric" as const,
    }));
    const analysis = checked(output({ questions: six }));
    expect(analysis.questions.map((q) => [q.id, q.text])).toEqual([
      ["q1", "Question 1"],
      ["q2", "Question 2"],
      ["q3", "Question 3"],
      ["q4", "Question 4"],
      ["q5", "Question 5"],
    ]);
  });

  it("parses an invalid stored analysis as null", () => {
    const stored = { version: 1, model: "m/x", analysis: checked(output()), facts: [] };
    expect(parseStoredAnalysis(stored)).toEqual(stored);
    expect(parseStoredAnalysis(null)).toBeNull();
    expect(parseStoredAnalysis({ ...stored, version: 2 })).toBeNull();
    expect(parseStoredAnalysis({ ...stored, analysis: { positionTitle: "x" } })).toBeNull();
    expect(parseStoredAnalysis({ ...stored, facts: [{ questionId: "q1" }] })).toBeNull();
  });

  it("renders the writer block without questions", () => {
    const analysis = checked(
      output({
        requirements: [
          requirement({ evidence_ids: ["c1", "c2"] }),
          requirement({
            requirement: "Mentor engineers",
            priority: "nice",
            keywords: ["mentoring"],
            evidence_ids: [],
            evidence: "Nothing in the CV.",
            status: "none",
          }),
        ],
        keywords: { technical: ["Go", "SQL"], soft: ["Mentoring"], industry: ["Payments"] },
        ats_phrases: ["distributed systems"],
        posting_verbs: ["Design", "Ship"],
        responsibilities: ["Design services", "Review code"],
        language: "Portuguese",
        questions: [{ text: "How big was the team?", requirement: "Build APIs", kind: "metric" }],
      }),
    );
    const block = analysisBlock(analysis, library);
    expect(block.startsWith("<<<JOB_ANALYSIS_START>>>")).toBe(true);
    expect(block.endsWith("<<<JOB_ANALYSIS_END>>>")).toBe(true);
    expect(block).toContain("[must] Build APIs");
    expect(block).toContain("status: match");
    expect(block).toContain("evidence: Backend Engineer at Acme; Backend");
    expect(block).toContain("[nice] Mentor engineers");
    expect(block).toContain("keywords: mentoring");
    expect(block).toContain("Technical keywords: Go, SQL");
    expect(block).toContain("Soft-skill keywords: Mentoring");
    expect(block).toContain("Industry keywords: Payments");
    expect(block).toContain("ATS phrases: distributed systems");
    expect(block).toContain("Posting verbs: Design, Ship");
    expect(block).toContain("1. Design services\n2. Review code");
    expect(block).toContain("Language: Portuguese");
    expect(block).not.toContain("How big was the team?");
    expect(block).not.toMatch(/\bc\d+\b/);
    expect(block).not.toContain(backend.id);
    expect(analysisBlock(analysis, [group])).toContain("(removed from the library)");
  });

  it("names library items in the evidence sentence and the questions, never by id", () => {
    const analysis = checked(
      output({
        requirements: [
          requirement({ evidence: "Shown at c1 and in [c2]'s skills; c9 is unknown." }),
        ],
        questions: [
          { text: "How large was c1's team?", requirement: "APIs at c1", kind: "metric" },
        ],
      }),
    );
    const [row] = analysis.requirements;
    expect(row?.evidence).toBe(
      "Shown at Backend Engineer at Acme and in Backend's skills; a library item is unknown.",
    );
    expect(row?.evidenceIds).toEqual(["c1"].map(() => backend.id));
    expect(analysis.questions[0]?.text).toBe("How large was Backend Engineer at Acme's team?");
    expect(analysis.questions[0]?.requirement).toBe("APIs at Backend Engineer at Acme");
    expect(JSON.stringify(analysis.requirements.map((r) => r.evidence))).not.toMatch(/\bc\d+\b/);
  });
});
