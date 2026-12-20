/** @jsxImportSource hono/jsx */
/**
 * Curriculum admin components: the markup the views in src/admin render, as presentation-only
 * Hono JSX (props in, markup out). htmx attributes are left out; the views are the reference for
 * behaviour. `Gallery` at the bottom renders every component with sample data.
 */
import type { Child } from "hono/jsx";

type Children = { children?: Child };

// ---------- Icons (24 viewBox, stroked) ----------

const PATHS = {
  // sidebar
  profile: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  settings:
    "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  "personal-info":
    "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 10h2M16 14h2M6.17 15a3 3 0 0 1 5.66 0M9 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  resumes: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7zM14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8",
  chats: "M7.9 20A9 9 0 1 0 4 16.1L2 22z",
  mcp: "M2 12h4M18 12h4M6 8h8a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H6zM9 8V5M13 8V5",
  // row controls
  up: "m6 15 6-6 6 6",
  down: "m6 9 6 6 6-6",
  edit: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z",
  remove: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6",
  messages: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  link: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
  revoke: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM4.9 4.9l14.2 14.2",
  reset: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5",
} as const;

export type IconName = keyof typeof PATHS;

export const Icon = ({ name }: { name: IconName }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);

// ---------- Layout ----------

const NAV = [
  ["profile", "Profile"],
  ["settings", "Settings"],
  ["personal-info", "Personal info"],
  ["resumes", "Resumes"],
  ["chats", "Chats"],
  ["mcp", "MCP access"],
] as const;

export type Section = (typeof NAV)[number][0];

export const ConfirmDialog = ({ message, ok = "Confirm", danger, open }: { message?: string; ok?: string; danger?: boolean; open?: boolean }) => (
  <dialog id="confirm-dialog" class="confirm-dialog" open={open}>
    <form method="dialog" class="confirm-body">
      <p class="confirm-message">{message}</p>
      <div class="confirm-actions">
        <button type="submit" value="cancel" class="btn-ghost">Cancel</button>
        <button type="submit" value="ok" class={danger ? "btn confirm-ok confirm-ok-danger" : "btn confirm-ok"}>{ok}</button>
      </div>
    </form>
  </dialog>
);

/** `section` highlights the nav link; `bare` (sign-in) drops the sidebar. */
export const Layout = ({ title, section, bare, children }: Children & { title: string; section?: Section; bare?: boolean }) => (
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{title}</title>
      <link rel="stylesheet" href="/admin/static/admin.css" />
    </head>
    <body data-section={section}>
      <div class="app-shell">
        {bare ? null : (
          <aside class="sidebar">
            <div class="brand">
              <div class="logo-tile" aria-hidden="true">CV</div>
              <div class="flex flex-col gap-0.5">
                <span class="font-display text-base font-semibold">Curriculum</span>
                <span class="text-xs text-muted">Admin</span>
              </div>
            </div>
            <nav aria-label="Admin">
              {NAV.map(([id, label]) => (
                <a href={`/admin/${id}`}>
                  <Icon name={id} />
                  {label}
                </a>
              ))}
            </nav>
            <div class="sidebar-foot">
              <button type="button" class="btn-ghost w-full">Logout</button>
            </div>
          </aside>
        )}
        <main class="main">
          <div class={bare ? "main-inner justify-center" : "main-inner"}>{children}</div>
        </main>
      </div>
      <ConfirmDialog />
    </body>
  </html>
);

export const PageHeader = ({ eyebrow, title, sub, children }: Children & { eyebrow: string; title: string; sub?: string }) => (
  <header class="page-header">
    <div class="page-header-text">
      <span class="eyebrow">{eyebrow}</span>
      <h1 class="page-title">{title}</h1>
      {sub ? <p class="page-sub">{sub}</p> : null}
    </div>
    {children ? <div class="actions">{children}</div> : null}
  </header>
);

export const BackLink = ({ href, children }: Children & { href: string }) => (
  <a class="back-link" href={href}>← {children}</a>
);

export const Tabs = ({ tabs, active, resume }: { tabs: { label: string; chip?: string; open?: boolean }[]; active: number; resume?: boolean }) => (
  <div class={resume ? "tabs resume-tabs" : "tabs"} role="tablist">
    {tabs.map((t, i) => (
      <a class="tab" role="tab" href="#" aria-selected={i === active ? "true" : "false"}>
        {t.label}
        {t.chip ? <span class={t.open ? "badge badge-warning" : "badge"}>{t.chip}</span> : null}
      </a>
    ))}
  </div>
);

export const TabPanel = ({ children }: Children) => (
  <div class="tab-panel" role="tabpanel" tabindex={0}>{children}</div>
);

// ---------- Feedback ----------

/** `toast` also shows the text as a Notyf toast and hides the inline box. */
export const ErrorBox = ({ message, toast }: { message: string; toast?: boolean }) => (
  <div class="error" role="alert" data-toast={toast ? "error" : undefined}>{message}</div>
);

export const Status = ({ children }: Children) => <p class="status" role="status">{children}</p>;

export const EmptyState = ({ children }: Children) => <p class="empty-state">{children}</p>;

export const Busy = ({ children }: Children) => <span class="htmx-indicator muted">{children}</span>;

// ---------- Forms ----------

export const Field = ({ label, id, help, note, value, type = "text", rows, mono, options, placeholder }: {
  label: string;
  id: string;
  help?: string;
  /** Muted text after the label. */
  note?: string;
  value?: string;
  type?: string;
  /** Renders a textarea. */
  rows?: number;
  mono?: boolean;
  /** Renders a select. */
  options?: string[];
  placeholder?: string;
}) => (
  <div class="field">
    <label class="field-label" for={id}>
      {label}
      {note ? <span class="field-note"> · {note}</span> : null}
    </label>
    {options ? (
      <select class="input" id={id} name={id}>
        {options.map((o) => <option selected={o === value}>{o}</option>)}
      </select>
    ) : rows ? (
      <textarea class={mono ? "input mono" : "input"} id={id} name={id} rows={rows} placeholder={placeholder}>{value}</textarea>
    ) : (
      <input class="input" id={id} name={id} type={type} value={value} placeholder={placeholder} />
    )}
    {help ? <p class="field-help">{help}</p> : null}
  </div>
);

export const Checks = ({ legend, items }: { legend: string; items: string[] }) => (
  <fieldset class="checks">
    <legend>{legend}</legend>
    {items.map((label) => (
      <label class="check">
        <input type="checkbox" checked /> {label}
      </label>
    ))}
  </fieldset>
);

/** A card that is a form: title, fields (use `form-grid` to pair them), actions. */
export const FormCard = ({ title, submit = "Save", cancel, children }: Children & { title?: string; submit?: string; cancel?: boolean }) => (
  <form class="card-pad">
    {title ? <h2 class="section-title">{title}</h2> : null}
    {children}
    <div class="actions">
      <button type="submit" class="btn">{submit}</button>
      {cancel ? <button type="button" class="btn-ghost">Cancel</button> : null}
    </div>
  </form>
);

/** Settings: one bordered group of model fields. */
export const ModelGroup = ({ title, children }: Children & { title: string }) => (
  <fieldset class="m-0 flex flex-col gap-3 rounded-card border border-line border-solid p-4">
    <legend class="px-2 font-semibold text-base text-ink">{title}</legend>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1fr_1fr]">{children}</div>
  </fieldset>
);

export const LoginCard = ({ error }: { error?: string }) => (
  <div class="card-pad mx-auto w-full max-w-sm">
    <h1 class="section-title">Sign in</h1>
    {error ? <ErrorBox message={error} /> : null}
    <form class="form">
      <Field label="Password" id="password" type="password" />
      <button type="submit" class="btn">Sign in</button>
    </form>
  </div>
);

// ---------- Data ----------

export const Table = ({ head, children }: Children & { head: string[] }) => (
  <div class="table-wrap">
    <table class="table">
      <thead>
        <tr>{head.map((h) => <th>{h}</th>)}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

/** Row action. `danger` paints it red, `copied` is the state after a copy. */
export const IconButton = ({ icon, label, danger, copied }: { icon: IconName; label: string; danger?: boolean; copied?: boolean }) => (
  <button type="button" class={`icon-btn${danger ? " icon-btn-danger" : ""}${copied ? " is-copied" : ""}`} aria-label={label} title={label}>
    <Icon name={icon} />
  </button>
);

/** Borderless icon button, for career rows and the resume list. */
export const PlainIconButton = ({ icon, label, danger, disabled }: { icon: IconName; label: string; danger?: boolean; disabled?: boolean }) => (
  <button type="button" class={danger ? "career-icon career-danger" : "career-icon"} aria-label={label} title={label} disabled={disabled}>
    <Icon name={icon} />
  </button>
);

export const Stats = ({ items }: { items: [label: string, value: number][] }) => (
  <dl class="stats">
    {items.map(([label, value]) => (
      <div class="stat">
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

/** MCP token metadata. */
export const Definitions = ({ items }: { items: [term: string, value: string][] }) => (
  <dl class="m-0 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
    {items.map(([term, value]) => (
      <>
        <dt class="field-label">{term}</dt>
        <dd class="m-0 mono">{value}</dd>
      </>
    ))}
  </dl>
);

export const CodeBlock = ({ children }: Children) => <pre class="code-block">{children}</pre>;

export const Disclosure = ({ summary, children }: Children & { summary: string }) => (
  <details class="disclosure">
    <summary>{summary}</summary>
    {children}
  </details>
);

// ---------- Scores, badges, tags ----------

/** Score Band colour: 80 and up, 60 to 79, below 60. */
export const tone = (score: number) => (score >= 80 ? "success" : score >= 60 ? "warning" : "danger");

export const Badge = ({ tone: t, children }: Children & { tone?: "success" | "warning" | "danger" | "neutral" }) => (
  <span class={t ? `badge badge-${t}` : "badge"}>{children}</span>
);

export const Tags = ({ words, brand }: { words: string[]; brand?: boolean }) => (
  <span class="tags">
    {words.map((w) => <span class={brand ? "tag tag-brand" : "tag"}>{w}</span>)}
  </span>
);

/** The resume list's score bar. Always the success colour. */
export const ScoreBar = ({ score }: { score: number | null }) =>
  score === null ? (
    <span class="muted">—</span>
  ) : (
    <span class="score">
      <span class="score-track" aria-hidden="true">
        <span class="score-fill" style={`width: ${score}%`} />
      </span>
      <span class="score-value">{score}%</span>
    </span>
  );

const RING = 2 * Math.PI * 31;

export const ScoreRing = ({ score }: { score: number | null }) => (
  <a class={score === null ? "score-ring" : `score-ring tone-${tone(score)}`} href="#" aria-label="Fit Score">
    <svg class="score-ring-svg" viewBox="0 0 72 72" aria-hidden="true">
      <circle class="score-ring-track" cx="36" cy="36" r="31" />
      {score === null ? null : (
        <circle class="score-ring-fill" cx="36" cy="36" r="31" stroke-dasharray={`${(score / 100) * RING} ${RING}`} transform="rotate(-90 36 36)" />
      )}
    </svg>
    <span class={score === null ? "score-ring-value muted" : "score-ring-value"}>{score ?? "—"}</span>
  </a>
);

export const Meter = ({ percent }: { percent: number }) => (
  <span class="meter" aria-hidden="true">
    <span class={`meter-fill tone-${tone(percent)}`} style={`width: ${percent}%`} />
  </span>
);

// ---------- Career cards (Profile and resume editor) ----------

export const CareerToolbar = () => (
  <div class="career-toolbar">
    <h2 class="section-title">Career library</h2>
    <div class="actions">
      <button type="button" class="btn-ghost btn-sm">Edit as markdown</button>
      <button type="button" class="btn-ghost btn-sm">Import from text</button>
      <a class="btn-ghost btn-sm" href="#">Print</a>
    </div>
  </div>
);

export const CareerCards = ({ children }: Children) => <div class="career-cards">{children}</div>;

export const CareerCard = ({ title, count, add, children }: Children & { title: string; count?: number; add: string }) => (
  <section class="career-card">
    <header class="career-head">
      <h2 class="career-title">
        {title}
        {count ? <span class="badge">{count}</span> : null}
      </h2>
      <button type="button" class="career-add">+ {add}</button>
    </header>
    {children ?? <p class="career-empty">Nothing here yet.</p>}
  </section>
);

export const CareerRows = ({ children }: Children) => <ul class="career-rows">{children}</ul>;

export const CareerRow = ({ title, meta, first, last, leftOut }: { title: string; meta?: string; first?: boolean; last?: boolean; leftOut?: boolean }) => (
  <li class="career-row">
    <div class="career-row-text">
      <span class="career-row-title">{title}</span>
      {meta ? <span class="career-row-meta">{meta}</span> : null}
    </div>
    <div class="career-row-controls">
      {leftOut ? (
        <button type="button" class="career-add">Add back</button>
      ) : (
        <>
          <PlainIconButton icon="up" label="Move up" disabled={first} />
          <PlainIconButton icon="down" label="Move down" disabled={last} />
          <PlainIconButton icon="edit" label="Edit" />
          <PlainIconButton icon="remove" label="Delete" danger />
        </>
      )}
    </div>
  </li>
);

export const CareerFormActions = ({ submit = "Save", busy }: { submit?: string; busy?: string }) => (
  <div class="career-actions career-wide">
    {busy ? <Busy>{busy}</Busy> : null}
    <button type="button" class="career-cancel">Cancel</button>
    <button type="submit" class="btn">{submit}</button>
  </div>
);

/** Add or edit a career item, inside its card. Month and year fields take half the width. */
export const CareerItemForm = () => (
  <form class="career-form">
    <div class="field career-wide">
      <label class="field-label" for="f-title">Title</label>
      <input class="input" id="f-title" type="text" />
    </div>
    <Field label="Start month" id="f-startMonth" options={["Month", "January"]} />
    <Field label="Start year" id="f-startYear" />
    <label class="check career-wide career-ongoing">
      <input type="checkbox" /> I currently work here
    </label>
    <CareerFormActions />
  </form>
);

// ---------- Resume editor ----------

export const ResumeHead = ({ title, company, score, band }: { title: string; company: string; score: number; band: string }) => (
  <header class="resume-head">
    <div class="resume-head-main">
      <ScoreRing score={score} />
      <div class="page-header-text">
        <span class="eyebrow">Tailored resume</span>
        <h1 class="page-title resume-title">{title}</h1>
        <p class="resume-head-meta">
          <strong>{company}</strong>
          <span>Recruiter: Sample</span>
          <a href="#">Job posting ↗</a>
          <Badge tone={tone(score)}>{band}</Badge>
        </p>
      </div>
    </div>
    <div class="resume-head-actions">
      <div class="actions">
        <a class="btn-ghost" href="#">Print</a>
        <a class="btn-ghost" href="#">Download .md</a>
        <button type="button" class="btn">Regenerate</button>
      </div>
      <span class="generate-meta">
        <span class="generate-indicator htmx-indicator muted">Generating…</span>
        <span class="generate-meta-idle">Updated 2026-01-01 · model-name</span>
      </span>
    </div>
  </header>
);

/** Resume tab: the document left, the rail right. */
export const ResumeLayout = ({ children, rail }: Children & { rail: Child }) => (
  <div class="resume-layout">
    <div class="resume-main">{children}</div>
    <aside class="resume-rail">{rail}</aside>
  </div>
);

export const HeaderCard = () => (
  <article class="career-card resume-header-card">
    <header class="career-head">
      <h2 class="career-title">Header</h2>
      <a class="career-add" href="#">Choose fields</a>
    </header>
    <p class="resume-header-fields">
      Full name · Email<span class="muted"> · added when printed, never sent to the model</span>
    </p>
    <form class="resume-header-form">
      <Field label="Headline" id="header-headline" />
      <Field label="Summary" id="header-summary" rows={5} />
      <div class="career-actions">
        <button type="submit" class="btn">Save</button>
      </div>
    </form>
  </article>
);

export const CoverageCard = ({ covered, total, uncovered, rail }: { covered: number; total: number; uncovered: { requirement: string; keywords: string[] }[]; rail?: boolean }) => {
  const percent = Math.round((covered / total) * 100);
  return (
    <article class={rail ? "card-pad rail-card" : "card-pad"}>
      <div class="card-head">
        <h2 class={rail ? "card-title" : "section-title"}>Keyword coverage</h2>
        <span class="card-figure">{covered} / {total}</span>
      </div>
      <Meter percent={percent} />
      <p class="muted m-0">{covered} of {total} must-haves ({percent}%) appear in the resume.</p>
      <div class="rail-list">
        <span class="field-label">Not covered</span>
        <ul class="uncovered">
          {uncovered.map((u) => (
            <li>
              <span>{u.requirement}</span>
              <Tags words={u.keywords} />
            </li>
          ))}
        </ul>
        {rail ? <a class="text-link" href="#">Answer the clarifying questions →</a> : null}
      </div>
    </article>
  );
};

export const LeftOutCard = ({ rows }: { rows: { title: string; meta: string }[] }) => (
  <article class="card-pad rail-card">
    <div class="card-head">
      <h2 class="card-title">Left out</h2>
      <span class="muted text-sm">{rows.length} items</span>
    </div>
    <ul class="left-out-rows">
      {rows.map((row) => (
        <li class="left-out-row">
          <span class="career-row-text">
            <span class="left-out-title">{row.title}</span>
            <span class="muted text-sm">{row.meta}</span>
          </span>
          <button type="button" class="career-add">Add back</button>
        </li>
      ))}
    </ul>
  </article>
);

export const NoDocument = () => (
  <div class="card-pad no-document-card">
    <h2 class="card-title">Not generated yet</h2>
    <p class="muted m-0">Generate analyses the job first, then asks a few clarifying questions.</p>
    <div class="actions">
      <button type="button" class="btn">Generate</button>
      <a class="btn-ghost" href="#">Answer questions</a>
    </div>
  </div>
);

/** Fit & gaps tab. */
export const FitGrid = ({ score, band, rationale, missing, children }: Children & { score: number; band: string; rationale: string; missing: string[] }) => (
  <div class="fit-grid">
    <article class="card-pad fit-score">
      <h2 class="section-title">Why this score</h2>
      <p class="fit-score-line m-0">
        <strong class={`fit-score-value tone-${tone(score)}`}>{score}</strong>
        <Badge tone={tone(score)}>{band}</Badge>
      </p>
      <p class="fit-rationale m-0">{rationale}</p>
    </article>
    <article class="card-pad">
      <h2 class="section-title">Missing skills</h2>
      <p class="tags m-0">
        {missing.map((skill) => <Badge tone="warning">{skill}</Badge>)}
      </p>
    </article>
    {children}
    <article class="card-pad">
      <h2 class="section-title">What was left out</h2>
      <ul class="omissions">
        <li>
          <strong>Early project</strong>
          <span class="muted"> Not related to the role.</span>
        </li>
      </ul>
    </article>
  </div>
);

/** Job analysis tab: facts, requirements table with its filter, keyword groups. */
export const JobAnalysis = () => (
  <div class="tab-stack">
    <p class="tab-lead">Read as <strong>Senior Software Engineer</strong></p>
    <dl class="facts">
      <div class="fact">
        <dt>Company</dt>
        <dd>Acme</dd>
      </div>
      <div class="fact">
        <dt>Industry</dt>
        <dd>Logistics</dd>
      </div>
    </dl>
    <div class="card req-card">
      <div class="req-head">
        <h2 class="card-title">Requirements</h2>
        <nav class="seg-group" aria-label="Filter requirements">
          <a class="seg" href="#" aria-current="true">All 2</a>
          <a class="seg" href="#">Must-have 1</a>
          <a class="seg" href="#">Nice-to-have 1</a>
        </nav>
      </div>
      <div class="table-scroll">
        <table class="table req-table">
          <thead>
            <tr><th>Requirement</th><th>Status</th><th>Evidence</th><th>Keywords</th></tr>
          </thead>
          <tbody>
            <tr>
              <td class="req-name">
                <strong>Distributed systems</strong>
                <span class="req-priority">Must-have</span>
              </td>
              <td><Badge tone="success">Match</Badge></td>
              <td class="req-evidence">
                <span>Ran a sharded queue.</span>
                <span class="muted">From: Engineer at Acme</span>
              </td>
              <td><Tags words={["Kafka"]} /></td>
            </tr>
            <tr>
              <td class="req-name">
                <strong>Go</strong>
                <span class="req-priority">Nice-to-have</span>
              </td>
              <td><Badge tone="neutral">No evidence</Badge></td>
              <td class="req-evidence"><span>Nothing mentions Go.</span></td>
              <td><span class="muted">None</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <div class="card-pad keyword-groups">
      <div class="keyword-group">
        <h3 class="field-label">Technical keywords</h3>
        <Tags words={["TypeScript", "Postgres"]} brand />
      </div>
    </div>
    <div class="actions">
      <button type="button" class="btn-ghost">Re-analyze</button>
      <span class="analyze-indicator htmx-indicator muted">Analyzing…</span>
      <span class="muted text-sm">Clears your answers to the current questions.</span>
    </div>
  </div>
);

export const Question = ({ text, answer = "" }: { text: string; answer?: string }) => (
  <div class="card-pad question">
    <div class="question-head">
      <label class="field-label question-text">{text}</label>
      <Badge tone={answer ? "success" : "neutral"}>{answer ? "Answered" : "Open"}</Badge>
    </div>
    <textarea class="input" rows={3} maxlength={500} placeholder="Your answer (max 500 characters)">{answer}</textarea>
    <span class="char-count">{answer.length} / 500</span>
  </div>
);

export const Questions = ({ children }: Children) => <form class="tab-stack questions">{children}</form>;

/** Floats at the bottom while the Job details form differs from the saved state. */
export const SaveBar = () => (
  <section class="save-bar" aria-label="Unsaved changes">
    <span>Unsaved changes</span>
    <button type="reset" class="save-bar-discard">Discard</button>
    <button type="button" class="save-bar-save">Save</button>
  </section>
);

/** Job details tab: two columns of cards in one form, plus the save bar. */
export const JobDetails = () => (
  <form class="details-grid">
    <div class="card-pad">
      <h2 class="card-title">Job</h2>
      <div class="form-grid">
        <Field label="Company" id="d-company" />
        <Field label="Recruiter name" id="d-recruiter" />
      </div>
      <Field label="Notes" id="d-notes" note="private, never sent to the model" rows={4} />
      <h2 class="card-title">Generation</h2>
      <Field label="Custom instructions" id="d-instructions" rows={4} help="Tone, emphasis and length for the next generation." />
      <Checks legend="Personal header" items={["Email", "Phone"]} />
    </div>
    <div class="card-pad">
      <div class="card-head">
        <h2 class="card-title">Job Description</h2>
        <span class="char-count">0 / 2000 characters</span>
      </div>
      <Field label="Short Job Description" id="d-short" note="given to Recruiter Chats; the next generation replaces it" rows={12} />
      <Disclosure summary="Job Description (original, read-only)">
        <pre>The posting as pasted.</pre>
      </Disclosure>
    </div>
    <SaveBar />
  </form>
);

// ---------- Chats ----------

/** Stored transcript (messages page). */
export const Transcript = ({ messages }: { messages: { role: "user" | "assistant"; content: string }[] }) => (
  <ol class="transcript">
    {messages.map((m) => (
      <li data-role={m.role}>
        <strong>{m.role === "user" ? "Recruiter" : "Assistant"}</strong> <time>2026-01-01 10:00</time>
        <pre style="white-space: pre-wrap; overflow-wrap: anywhere; margin: 0.25rem 0 0;">{m.content}</pre>
      </li>
    ))}
  </ol>
);

/** The internal test chat page (`/admin/chat/:token`). */
export const ChatLog = () => (
  <div id="log" class="chat-log">
    <div class="msg user">What did you work on last?</div>
    <div class="msg assistant">The Candidate built a queue.</div>
  </div>
);

export const TestPanel = () => (
  <aside class="test-panel">
    <div class="test-head">
      <h2 class="test-title">Test the assistant</h2>
      <span class="test-tag">Draft</span>
    </div>
    <div class="test-log">
      <div class="test-msg user">Available in March?</div>
      <div class="test-msg assistant">Yes.</div>
    </div>
    <form class="test-form">
      <input class="input" placeholder="Ask like a recruiter..." aria-label="Question" />
      <button type="submit" class="btn">Ask</button>
    </form>
  </aside>
);

/** Shown after a chat is created. */
export const CreatedBanner = ({ url }: { url: string }) => (
  <div class="flex flex-wrap items-center gap-3 rounded-control bg-primary-soft px-4 py-3 text-sm">
    <span>Recruiter Link for Sample: <code>{url}</code></span>
    <button type="button" class="btn-ghost btn-sm">Copy</button>
  </div>
);

/** Chats page: list on top; form left, test panel and stats right. */
export const ChatsLayout = ({ list, form, side }: { list: Child; form: Child; side: Child }) => (
  <>
    <div class="chats-list">{list}</div>
    <div class="chats-split">
      <div class="chats-main">{form}</div>
      <div class="chats-side">{side}</div>
    </div>
  </>
);

// ---------- Gallery ----------

export const Gallery = () => (
  <Layout title="Design system" section="resumes">
    <BackLink href="#">Resumes</BackLink>
    <PageHeader eyebrow="Gallery" title="Components" sub="Every component with sample data.">
      <button type="button" class="btn">Primary</button>
      <button type="button" class="btn-ghost">Ghost</button>
      <button type="button" class="btn-ghost btn-sm">Small</button>
      <button type="button" class="btn-ghost btn-sm btn-danger">Delete</button>
    </PageHeader>
    <Tabs active={0} tabs={[{ label: "Career content" }, { label: "AI behaviour" }]} />
    <ErrorBox message="Something went wrong" />
    <Status>Saved</Status>
    <EmptyState>No tailored resumes yet</EmptyState>
    <ResumeHead title="Senior Software Engineer" company="Acme" score={72} band="Good fit" />
    <Tabs resume active={0} tabs={[{ label: "Resume" }, { label: "Fit & gaps" }, { label: "Questions", chip: "1/3", open: true }]} />
    <ResumeLayout
      rail={
        <>
          <CoverageCard rail covered={3} total={4} uncovered={[{ requirement: "Go", keywords: ["Go"] }]} />
          <LeftOutCard rows={[{ title: "Intern", meta: "Experience · 2012" }]} />
        </>
      }
    >
      <CareerCards>
        <CareerToolbar />
        <HeaderCard />
        <CareerCard title="Experience" count={2} add="Add experience">
          <CareerRows>
            <CareerRow title="Engineer at Acme" meta="2020 – Present" first />
            <CareerRow title="Developer at Initech" meta="2016 – 2020" last />
          </CareerRows>
          <CareerItemForm />
          <Disclosure summary="Left out (1)">
            <CareerRows>
              <CareerRow title="Intern" leftOut />
            </CareerRows>
          </Disclosure>
        </CareerCard>
        <CareerCard title="Education" add="Add education" />
      </CareerCards>
    </ResumeLayout>
    <NoDocument />
    <FitGrid score={72} band="Good fit" rationale="Most must-haves are evidenced." missing={["Go"]} />
    <TabPanel>
      <JobAnalysis />
      <p class="muted req-empty">No requirements found in this posting.</p>
      <Badge tone="danger">Weak fit</Badge>
    </TabPanel>
    <Questions>
      <p class="tab-lead muted">Answers are used on the next generation.</p>
      <Question text="Have you used Go in production?" />
      <Question text="How large was the team?" answer="Eight people." />
    </Questions>
    <JobDetails />
    <Table head={["Title", "Company", "Score", ""]}>
      <tr>
        <td><a class="font-semibold" href="#">Senior Engineer</a></td>
        <td class="muted">Acme</td>
        <td><ScoreBar score={72} /></td>
        <td><PlainIconButton icon="remove" label="Delete" danger /></td>
      </tr>
      <tr>
        <td><code>EMAIL</code></td>
        <td class="mono">3/10</td>
        <td><ScoreBar score={null} /></td>
        <td>
          <div class="actions justify-end">
            <IconButton icon="messages" label="Messages" />
            <IconButton icon="edit" label="Edit" />
            <IconButton icon="link" label="Copied" copied />
            <IconButton icon="revoke" label="Revoke" />
            <IconButton icon="reset" label="Reset" />
            <IconButton icon="remove" label="Delete" danger />
          </div>
        </td>
      </tr>
    </Table>
    <ChatsLayout
      list={<Transcript messages={[{ role: "user", content: "Hello" }, { role: "assistant", content: "Hi, ask me anything." }]} />}
      form={
        <FormCard title="New chat" submit="Create">
          <CreatedBanner url="https://example.com/r/token" />
          <Field label="Resume" id="c-resume" options={["Master CV"]} />
          <div class="form-grid">
            <Field label="Recruiter name" id="c-recruiter" />
            <Field label="Expires at" id="c-expires" type="datetime-local" />
          </div>
        </FormCard>
      }
      side={
        <>
          <TestPanel />
          <Stats items={[["Public questions today", 4], ["Active recruiter chats", 2]]} />
        </>
      }
    />
    <ChatLog />
    <FormCard title="Settings">
      <ModelGroup title="Public chat">
        <Field label="Model" id="m" placeholder="provider/model" />
        <Field label="Temperature" id="t" />
        <Field label="Reasoning effort" id="r" options={["Default (low)"]} />
      </ModelGroup>
      <Field label="Career library as markdown" id="md" rows={4} mono />
    </FormCard>
    <section class="card-pad">
      <h2 class="section-title">Access token</h2>
      <Definitions items={[["Created", "2026-01-01 10:00"], ["Last used", "Never"]]} />
      <CodeBlock>claude mcp add curriculum https://example.com/mcp</CodeBlock>
    </section>
    <CareerCards>
      <CareerFormActions submit="Convert" busy="Converting…" />
    </CareerCards>
    <LoginCard error="Wrong password" />
    <ConfirmDialog open message="Delete this item?" ok="Delete" danger />
  </Layout>
);
