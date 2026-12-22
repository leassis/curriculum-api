import { ErrorFragment } from "../error-fragment.js";

export interface StatusItem {
  id: string;
  name: string;
}

export interface ApplicationStatusesProps {
  basePath: string;
  active: StatusItem[];
  archived: StatusItem[];
  error?: string;
  addName?: string;
  renameDraft?: { id: string; name: string };
}

/** Settings section for managing Application Statuses: add, rename, reorder (↑/↓), archive/unarchive. */
export const ApplicationStatusesSection = ({
  basePath,
  active,
  archived,
  error,
  addName = "",
  renameDraft,
}: ApplicationStatusesProps) => {
  const base = `${basePath}/admin/settings/statuses`;
  return (
    <section
      id="application-statuses"
      class="card-pad mt-8 flex flex-col gap-4"
      aria-labelledby="application-statuses-heading"
      data-swap-errors
    >
      <h2 id="application-statuses-heading" class="section-title">
        Application statuses
      </h2>
      {error ? <ErrorFragment message={error} toast /> : null}
      {active.length === 0 ? (
        <p class="muted m-0">No active statuses yet.</p>
      ) : (
        <ul class="flex flex-col gap-2" style="margin: 0; padding: 0; list-style: none;">
          {active.map((status, idx) => (
            <li
              id={`status-${status.id}`}
              style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; border-top: 1px solid var(--color-line); padding-top: 0.75rem;"
            >
              <form
                class="actions"
                style="flex: 1 1 220px; align-items: center;"
                method="post"
                hx-put={`${base}/${status.id}`}
                hx-target="#application-statuses"
                hx-swap="outerHTML"
              >
                <input
                  class="input"
                  style="max-width: 20rem; min-height: 2.25rem;"
                  type="text"
                  name="name"
                  aria-label={`Name for ${status.name}`}
                  maxlength={60}
                  value={renameDraft?.id === status.id ? renameDraft.name : status.name}
                  required
                />
                <button type="submit" class="btn-ghost btn-sm">
                  Rename
                </button>
              </form>
              <div class="actions">
                {idx > 0 ? (
                  <button
                    type="button"
                    class="icon-btn"
                    aria-label={`Move ${status.name} up`}
                    title="Move up"
                    hx-post={`${base}/${status.id}/move`}
                    hx-vals='{"direction":"up"}'
                    hx-target="#application-statuses"
                    hx-swap="outerHTML"
                  >
                    ↑
                  </button>
                ) : null}
                {idx < active.length - 1 ? (
                  <button
                    type="button"
                    class="icon-btn"
                    aria-label={`Move ${status.name} down`}
                    title="Move down"
                    hx-post={`${base}/${status.id}/move`}
                    hx-vals='{"direction":"down"}'
                    hx-target="#application-statuses"
                    hx-swap="outerHTML"
                  >
                    ↓
                  </button>
                ) : null}
                <button
                  type="button"
                  class="btn-ghost btn-sm"
                  hx-post={`${base}/${status.id}/archive`}
                  hx-target="#application-statuses"
                  hx-swap="outerHTML"
                >
                  Archive
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {archived.length > 0 ? (
        <div class="flex flex-col gap-2">
          <h3 class="field-label" style="margin: 0;">
            Archived
          </h3>
          <ul
            class="muted flex flex-col gap-2"
            style="margin: 0; padding: 0; list-style: none; opacity: 0.72;"
          >
            {archived.map((status) => (
              <li
                id={`status-${status.id}`}
                style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; border-top: 1px solid var(--color-line); padding-top: 0.75rem;"
              >
                <span>{status.name}</span>
                <button
                  type="button"
                  class="btn-ghost btn-sm"
                  hx-post={`${base}/${status.id}/unarchive`}
                  hx-target="#application-statuses"
                  hx-swap="outerHTML"
                >
                  Unarchive
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <form
        class="actions"
        style="border-top: 1px solid var(--color-line); padding-top: 1rem; align-items: flex-end;"
        method="post"
        action={base}
        hx-post={base}
        hx-target="#application-statuses"
        hx-swap="outerHTML"
      >
        <div class="field" style="flex: 1 1 220px; max-width: 24rem;">
          <label class="field-label" for="new-status-name">
            Add status
          </label>
          <input
            class="input"
            id="new-status-name"
            type="text"
            name="name"
            maxlength={60}
            value={addName}
            required
          />
        </div>
        <button type="submit" class="btn">
          Add status
        </button>
      </form>
    </section>
  );
};
