import { describe, expect, it } from "vitest";
import { pipelineRules } from "../../../../src/services/tailor/pipeline-rules";

const withFacts = pipelineRules({ hasFacts: true, positioning: null });
const withoutFacts = pipelineRules({ hasFacts: false, positioning: null });

describe("pipeline rules", () => {
  it("treats confirmed facts as cv facts", () => {
    expect(withFacts).toContain(
      "Treat each as a fact about the candidate with the same standing as the CV, including its numbers.",
    );
    expect(withFacts).toContain("CONFIRMED_FACTS");
    expect(withoutFacts).not.toContain("CONFIRMED_FACTS");
  });

  it("mirrors verbs and ats phrases only with support", () => {
    for (const rules of [withFacts, withoutFacts]) {
      expect(rules).toContain(
        "Open a bullet with a posting verb only where the CV or a Confirmed Fact states that activity",
      );
      expect(rules).toContain(
        "use an ATS phrase only where the CV or a Confirmed Fact states what it describes",
      );
    }
  });

  it("forbids copying job description sentences", () => {
    expect(withFacts).toContain(
      "never state the job description's requirement wording as a claim, and never copy any sentence of the job description",
    );
  });

  it("orders current role bullets by responsibilities", () => {
    expect(withFacts).toContain(
      "Current role: order its bullets by the posting's responsibilities, in the order the JOB_ANALYSIS block lists them",
    );
  });

  it("states the summary shape", () => {
    expect(withFacts).toContain(
      "build it from the role title, the years of experience, the leadership scope when the CV or a Confirmed Fact states one, two or three numbers from the CV or Confirmed Facts when any exist, and at least one ATS phrase you can support",
    );
  });

  it("writes in the posting language", () => {
    expect(withFacts).toContain(
      "write the headline, summary, item text and bullets in the language named in the JOB_ANALYSIS block, unless the Custom Instructions name another language",
    );
  });

  it("adds the positioning rule only with a positioning fact", () => {
    expect(withFacts).not.toContain("Positioning:");
    expect(pipelineRules({ hasFacts: true, positioning: "  " })).not.toContain("Positioning:");
    const rules = pipelineRules({ hasFacts: true, positioning: "Backend <<<focus>>>\nfirst" });
    expect(rules).toContain(
      'Positioning: the candidate chose this positioning: "Backend focus first". Follow it when ordering skills and when opening bullets that mix several kinds of work.',
    );
  });
});
