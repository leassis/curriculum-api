/**
 * The question asked before a generation replaces an existing document, naming what the model
 * will use. Shared by the views and editor.js, which refills the slots as the Owner types.
 */

const ANSWERS_SLOT = "{answers}";
const CUSTOM_SLOT = "{custom}";

export const answersLine = (answered: number, total: number) =>
  `${answered} of ${total} answers to the Clarifying Questions`;

export const SKIPPED_ANSWERS = "no answers (questions skipped)";

export const customLine = (custom: boolean) =>
  custom ? "your custom instructions" : "no custom instructions";

/** `withAnswers` adds the answers line (only when the Job Analysis has questions). */
export const regenerateTemplate = (withAnswers: boolean) =>
  [
    "Regenerate this resume? The current resume, your edits included, is replaced.",
    "",
    "The model will use:",
    "• the Job Description and its Job Analysis",
    withAnswers ? `• ${ANSWERS_SLOT}` : null,
    `• ${CUSTOM_SLOT}`,
  ]
    .filter((line) => line !== null)
    .join("\n");

export const fillConfirm = (template: string, answers: string, custom: boolean) =>
  template.replace(ANSWERS_SLOT, answers).replace(CUSTOM_SLOT, customLine(custom));

/** Fills only the answers slot, so the template keeps `{custom}` for editor.js. */
export const fillAnswers = (template: string, answers: string) =>
  template.replace(ANSWERS_SLOT, answers);
