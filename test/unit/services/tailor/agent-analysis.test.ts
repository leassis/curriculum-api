import { describe, expect, it } from "vitest";
import { ValidationError } from "../../../../src/services/errors";
import { agentAnalysis } from "../../../../src/services/tailor/agent";
import type { JobAnalysisOutput } from "../../../../src/services/tailor/analysis";
import { analysisReply, requirementOut, storedAnalysis } from "../../../support/analysis";
import { SAMPLE_IDS, sampleLibrary } from "../../../support/career";

const library = sampleLibrary().items;
const fields = [{ key: "EMAIL", label: "Email", value: "ada.private@example.com" }];
const guards = { fields, fullName: "Ada Lovelace", model: "mcp:claude-code" };

const evidenced = (overrides: Partial<JobAnalysisOutput> = {}) =>
  analysisReply({
    requirements: [
      requirementOut({ evidence_ids: [SAMPLE_IDS.globex] }),
      requirementOut({
        requirement: "Run Postgres in production",
        keywords: ["Postgres"],
        evidence_ids: [SAMPLE_IDS.globex, SAMPLE_IDS.backend],
        status: "partial",
      }),
    ],
    ...overrides,
  });

function stored(result: ReturnType<typeof agentAnalysis>) {
  if (!result.ok) throw new Error(`rejected: ${result.reason}`);
  return result.stored;
}

function thrown(run: () => unknown): ValidationError {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationError);
    return error as ValidationError;
  }
  throw new Error("expected a ValidationError");
}

describe("agentAnalysis", () => {
  it("stores a checked analysis with library evidence ids", () => {
    const result = stored(agentAnalysis(library, { analysis: evidenced() }, guards));
    expect(result?.version).toBe(1);
    expect(result?.model).toBe("mcp:claude-code");
    expect(result?.analysis.positionTitle).toBe("Senior Backend Engineer");
    expect(result?.analysis.requirements.map((r) => r.evidenceIds)).toEqual([
      [SAMPLE_IDS.globex],
      [SAMPLE_IDS.globex, SAMPLE_IDS.backend],
    ]);
    expect(result?.analysis.questions.map((q) => q.id)).toEqual(["q1"]);
  });

  it("stores no facts for a new analysis without answers", () => {
    expect(stored(agentAnalysis(library, { analysis: evidenced() }, guards))?.facts).toEqual([]);
  });

  it("returns nothing to store when neither analysis nor answers are given", () => {
    expect(stored(agentAnalysis(library, {}, guards))).toBeNull();
  });

  it("rejects an unknown evidence id", () => {
    for (const id of ["c1", "99999999-9999-4999-8999-000000000000"]) {
      const result = agentAnalysis(
        library,
        { analysis: evidenced({ requirements: [requirementOut({ evidence_ids: [id] })] }) },
        guards,
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toContain(id);
    }
  });

  it("rejects an analysis that fails the app's check", () => {
    const result = agentAnalysis(
      library,
      {
        analysis: evidenced({
          requirements: [requirementOut({ evidence_ids: [SAMPLE_IDS.globex], keywords: [] })],
        }),
      },
      guards,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("keyword");
  });

  it("stores checked answers as confirmed facts and skips empty ones", () => {
    const withTwo = evidenced({
      questions: [
        { text: "How many engineers did you lead?", requirement: "Lead", kind: "metric" },
        { text: "What was your real title?", requirement: "Seniority", kind: "title" },
      ],
    });
    const result = stored(
      agentAnalysis(
        library,
        { analysis: withTwo, answers: { q1: "  Six engineers ", q2: "" } },
        guards,
      ),
    );
    expect(result?.facts).toEqual([
      { questionId: "q1", question: "How many engineers did you lead?", answer: "Six engineers" },
    ]);
  });

  it("rejects a long answer, personal data or an unknown question id", () => {
    const analysis = evidenced();
    const run = (answers: Record<string, string>) =>
      agentAnalysis(library, { analysis, answers }, guards);

    expect(thrown(() => run({ q1: "x".repeat(501) })).message).toContain("500");
    expect(thrown(() => run({ q1: "Write to ada.private@example.com" })).message).toContain(
      "Email",
    );
    expect(thrown(() => run({ q1: "I am Ada Lovelace" })).message).toContain("full name");

    const unknown = run({ q9: "An answer" });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.reason).toContain("q9");
  });

  it("rejects personal data in the analysis", () => {
    const email = thrown(() =>
      agentAnalysis(
        library,
        { analysis: evidenced({ responsibilities: ["Mail ada.private@example.com"] }) },
        guards,
      ),
    );
    expect(email.message).toContain("Email");
    expect(email.message).not.toContain("ada.private@example.com");

    const name = thrown(() =>
      agentAnalysis(
        library,
        { analysis: evidenced({ position_title: "Backend lead for ada lovelace" }) },
        guards,
      ),
    );
    expect(name.message).toContain("full name");
  });

  it("rejects answers with no analysis given or stored", () => {
    const result = agentAnalysis(library, { answers: { q1: "Six" } }, guards);
    expect(result).toEqual({ ok: false, reason: "Send a Job Analysis before its answers" });
  });

  it("checks answers alone against the stored analysis and keeps it", () => {
    const before = storedAnalysis({
      requirements: [requirementOut({ evidence_ids: ["c1"] })],
    });
    const result = stored(
      agentAnalysis(library, { answers: { q1: "Six engineers" }, stored: before }, guards),
    );
    expect(result?.model).toBe("vendor/analyze");
    expect(result?.analysis).toEqual(before.analysis);
    expect(result?.facts).toEqual([
      { questionId: "q1", question: "How many engineers did you lead?", answer: "Six engineers" },
    ]);
  });

  it("replaces the stored analysis and its facts when a new one is given", () => {
    const before = storedAnalysis({}, [
      { questionId: "q1", question: "How many engineers did you lead?", answer: "Six" },
    ]);
    const result = stored(
      agentAnalysis(library, { analysis: evidenced(), stored: before }, guards),
    );
    expect(result?.model).toBe("mcp:claude-code");
    expect(result?.facts).toEqual([]);
  });

  it("rejects an unknown question id against the stored analysis", () => {
    const result = agentAnalysis(
      library,
      { answers: { q4: "Nope" }, stored: storedAnalysis() },
      guards,
    );
    expect(result.ok).toBe(false);
  });
});
