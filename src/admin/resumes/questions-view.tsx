import { GenerateButton, GenerateIndicator } from "./actions.js";
import { answersLine, fillAnswers, fillConfirm, SKIPPED_ANSWERS } from "./confirm-text.js";

/** One Clarifying Question with the Owner's stored answer (empty when not answered). */
export interface QuestionView {
  id: string;
  text: string;
  answer: string;
}

export const MAX_ANSWER = 500;

export const answeredCount = (questions: QuestionView[]) =>
  questions.filter((q) => q.answer.trim() !== "").length;

/** The Answered/Open badge of one question; editor.js keeps it in step while typing. */
export const AnswerBadge = ({ answered }: { answered: boolean }) => (
  <span class={answered ? "badge badge-success" : "badge badge-neutral"} data-answer-badge>
    {answered ? "Answered" : "Open"}
  </span>
);

/**
 * The Clarifying Questions of a Job Analysis, one card each, then the generate actions. Both
 * actions go through the one generate path (`GenerateButton`); "Skip questions" writes with no
 * Confirmed Facts.
 */
export const QuestionsPanel = ({
  url,
  questions,
  hasDocument,
  confirm,
  custom = false,
}: {
  /** The resume's admin URL. */
  url: string;
  questions: QuestionView[];
  hasDocument: boolean;
  /** The regenerate template (`regenerateTemplate`), asked only while a document exists. */
  confirm?: string;
  /** The resume has custom instructions. */
  custom?: boolean;
}) => {
  const ask = hasDocument && confirm ? confirm : undefined;
  const answers = answersLine(answeredCount(questions), questions.length);
  const skipAsk = ask && fillAnswers(ask, SKIPPED_ANSWERS);
  return (
    <form id="questions-form" class="tab-stack questions">
      {questions.length === 0 ? (
        <p class="empty-state">No questions for this job</p>
      ) : (
        <>
          <p class="tab-lead muted">
            The Job Analysis found facts your career library may not show. Answers are used on the
            next generation as Confirmed Facts; leave blank what does not apply.
          </p>
          {questions.map((q) => (
            <div class="card-pad question" data-question>
              <div class="question-head">
                <label class="field-label question-text" for={`answer-${q.id}`}>
                  {q.text}
                </label>
                <AnswerBadge answered={q.answer.trim() !== ""} />
              </div>
              <textarea
                class="input"
                id={`answer-${q.id}`}
                name={`answer.${q.id}`}
                rows={3}
                maxlength={MAX_ANSWER}
                placeholder={`Your answer (max ${MAX_ANSWER} characters)`}
                data-count={`answer-count-${q.id}`}
              >
                {q.answer}
              </textarea>
              <span class="char-count" id={`answer-count-${q.id}`}>
                {q.answer.length} / {MAX_ANSWER}
              </span>
            </div>
          ))}
        </>
      )}
      <div class="actions">
        <GenerateButton
          url={url}
          label={
            questions.length === 0
              ? hasDocument
                ? "Regenerate resume"
                : "Generate resume"
              : hasDocument
                ? "Regenerate with answers"
                : "Generate resume"
          }
          confirm={ask && fillConfirm(ask, answers, custom)}
          confirmTemplate={ask}
        />
        {questions.length > 0 && (
          <GenerateButton
            url={url}
            label="Skip questions"
            ghost
            skip
            confirm={skipAsk && fillConfirm(skipAsk, SKIPPED_ANSWERS, custom)}
            confirmTemplate={skipAsk}
          />
        )}
        <GenerateIndicator />
      </div>
    </form>
  );
};
