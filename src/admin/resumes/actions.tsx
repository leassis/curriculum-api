import type { Child } from "hono/jsx";

/** The editor tabs, in display order; `?tab=` picks one server-side. */
export const TAB_IDS = [
  "resume",
  "fit",
  "analysis",
  "questions",
  "details",
  "application",
] as const;
export type TabId = (typeof TAB_IDS)[number];

/** The requirement filter of the Job analysis tab; `?req=` picks one server-side. */
export const REQ_FILTERS = ["all", "must", "nice"] as const;
export type ReqFilter = (typeof REQ_FILTERS)[number];

export const tabFrom = (value: string | undefined): TabId =>
  TAB_IDS.find((t) => t === value) ?? "resume";

export const reqFilterFrom = (value: string | undefined): ReqFilter =>
  REQ_FILTERS.find((f) => f === value) ?? "all";

export const tabHref = (url: string, tab: TabId) => `${url}?tab=${tab}`;

/**
 * A link that opens another tab: a real `?tab=` link without JS, switched in place by editor.js
 * (so unsaved Job details edits survive).
 */
export const TabLink = ({
  url,
  tab,
  class: cls,
  label,
  children,
}: {
  url: string;
  tab: TabId;
  class?: string;
  label?: string;
  children: Child;
}) => (
  <a class={cls ?? "text-link"} href={tabHref(url, tab)} data-tab-link={tab} aria-label={label}>
    {children}
  </a>
);

/** Every generate control shares one busy state and one set of indicators. */
const GENERATE_BUSY = ".generate-action";
const GENERATE_INDICATOR = ".generate-indicator";

/**
 * The one generate path: posts to `/generate` and swaps the whole editor. Buttons inside
 * `#questions-form` also post the answers; every one posts the custom instructions.
 */
export const GenerateButton = ({
  url,
  label,
  confirm,
  ghost,
  skip,
  confirmTemplate,
}: {
  url: string;
  label: string;
  /** Asked before replacing an existing document; absent while there is none. */
  confirm?: string;
  /** `confirm` with an `{answers}` slot editor.js refills as the answers change. */
  confirmTemplate?: string;
  ghost?: boolean;
  skip?: boolean;
}) => (
  <button
    type="button"
    class={`${ghost ? "btn-ghost" : "btn"} generate-action`}
    hx-post={`${url}/generate`}
    hx-vals={skip ? '{"skip":"1"}' : undefined}
    hx-include="#custom-instructions"
    hx-target="#editor"
    hx-swap="outerHTML"
    hx-indicator={GENERATE_INDICATOR}
    hx-disabled-elt={GENERATE_BUSY}
    hx-confirm={confirm}
    data-confirm-ok={confirm ? "Regenerate" : undefined}
    data-confirm-template={confirm ? confirmTemplate : undefined}
  >
    {label}
  </button>
);

/** A "Generating…" line shown while any generate control runs. */
export const GenerateIndicator = () => (
  <span class="generate-indicator htmx-indicator muted">Generating…</span>
);

export const REANALYZE_CONFIRM =
  "Re-analyze this job? Your answers to the current questions will be cleared.";

export const AnalyzeButton = ({
  url,
  label,
  confirm,
}: {
  url: string;
  label: string;
  confirm?: string;
}) => (
  <span class="actions">
    <button
      type="button"
      class={confirm ? "btn-ghost" : "btn"}
      hx-post={`${url}/analyze`}
      hx-target="#editor"
      hx-swap="outerHTML"
      hx-indicator="next .analyze-indicator"
      hx-disabled-elt="this"
      hx-confirm={confirm}
    >
      {label}
    </button>
    <span class="analyze-indicator htmx-indicator muted">Analyzing…</span>
  </span>
);
