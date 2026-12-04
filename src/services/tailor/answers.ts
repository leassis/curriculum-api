import { dataBlock } from "../../llm/data-block.js";
import { findPii, type PiiField } from "../../llm/pii-guard.js";
import { ValidationError } from "../errors.js";
import { ANALYSIS_BOUNDS, type ClarifyingQuestion, type ConfirmedFact } from "./analysis.js";

const TOO_LONG = `Answers must be at most ${ANALYSIS_BOUNDS.answerMax} characters`;
const FULL_NAME = "Your full name is in an answer — it is added when printed";

/**
 * Turns the posted answers (by question id) into Confirmed Facts, in question order. A blank or
 * absent answer is skipped, an id naming no question is ignored; an answer that is too long, holds
 * a Personal Info Field value or holds the full name throws a ValidationError.
 */
export function checkAnswers(
  questions: ClarifyingQuestion[],
  posted: Record<string, string>,
  fields: PiiField[],
  fullName: string,
): ConfirmedFact[] {
  const name = fullName.trim().toLowerCase();
  const facts: ConfirmedFact[] = [];
  for (const question of questions) {
    const answer = (posted[question.id] ?? "").trim();
    if (answer === "") continue;
    if ([...answer].length > ANALYSIS_BOUNDS.answerMax) {
      throw new ValidationError(TOO_LONG, { [`answer.${question.id}`]: "is too long" });
    }
    const found = findPii(answer, fields)[0];
    if (found) {
      throw new ValidationError(
        `Your ${found.label} is in an answer — keep contact data in Personal info`,
        { [`answer.${question.id}`]: "contains personal info" },
      );
    }
    if (name !== "" && answer.toLowerCase().includes(name)) {
      throw new ValidationError(FULL_NAME, { [`answer.${question.id}`]: "contains the full name" });
    }
    facts.push({ questionId: question.id, question: question.text, answer });
  }
  return facts;
}

/** The CONFIRMED_FACTS data block for the writer, one Q:/A: pair per fact; empty when none. */
export function confirmedFactsBlock(facts: ConfirmedFact[]): string {
  if (facts.length === 0) return "";
  return dataBlock(
    "CONFIRMED_FACTS",
    facts.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join("\n\n"),
  );
}
