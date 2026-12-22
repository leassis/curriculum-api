import { ErrorFragment } from "../error-fragment.js";
import { Layout, PageHeader } from "../layout.js";
import { type ApplicationStatusesProps, ApplicationStatusesSection } from "./statuses-view.js";

export interface Row {
  key: string;
  label?: string;
  override: string;
  fallback: string;
}

export interface ModelGroup {
  area: string;
  title: string;
  model: Row;
  temperature: Row;
  reasoning: Row;
}

const TextInput = ({ row }: { row: Row }) => (
  <input
    class="input"
    id={row.key}
    type="text"
    name={row.key}
    value={row.override}
    placeholder={row.fallback}
  />
);

export interface TimezoneField {
  key: string;
  selected: string;
  options: readonly string[];
}

export const SettingsForm = ({
  basePath,
  models,
  limits,
  pageSize,
  pageSizes,
  earlyCareerYear,
  olderRoleBullets,
  reasoningEfforts,
  timezone,
  error,
  saved,
}: {
  basePath: string;
  models: ModelGroup[];
  limits: Row[];
  pageSize: Row;
  pageSizes: readonly string[];
  earlyCareerYear: Row;
  olderRoleBullets: Row;
  reasoningEfforts: readonly string[];
  timezone?: TimezoneField;
  error?: string;
  saved?: boolean;
}) => (
  <form
    id="settings-form"
    class="card-pad"
    method="post"
    action={`${basePath}/admin/settings`}
    hx-post={`${basePath}/admin/settings`}
    hx-target="#settings-form"
    hx-swap="outerHTML"
    hx-disabled-elt="find button[type=submit]"
    data-swap-errors
  >
    {error ? <ErrorFragment message={error} toast /> : null}
    {saved ? (
      <p class="status" role="status" data-toast="success">
        Saved
      </p>
    ) : null}
    <section class="flex flex-col gap-4">
      <h2 class="section-title">AI models</h2>
      <p class="field-help">
        Temperature is 0–2; leave it empty to use the deployment value (shown as placeholder). With
        neither set, no temperature is sent and the model uses its own default. Reasoning effort
        trades thinking for speed and output room; leave it at Default for models without reasoning
        support.
      </p>
      {models.map((g) => (
        <fieldset
          class="m-0 flex flex-col gap-3 rounded-card border border-line border-solid p-4"
          data-area={g.area}
        >
          <legend class="px-2 font-semibold text-base text-ink">{g.title}</legend>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1fr_1fr]">
            <div class="field">
              <label class="field-label" for={g.model.key}>
                Model
              </label>
              <TextInput row={g.model} />
            </div>
            <div class="field">
              <label class="field-label" for={g.temperature.key}>
                Temperature
              </label>
              <TextInput row={g.temperature} />
            </div>
            <div class="field">
              <label class="field-label" for={g.reasoning.key}>
                Reasoning effort
              </label>
              <select class="input" id={g.reasoning.key} name={g.reasoning.key}>
                <option value="" selected={g.reasoning.override === ""}>
                  Default ({g.reasoning.fallback})
                </option>
                {reasoningEfforts.map((effort) => (
                  <option value={effort} selected={g.reasoning.override === effort}>
                    {effort}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>
      ))}
    </section>
    <section class="mt-8 flex flex-col gap-4">
      <h2 class="section-title">Limits</h2>
      <div class="form-grid">
        {limits.map((r) => (
          <div class="field">
            <label class="field-label" for={r.key}>
              {r.label ?? r.key}
            </label>
            <p class="field-help mono">{r.key}</p>
            <TextInput row={r} />
          </div>
        ))}
      </div>
    </section>
    <section class="mt-8 flex flex-col gap-4">
      <h2 class="section-title">Print</h2>
      <div class="field max-w-xs">
        <label class="field-label" for={pageSize.key}>
          Page size
        </label>
        <select class="input" id={pageSize.key} name={pageSize.key}>
          <option value="" selected={pageSize.override === ""}>
            Default ({pageSize.fallback})
          </option>
          {pageSizes.map((size) => (
            <option value={size} selected={pageSize.override === size}>
              {size}
            </option>
          ))}
        </select>
      </div>
    </section>
    <section class="mt-8 flex flex-col gap-4">
      <h2 class="section-title">Resume</h2>
      <div class="form-grid">
        <div class="field">
          <label class="field-label" for={earlyCareerYear.key}>
            {earlyCareerYear.label}
          </label>
          <p class="field-help">
            Currently:{" "}
            {earlyCareerYear.override === "off"
              ? "Off"
              : earlyCareerYear.override || earlyCareerYear.fallback}
            . A year from 1950 to 2100, or off.
          </p>
          <TextInput row={earlyCareerYear} />
        </div>
        <div class="field">
          <label class="field-label" for={olderRoleBullets.key}>
            {olderRoleBullets.label}
          </label>
          <p class="field-help">A whole number from 1 to 10. Empty means no limit.</p>
          <TextInput row={olderRoleBullets} />
        </div>
      </div>
    </section>
    {timezone ? (
      <section class="mt-8 flex flex-col gap-4">
        <h2 class="section-title">Timezone</h2>
        <div class="field max-w-xs">
          <label class="field-label" for={timezone.key}>
            Timezone
          </label>
          <p class="field-help">Used to display and enter all dates and times in the admin.</p>
          <select class="input" id={timezone.key} name={timezone.key}>
            {timezone.options.map((zone) => (
              <option value={zone} selected={zone === timezone.selected}>
                {zone}
              </option>
            ))}
          </select>
        </div>
      </section>
    ) : null}
    <div class="actions mt-8">
      <button type="submit" class="btn">
        Save
      </button>
    </div>
  </form>
);

export const SettingsPage = ({
  basePath,
  faviconUrl,
  models,
  limits,
  pageSize,
  pageSizes,
  earlyCareerYear,
  olderRoleBullets,
  reasoningEfforts,
  timezone,
  error,
  saved,
  statuses,
}: {
  basePath: string;
  faviconUrl?: string;
  models: ModelGroup[];
  limits: Row[];
  pageSize: Row;
  pageSizes: readonly string[];
  earlyCareerYear: Row;
  olderRoleBullets: Row;
  reasoningEfforts: readonly string[];
  timezone?: TimezoneField;
  error?: string;
  saved?: boolean;
  statuses?: ApplicationStatusesProps;
}) => (
  <Layout title="Settings" basePath={basePath} faviconUrl={faviconUrl} section="settings">
    <PageHeader
      eyebrow="Settings"
      title="Settings"
      sub="Leave a field empty to remove its override and use the deployment configuration."
    />
    <SettingsForm
      basePath={basePath}
      models={models}
      limits={limits}
      pageSize={pageSize}
      pageSizes={pageSizes}
      earlyCareerYear={earlyCareerYear}
      olderRoleBullets={olderRoleBullets}
      reasoningEfforts={reasoningEfforts}
      timezone={timezone}
      error={error}
      saved={saved}
    />
    {statuses ? <ApplicationStatusesSection {...statuses} /> : null}
  </Layout>
);
