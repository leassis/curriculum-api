import { formatDateTime, formatDateTimeInput } from "../../lib/timezone.js";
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

export interface ApplicationEditingState {
  id: string;
  values?: ApplicationFormValues;
  error?: string;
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
  /** Entry currently open in edit mode (e.g. after a rejected PUT). */
  editing?: ApplicationEditingState;
}

const COMMENT_STYLE = "white-space: pre-wrap; overflow-wrap: anywhere; margin: 0;";
const ENTRY_STYLE =
  "display: flex; flex-direction: column; gap: 0.375rem; border-top: 1px solid var(--color-line); padding-top: 1rem;";

/** Inline edit form for a single Application Timeline entry. */
export const ApplicationEditItem = ({
  url,
  entry,
  statuses,
  timezone,
  values,
  error,
}: {
  url: string;
  entry: ApplicationEntryView;
  statuses: ApplicationStatusOption[];
  timezone: string;
  values?: ApplicationFormValues;
  error?: string;
}) => {
  const options = entry.statusArchived
    ? [...statuses, { id: entry.statusId, name: `${entry.statusName} (archived)` }]
    : statuses;
  const selectedStatus = values?.statusId ?? entry.statusId;
  const whenValue = values?.occurredAt ?? formatDateTimeInput(entry.occurredAt, timezone);
  const commentValue = values?.comment ?? entry.comment;
  const suffix = entry.id;
  return (
    <li id={`application-update-${entry.id}`} style={ENTRY_STYLE}>
      {error ? <ErrorFragment message={error} toast /> : null}
      <form
        class="form"
        method="post"
        hx-put={`${url}/application/${entry.id}`}
        hx-target="#application-section"
        hx-swap="outerHTML"
      >
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for={`application-status-${suffix}`}>
              Status
            </label>
            <select class="input" id={`application-status-${suffix}`} name="statusId" required>
              {options.map((status) => (
                <option value={status.id} selected={status.id === selectedStatus}>
                  {status.name}
                </option>
              ))}
            </select>
          </div>
          <div class="field">
            <label class="field-label" for={`application-when-${suffix}`}>
              When
            </label>
            <input
              class="input"
              id={`application-when-${suffix}`}
              type="datetime-local"
              name="occurredAt"
              value={whenValue}
              required
            />
          </div>
        </div>
        <div class="field">
          <label class="field-label" for={`application-comment-${suffix}`}>
            Comment
          </label>
          <textarea
            class="input"
            id={`application-comment-${suffix}`}
            name="comment"
            rows={3}
            maxlength={2000}
          >
            {commentValue}
          </textarea>
        </div>
        <div class="actions">
          <button type="submit" class="btn">
            Save
          </button>
          <button
            type="button"
            class="btn-ghost"
            hx-get={`${url}/application`}
            hx-target="#application-section"
            hx-swap="outerHTML"
          >
            Cancel
          </button>
        </div>
      </form>
    </li>
  );
};

/** Application section on the resume editor: add-update form and dated Application Timeline. */
export const ApplicationSection = ({
  url,
  statuses,
  timeline,
  timezone,
  defaultWhen,
  values,
  error,
  editing,
}: ApplicationSectionProps) => {
  const settingsUrl = `${url.replace(/\/resumes\/[^/]+$/, "")}/settings`;
  return (
    <article
      id="application-section"
      class="card-pad"
      aria-labelledby="application-heading"
      data-swap-errors
    >
      <h2 id="application-heading" class="section-title">
        Application
      </h2>
      {timeline.length === 0 ? (
        <p class="muted m-0">No application updates yet.</p>
      ) : (
        <ol
          class="application-timeline"
          style="display: flex; flex-direction: column; gap: 1rem; margin: 0; padding: 0; list-style: none;"
        >
          {timeline.map((entry, idx) =>
            editing?.id === entry.id ? (
              <ApplicationEditItem
                url={url}
                entry={entry}
                statuses={statuses}
                timezone={timezone}
                values={editing.values}
                error={editing.error}
              />
            ) : (
              <li
                id={`application-update-${entry.id}`}
                style={
                  idx === 0 ? "display: flex; flex-direction: column; gap: 0.375rem;" : ENTRY_STYLE
                }
              >
                <div style="display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.5rem;">
                  <div style="display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem;">
                    <strong>{entry.statusName}</strong>
                    <time class="mono muted text-sm" datetime={entry.occurredAt.toISOString()}>
                      {formatDateTime(entry.occurredAt, timezone)}
                    </time>
                  </div>
                  <div class="actions">
                    <button
                      type="button"
                      class="btn-ghost btn-sm"
                      hx-get={`${url}/application/${entry.id}/edit`}
                      hx-target={`#application-update-${entry.id}`}
                      hx-swap="outerHTML"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      class="btn-ghost btn-sm btn-danger"
                      hx-delete={`${url}/application/${entry.id}`}
                      hx-confirm="Delete this update?"
                      data-confirm-ok="Delete"
                      data-confirm-danger
                      hx-target="#application-section"
                      hx-swap="outerHTML"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                {entry.comment !== "" ? <p style={COMMENT_STYLE}>{entry.comment}</p> : null}
              </li>
            ),
          )}
        </ol>
      )}
      <div style="border-top: 1px solid var(--color-line); padding-top: 1.25rem; display: flex; flex-direction: column; gap: 1rem;">
        {error ? <ErrorFragment message={error} toast /> : null}
        {statuses.length === 0 ? (
          <p class="muted m-0">
            No active statuses. Add one in <a href={settingsUrl}>Settings</a>.
          </p>
        ) : (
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
              <textarea
                class="input"
                id="application-comment"
                name="comment"
                rows={3}
                maxlength={2000}
              >
                {values?.comment ?? ""}
              </textarea>
            </div>
            <div class="actions">
              <button type="submit" class="btn">
                Add update
              </button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
};
