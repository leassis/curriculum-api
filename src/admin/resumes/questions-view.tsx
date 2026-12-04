/** One Clarifying Question with the Owner's stored answer (empty when not answered). */
export interface QuestionView {
  id: string;
  text: string;
  answer: string;
}

/** The two actions share one busy state: both disabled while a request runs. */
const BUSY = "#questions-form button";
const MAX_ANSWER = 500;

const confirmReplace = (hasDocument: boolean) =>
  hasDocument ? "Replace the current content?" : undefined;

const Action = ({
  url,
  label,
  hasDocument,
  skip,
}: {
  url: string;
  label: string;
  hasDocument: boolean;
  skip?: boolean;
}) => (
  <button
    type="button"
    class={skip ? "btn-ghost" : "btn"}
    hx-post={`${url}/generate`}
    hx-vals={skip ? '{"skip":"1"}' : undefined}
    hx-include="#custom-instructions"
    hx-target="#editor"
    hx-swap="outerHTML"
    hx-indicator="#questions-indicator"
    hx-disabled-elt={BUSY}
    hx-confirm={confirmReplace(hasDocument)}
  >
    {label}
  </button>
);

/**
 * The Clarifying Questions of a Job Analysis. Open while the resume has no document; collapsed,
 * with the stored answers, once it has one.
 */
export const QuestionsPanel = ({
  url,
  questions,
  hasDocument,
}: {
  /** The resume's admin URL. */
  url: string;
  questions: QuestionView[];
  hasDocument: boolean;
}) => {
  const form = (
    <form id="questions-form" class="flex flex-col gap-4">
      {questions.length === 0 ? (
        <p class="muted">No questions for this job</p>
      ) : (
        questions.map((q) => (
          <div class="field">
            <label class="field-label" for={`answer-${q.id}`}>
              {q.text}
            </label>
            <textarea
              class="input"
              id={`answer-${q.id}`}
              name={`answer.${q.id}`}
              rows={3}
              maxlength={MAX_ANSWER}
            >
              {q.answer}
            </textarea>
          </div>
        ))
      )}
      <div class="actions">
        <Action url={url} label="Generate resume" hasDocument={hasDocument} />{" "}
        {questions.length > 0 && (
          <Action url={url} label="Skip questions" hasDocument={hasDocument} skip />
        )}{" "}
        <span id="questions-indicator" class="htmx-indicator muted">
          Generating…
        </span>
      </div>
    </form>
  );
  if (hasDocument) {
    return (
      <details class="disclosure" id="questions">
        <summary>Clarifying questions</summary>
        {form}
      </details>
    );
  }
  return (
    <article class="card-pad flex flex-col gap-4" id="questions">
      <h2 class="section-title">Clarifying questions</h2>
      {form}
    </article>
  );
};
