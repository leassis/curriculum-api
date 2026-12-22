import { formatDateTime } from "../../lib/timezone.js";
import { ErrorFragment } from "../error-fragment.js";

export interface ApplicationStatusOption {
  id: string;
  name: string;
}

export interface ApplicationEntryView {
  id: string;
  statusId: string;
  statusName: string;
  statusArchived: boolean;
  occurredAt: Date;
  comment: string;
}

export interface ApplicationFormValues {
  statusId?: string;
  occurredAt?: string;
  comment?: string;
}

export interface ApplicationSectionProps {
  /** Base resume URL: `${basePath}/admin/resumes/${resumeId}`. */
  url: string;
  statuses: ApplicationStatusOption[];
  timeline: ApplicationEntryView[];
  timezone: string;
  /** Default `datetime-local` value (`YYYY-MM-DDTHH:mm`) in `timezone`. */
  defaultWhen: string;
  /** Submitted values kept when a validation error re-renders the add form. */
  values?: ApplicationFormValues;
  error?: string;
}

const COMMENT_STYLE = "white-space: pre-wrap; overflow-wrap: anywhere; margin: 0;";

/** Application section on the resume editor: add-update form and dated Application Timeline. */
export const ApplicationSection = ({
  url,
  statuses,
  timeline,
  timezone,
  defaultWhen,
  values,
  error,
}: ApplicationSectionProps) => (
  <article
    id="application-section"
    class="card-pad"
    aria-labelledby="application-heading"
    data-swap-errors
  >
    <h2 id="application-heading" class="section-title">
      Application
    </h2>
    {error ? <ErrorFragment message={error} toast /> : null}
    <form
      class="form"
      method="post"
      action={`${url}/application`}
      hx-post={`${url}/application`}
      hx-target="#application-section"
      hx-swap="outerHTML"
    >
      <div class="form-grid">
        <div class="field">
          <label class="field-label" for="application-status">
            Status
          </label>
          <select class="input" id="application-status" name="statusId" required>
            {statuses.map((status) => (
              <option value={status.id} selected={status.id === values?.statusId}>
                {status.name}
              </option>
            ))}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="application-when">
            When
          </label>
          <input
            class="input"
            id="application-when"
            type="datetime-local"
            name="occurredAt"
            value={values?.occurredAt ?? defaultWhen}
            required
          />
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="application-comment">
          Comment
        </label>
        <textarea class="input" id="application-comment" name="comment" rows={3} maxlength={2000}>
          {values?.comment ?? ""}
        </textarea>
      </div>
      <div class="actions">
        <button type="submit" class="btn">
          Add update
        </button>
      </div>
    </form>
    {timeline.length === 0 ? (
      <p class="muted m-0">No application updates yet.</p>
    ) : (
      <ol
        class="application-timeline"
        style="display: flex; flex-direction: column; gap: 1rem; margin: 0; padding: 0; list-style: none;"
      >
        {timeline.map((entry) => (
          <li
            id={`application-update-${entry.id}`}
            style="display: flex; flex-direction: column; gap: 0.375rem; border-top: 1px solid var(--color-line); padding-top: 1rem;"
          >
            <div style="display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.5rem;">
              <div style="display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem;">
                <strong>{entry.statusName}</strong>
                <time class="mono muted text-sm" datetime={entry.occurredAt.toISOString()}>
                  {formatDateTime(entry.occurredAt, timezone)}
                </time>
              </div>
            </div>
            {entry.comment !== "" ? <p style={COMMENT_STYLE}>{entry.comment}</p> : null}
          </li>
        ))}
      </ol>
    )}
  </article>
);
