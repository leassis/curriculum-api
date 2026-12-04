import { describe, expect, it } from "vitest";
import { SHARED_RULES } from "../../../../src/llm/default-prompts";
import { ANALYZE_SYSTEM_PROMPT } from "../../../../src/services/tailor/analysis-prompt";

describe("analysis prompt", () => {
  it("states the positioning and evidence question rules", () => {
    expect(ANALYZE_SYSTEM_PROMPT).toContain(
      "Ask a positioning question only when the job description's role and the CV point at different profiles",
    );
    expect(ANALYZE_SYSTEM_PROMPT).toContain("backend versus full stack");
    expect(ANALYZE_SYSTEM_PROMPT).toContain(
      "Ask an evidence question for each must-have whose only evidence is a skill group",
    );
    expect(ANALYZE_SYSTEM_PROMPT).toContain("Ask at most 5 clarifying questions");
  });

  it("shares the honesty rules and asks for every analysis field", () => {
    expect(ANALYZE_SYSTEM_PROMPT).toContain(SHARED_RULES);
    for (const field of [
      "Not specified",
      "requirements",
      "keywords",
      "ats_phrases",
      "at most 8 words",
      "posting_verbs",
      "responsibilities",
      "language",
      "status",
      "evidence_ids",
    ]) {
      expect(ANALYZE_SYSTEM_PROMPT).toContain(field);
    }
  });
});
