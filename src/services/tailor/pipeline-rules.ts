import { sanitizeMarkers } from "../../llm/data-block.js";
import { cleanLine } from "./document.js";

/**
 * Code-owned writer rules for a resume that has a Job Analysis, appended to the tailor system
 * prompt after the layout rules. They stay out of the stored prompt, as a stored Owner prompt
 * predates them. `positioning` is the Candidate's answer to a positioning question, if any.
 */
export function pipelineRules(opts: { hasFacts: boolean; positioning: string | null }): string {
  const lines = ["## Job analysis rules", ""];
  if (opts.hasFacts) {
    lines.push(
      "Confirmed Facts: the CONFIRMED_FACTS block holds the candidate's answers to clarifying questions. Treat each as a fact about the candidate with the same standing as the CV, including its numbers.",
      "",
    );
  }
  lines.push(
    "Posting verbs and ATS phrases: the JOB_ANALYSIS block lists them. Open a bullet with a posting verb only where the CV or a Confirmed Fact states that activity, and use an ATS phrase only where the CV or a Confirmed Fact states what it describes. Never use a verb or phrase to claim an activity or skill the CV does not state.",
    "",
    "Job description wording: never state the job description's requirement wording as a claim, and never copy any sentence of the job description.",
    "",
    "Current role: order its bullets by the posting's responsibilities, in the order the JOB_ANALYSIS block lists them. Keep only bullets the CV supports.",
    "",
    "Summary: build it from the role title, the years of experience, the leadership scope when the CV or a Confirmed Fact states one, two or three numbers from the CV or Confirmed Facts when any exist, and at least one ATS phrase you can support.",
    "",
    "Language: write the headline, summary, item text and bullets in the language named in the JOB_ANALYSIS block, unless the Custom Instructions name another language.",
  );
  const positioning = opts.positioning === null ? "" : cleanLine(sanitizeMarkers(opts.positioning));
  if (positioning !== "") {
    lines.push(
      "",
      `Positioning: the candidate chose this positioning: "${positioning}". Follow it when ordering skills and when opening bullets that mix several kinds of work.`,
    );
  }
  return lines.join("\n");
}
