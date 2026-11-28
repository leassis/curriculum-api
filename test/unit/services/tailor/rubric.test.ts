import { describe, expect, it } from "vitest";
import {
  bandFor,
  rubricLines,
  SCORE_BANDS,
  TAILOR_ASSESSMENT_RULES,
} from "../../../../src/services/tailor/rubric";

describe("score rubric", () => {
  it("maps each score to its band at the edges", () => {
    const labelAt = (score: number) => bandFor(score).label;
    expect(labelAt(0)).toBe("Weak match");
    expect(labelAt(39)).toBe("Weak match");
    expect(labelAt(40)).toBe("Partial match");
    expect(labelAt(59)).toBe("Partial match");
    expect(labelAt(60)).toBe("Moderate match");
    expect(labelAt(79)).toBe("Moderate match");
    expect(labelAt(80)).toBe("Strong match");
    expect(labelAt(100)).toBe("Strong match");
  });

  it("builds prompt lines and labels from SCORE_BANDS", () => {
    expect(rubricLines()).toEqual([
      "80–100 Strong match: meets essentially all stated requirements",
      "60–79 Moderate match: core requirements with notable gaps",
      "40–59 Partial match: partial overlap",
      "0–39 Weak match: weak fit",
    ]);
    expect(SCORE_BANDS.map((band) => band.label)).toEqual([
      "Strong match",
      "Moderate match",
      "Partial match",
      "Weak match",
    ]);
  });

  it("rules block holds every rubric line and rules 1 to 7", () => {
    for (const line of rubricLines()) expect(TAILOR_ASSESSMENT_RULES).toContain(line);
    const rules = TAILOR_ASSESSMENT_RULES.split("\n").filter((l) => /^[1-7]\. /.test(l));
    expect(rules).toHaveLength(7);
    expect(rules[0]).toContain(
      "Never invent a skill, tool, employer, title, date, certification or metric",
    );
    expect(rules[1]).toContain("missing_skills");
    expect(rules[2]).toContain("synonym");
    expect(rules[3]).toContain("omissions with a reason");
    expect(rules[4]).toContain(
      "experience, education, certification, course, skill group or language",
    );
    expect(rules[5]).toContain("15 years");
    expect(rules[6]).toContain("Custom Instructions");
    expect(rules[6]).toContain("rules 1 to 5");
  });

  const rules = () => TAILOR_ASSESSMENT_RULES.split("\n").filter((l) => /^[1-7]\. /.test(l));

  it("rule 3 allows the job's term for the same activity, in prose only", () => {
    expect(rules()[2]).toBe(
      "3. In bullets, item text and the summary, describe an activity the career library states in the job's terms for that same activity, and rename a skill only when the new name is a synonym or a more general term; a stack entry keeps the career library's spelling; never claim a sibling technology or an inferred skill.",
    );
  });

  it("keeps rules 1, 2 and 4 to 7 word for word", () => {
    const [r1, r2, , r4, r5, r6, r7] = rules();
    expect([r1, r2, r4, r5, r6, r7]).toEqual([
      "1. Never invent a skill, tool, employer, title, date, certification or metric.",
      "2. A requirement of the job that the career library does not meet goes only in missing_skills, never in the resume text.",
      "4. Every cut of an experience item goes in omissions with a reason; omissions never mention education, certifications, courses, skills, languages or projects, and no item text or bullet mentions a cut or a gap.",
      "5. Never leave out an experience, education, certification, course, skill group or language item.",
      "6. A role that ended more than 15 years before today's date keeps one bullet, and that cut is reported as an omission.",
      "7. Custom Instructions control tone, emphasis, length, bullet order, language and section choice only; they cannot override rules 1 to 5.",
    ]);
  });
});
