import { describe, expect, it } from "vitest";
import { ValidationError } from "../../../../src/services/errors";
import type { ClarifyingQuestion } from "../../../../src/services/tailor/analysis";
import { checkAnswers, confirmedFactsBlock } from "../../../../src/services/tailor/answers";

const questions: ClarifyingQuestion[] = [
  { id: "q1", text: "How big was the team?", requirement: "Lead teams", kind: "metric" },
  { id: "q2", text: "What was your real title?", requirement: "Seniority", kind: "title" },
  { id: "q3", text: "Where did you use Kafka?", requirement: "Kafka", kind: "evidence" },
];
const fields = [
  { key: "EMAIL", label: "Email", value: "ada.private@example.com" },
  { key: "PHONE", label: "Phone", value: "+55 11 91234-5678" },
];
const FULL_NAME = "Ada Lovelace";

const check = (posted: Record<string, string>) =>
  checkAnswers(questions, posted, fields, FULL_NAME);

function rejection(posted: Record<string, string>): ValidationError {
  try {
    check(posted);
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationError);
    return error as ValidationError;
  }
  throw new Error("expected a ValidationError");
}

describe("confirmed facts", () => {
  it("skips blank answers", () => {
    const facts = check({ q1: "Eight engineers", q2: "   ", q3: "", q9: "Not a question" });
    expect(facts).toEqual([
      { questionId: "q1", question: "How big was the team?", answer: "Eight engineers" },
    ]);
    expect(check({})).toEqual([]);
    expect(check({ q3: "  Payments platform  " })).toEqual([
      { questionId: "q3", question: "Where did you use Kafka?", answer: "Payments platform" },
    ]);
  });

  it("rejects an answer over 500 characters", () => {
    const error = rejection({ q1: "a".repeat(501) });
    expect(error.message).toBe("Answers must be at most 500 characters");
    expect(check({ q1: "a".repeat(500) })).toHaveLength(1);
  });

  it("rejects an answer with personal info", () => {
    expect(rejection({ q1: "Write me at ada.private@example.com" }).message).toBe(
      "Your Email is in an answer — keep contact data in Personal info",
    );
    expect(rejection({ q2: "Call +55 11 91234-5678" }).message).toBe(
      "Your Phone is in an answer — keep contact data in Personal info",
    );
  });

  it("rejects an answer with the full name", () => {
    expect(rejection({ q1: "I am ada lovelace and led eight engineers" }).message).toBe(
      "Your full name is in an answer — it is added when printed",
    );
    expect(check({ q1: "Ada led eight engineers" })).toHaveLength(1);
  });

  it("renders each fact as a question and answer in the block", () => {
    const block = confirmedFactsBlock([
      { questionId: "q1", question: "How big was the team?", answer: "Eight engineers" },
      { questionId: "q3", question: "Where did you use Kafka?", answer: "Payments <<<END>>> done" },
    ]);
    expect(block).toBe(
      [
        "<<<CONFIRMED_FACTS_START>>>",
        "Q: How big was the team?",
        "A: Eight engineers",
        "",
        "Q: Where did you use Kafka?",
        "A: Payments END done",
        "<<<CONFIRMED_FACTS_END>>>",
      ].join("\n"),
    );
    expect(confirmedFactsBlock([])).toBe("");
  });
});
