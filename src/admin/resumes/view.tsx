import type { Child } from "hono/jsx";
import { formatDate } from "../../lib/timezone.js";
import { type CardView, CareerCards, type FormView, type RowView } from "../career/view.js";
import { Icon } from "../icons.js";
import { Layout, PageHeader } from "../layout.js";
import {
  GenerateButton,
  GenerateIndicator,
  type ReqFilter,
  TAB_IDS,
  type TabId,
  TabLink,
  tabHref,
} from "./actions.js";
import { type AnalysisView, JobAnalysisPanel, NoAnalysis } from "./analysis-view.js";
import { ApplicationSection, type ApplicationSectionProps } from "./application-view.js";
import { answersLine, fillConfirm, regenerateTemplate } from "./confirm-text.js";
import { JobDetailsPanel } from "./details-view.js";
import { answeredCount, QuestionsPanel, type QuestionView } from "./questions-view.js";

export { REANALYZE_CONFIRM } from "./actions.js";

/** The slice of a tailored resume the pages show. */
export interface ResumeView {
  id: string;
  title: string;
  company: string | null;
  model: string | null;
  updatedAt: Date;
  jobDescription: string;
  /** The Short Job Description; null until the first successful generation. */
  jobDescriptionShort: string | null;
  customInstructions: string;
  jobLink: string;
  recruiterName: string;
  notes: string;
  headerFields: string[] | null;
  /** The header of the Resume Document; null when not generated yet or when the stored value is invalid. */
  document: { headline: string; summary: string } | null;
  /** The stored document failed its schema. */
  invalid: boolean;
  /** The last assessment's score (0-100); null or absent when not assessed yet. */
  score?: number | null;
  /** The most recent Application Update's status and date; null or absent when none exist. */
  currentStatus?: { name: string; occurredAt: Date } | null;
}

/** The last generation's assessment, with the band label already resolved by the route. */
export interface AssessmentView {
  score: number;
  band: string;
  rationale: string;
  missingSkills: string[];
  omissions: { what: string; reason: string }[];
}

/** Keyword Coverage of the current document; `percent` is null when no must-have is evidenced. */
export interface CoverageView {
  evidenced: number;
  covered: number;
  percent: number | null;
  uncovered: { requirement: string; keywords: string[] }[];
}

export const NOT_GENERATED = "Not generated yet";
export const INVALID_DOCUMENT = "This resume's stored data is invalid; generate it again";

export interface HeaderOption {
  key: string;
  label: string;
}

const day = (d: Date, timezone = "UTC") => formatDate(d, timezone);

/** A rounded track filled to the score, then the score as a percentage; a muted dash when not assessed. */
export const ScoreBar = ({ score }: { score: number | null | undefined }) => {
  if (score === null || score === undefined) {
    return (
      <span class="muted">
        <span aria-hidden="true">—</span>
        <span class="sr-only">Not assessed</span>
      </span>
    );
  }
  const pct = Math.max(0, Math.min(100, Math.round(score)));
  return (
    <span class="score">
      <span class="score-track" aria-hidden="true">
        <span class="score-fill" style={`width: ${pct}%`} />
      </span>
      <span class="score-value">
        {pct}%<span class="sr-only"> match score</span>
      </span>
    </span>
  );
};

const ResumeRow = ({
  basePath,
  resume,
  timezone = "UTC",
}: {
  basePath: string;
  resume: ResumeView;
  timezone?: string;
}) => {
  const url = `${basePath}/admin/resumes/${resume.id}`;
  return (
    <tr>
      <td>
        <a class="font-semibold" href={url}>
          {resume.title}
        </a>
      </td>
      <td data-label="Company">{resume.company ?? ""}</td>
      <td data-label="Recruiter">{resume.recruiterName}</td>
      <td data-label="Updated" class="muted">
        {day(resume.updatedAt, timezone)}
      </td>
      <td data-label="Status">
        {resume.currentStatus ? (
          <span>
            <span class="font-medium">{resume.currentStatus.name}</span>{" "}
            <span class="mono muted text-sm">{day(resume.currentStatus.occurredAt, timezone)}</span>
          </span>
        ) : (
          <span class="muted">
            <span aria-hidden="true">—</span>
            <span class="sr-only">No status</span>
          </span>
        )}
      </td>
      <td data-label="Score">
        <ScoreBar score={resume.score} />
      </td>
      <td>
        <button
          type="button"
          class="career-icon career-danger"
          aria-label={`Delete ${resume.title}`}
          title="Delete"
          hx-delete={url}
          hx-confirm={`Delete ${resume.title}?`}
          hx-target="closest tr"
          hx-swap="outerHTML"
        >
          <Icon name="remove" />
        </button>
      </td>
    </tr>
  );
};

export const ResumesPage = ({
  basePath,
  faviconUrl,
  resumes,
  options,
  timezone = "UTC",
}: {
  basePath: string;
  faviconUrl?: string;
  resumes: ResumeView[];
  options: HeaderOption[];
  timezone?: string;
}) => (
  <Layout title="Resumes" basePath={basePath} faviconUrl={faviconUrl} section="resumes">
    <PageHeader
      eyebrow="Resumes"
      title="Tailored resumes"
      sub="One resume per job description, generated from your career library."
    />
    {resumes.length === 0 ? (
      <p class="empty-state">No tailored resumes yet</p>
    ) : (
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Company</th>
              <th>Recruiter</th>
              <th>Updated</th>
              <th>Status</th>
              <th>Score</th>
              <th>
                <span class="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {resumes.map((resume) => (
              <ResumeRow basePath={basePath} resume={resume} timezone={timezone} />
            ))}
          </tbody>
        </table>
      </div>
    )}
    {/* SPEC_DEVIATION: busy state uses hx-boost + hx-disabled-elt instead of an inline onsubmit.
        Reason: the admin CSP (script-src 'self') blocks inline handlers. */}
    <script src={`${basePath}/admin/resumes/editor.js`} />
    <form
      class="card-pad"
      method="post"
      action={`${basePath}/admin/resumes`}
      hx-boost="true"
      hx-disabled-elt="find button[type=submit]"
      hx-indicator="#create-indicator"
    >
      <h2 class="section-title">New resume</h2>
      <div class="form-grid">
        <div class="field">
          <label class="field-label" for="title">
            Title
          </label>
          <input class="input" id="title" type="text" name="title" required />
        </div>
        <div class="field">
          <label class="field-label" for="company">
            Company
          </label>
          <input class="input" id="company" type="text" name="company" />
        </div>
        <div class="field">
          <label class="field-label" for="jobLink">
            Job link
          </label>
          <input class="input" id="jobLink" type="url" name="jobLink" />
        </div>
        <div class="field">
          <label class="field-label" for="recruiterName">
            Recruiter name
          </label>
          <input class="input" id="recruiterName" type="text" name="recruiterName" />
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="notes">
          Notes
        </label>
        <textarea class="input" id="notes" name="notes" rows={4} />
      </div>
      <div class="field">
        <label class="field-label" for="jobDescription">
          Job Description
        </label>
        <textarea class="input" id="jobDescription" name="jobDescription" rows={12} required />
      </div>
      <div class="field">
        <label class="field-label" for="customInstructions">
          Custom instructions
        </label>
        <textarea class="input" id="customInstructions" name="customInstructions" rows={4} />
      </div>
      {options.length > 0 && (
        <fieldset class="checks">
          <legend>Personal header</legend>
          <input type="hidden" name="headerFieldsPosted" value="1" />
          {options.map((o) => (
            <label class="check">
              <input type="checkbox" name="headerFields" value={o.key} checked /> {o.label}{" "}
            </label>
          ))}
        </fieldset>
      )}
      <div class="actions">
        <button type="submit" class="btn">
          Create
        </button>{" "}
        <span id="create-indicator" class="htmx-indicator muted">
          Generating…
        </span>
      </div>
      <p id="editor-status" class="status" role="status" />
    </form>
  </Layout>
);

/** The status colour of a score or a percentage, on the Score Bands' boundaries. */
const tone = (score: number) => (score >= 80 ? "success" : score >= 60 ? "warning" : "danger");

const RING_R = 31;
const RING_C = 2 * Math.PI * RING_R;

/** The Fit Score as a ring; links to the Fit & gaps tab. A dash while not assessed. */
const ScoreRing = ({ url, assessment }: { url: string; assessment: AssessmentView | null }) => {
  if (!assessment) {
    return (
      <TabLink url={url} tab="fit" class="score-ring" label="Not assessed yet. Open fit and gaps">
        <svg class="score-ring-svg" viewBox="0 0 72 72" aria-hidden="true">
          <circle class="score-ring-track" cx="36" cy="36" r={RING_R} />
        </svg>
        <span class="score-ring-value muted" aria-hidden="true">
          —
        </span>
      </TabLink>
    );
  }
  const pct = Math.max(0, Math.min(100, Math.round(assessment.score)));
  const dash = ((pct / 100) * RING_C).toFixed(1);
  return (
    <TabLink
      url={url}
      tab="fit"
      class={`score-ring tone-${tone(pct)}`}
      label={`Fit Score ${pct}, ${assessment.band}. Open fit and gaps`}
    >
      <svg class="score-ring-svg" viewBox="0 0 72 72" aria-hidden="true">
        <circle class="score-ring-track" cx="36" cy="36" r={RING_R} />
        <circle
          class="score-ring-fill"
          cx="36"
          cy="36"
          r={RING_R}
          stroke-dasharray={`${dash} ${RING_C.toFixed(1)}`}
          transform="rotate(-90 36 36)"
        />
      </svg>
      <span class="score-ring-value" aria-hidden="true">
        {pct}
      </span>
    </TabLink>
  );
};

const ResumeHeader = ({
  url,
  resume,
  assessment,
  ask,
  timezone = "UTC",
}: {
  url: string;
  resume: ResumeView;
  assessment: AssessmentView | null;
  ask: Ask;
  timezone?: string;
}) => {
  const hasDocument = resume.document !== null;
  return (
    <header class="resume-head">
      <div class="resume-head-main">
        <ScoreRing url={url} assessment={assessment} />
        <div class="page-header-text">
          <span class="eyebrow">Tailored resume</span>
          <h1 class="page-title resume-title">{resume.title}</h1>
          <p class="resume-head-meta">
            {resume.company ? <strong>{resume.company}</strong> : null}
            {resume.recruiterName ? <span>Recruiter: {resume.recruiterName}</span> : null}
            {resume.jobLink ? (
              <a href={resume.jobLink} target="_blank" rel="noopener noreferrer">
                Job posting ↗
              </a>
            ) : null}
            {assessment ? (
              <span class={`badge badge-${tone(assessment.score)}`}>{assessment.band}</span>
            ) : null}
          </p>
        </div>
      </div>
      <div class="resume-head-actions">
        <div class="actions">
          {hasDocument ? (
            <>
              <a class="btn-ghost" href={`${url}/print`} target="_blank" rel="noopener">
                Print
              </a>
              <a class="btn-ghost" href={`${url}/download.md`}>
                Download .md
              </a>
            </>
          ) : null}
          <GenerateButton
            url={url}
            label={hasDocument ? "Regenerate" : "Generate"}
            confirm={hasDocument ? ask.question : undefined}
            confirmTemplate={ask.template}
          />
        </div>
        <span class="generate-meta">
          <GenerateIndicator />
          <span class="generate-meta-idle">
            {hasDocument
              ? `Updated ${day(resume.updatedAt, timezone)}${resume.model ? ` · ${resume.model}` : ""}`
              : "Not generated yet"}
          </span>
        </span>
      </div>
    </header>
  );
};

/** The regenerate question: as asked now, and the template editor.js refills while typing. */
interface Ask {
  question: string;
  template: string;
}

const TAB_LABELS: Record<TabId, string> = {
  resume: "Resume",
  fit: "Fit & gaps",
  analysis: "Job analysis",
  questions: "Questions",
  details: "Job details",
  application: "Application",
};

const Tabs = ({
  url,
  tab,
  questions,
}: {
  url: string;
  tab: TabId;
  questions: QuestionView[] | null;
}) => {
  const answered = questions ? answeredCount(questions) : 0;
  return (
    <div class="tabs resume-tabs" role="tablist" aria-label="Resume sections">
      {TAB_IDS.map((id) => (
        <a
          class="tab"
          role="tab"
          id={`tab-${id}`}
          href={tabHref(url, id)}
          aria-controls={`panel-${id}`}
          aria-selected={id === tab ? "true" : "false"}
          tabindex={id === tab ? 0 : -1}
          data-tab={id}
        >
          {TAB_LABELS[id]}
          {id === "questions" && questions && questions.length > 0 ? (
            <span
              class={answered < questions.length ? "badge badge-warning" : "badge"}
              data-questions-chip
            >
              {answered}/{questions.length}
              <span class="sr-only"> answered</span>
            </span>
          ) : null}
        </a>
      ))}
    </div>
  );
};

const Panel = ({ id, tab, children }: { id: TabId; tab: TabId; children: Child }) => (
  <div
    class="tab-panel"
    role="tabpanel"
    id={`panel-${id}`}
    aria-labelledby={`tab-${id}`}
    tabindex={0}
    hidden={id !== tab}
  >
    {children}
  </div>
);

/** The headline and summary of the Resume Document, always open, with the Personal Header line. */
const HeaderCard = ({
  url,
  fullName,
  fields,
  headline,
  summary,
  error,
}: {
  url: string;
  fullName: string;
  /** Labels of the Personal Info Fields printed in the Personal Header. */
  fields: string[];
  headline: string;
  summary: string;
  error?: string;
}) => {
  const printed = [fullName, ...fields].filter(Boolean);
  return (
    <article class="career-card resume-header-card" aria-labelledby="resume-header-title">
      <header class="career-head">
        <h2 id="resume-header-title" class="career-title">
          Header
        </h2>
        <TabLink url={url} tab="details" class="career-add">
          Choose fields
        </TabLink>
      </header>
      <p class="resume-header-fields">
        {printed.length > 0 ? printed.join(" · ") : "No personal fields"}
        <span class="muted"> · added when printed, never sent to the model</span>
      </p>
      <form class="resume-header-form" hx-put={`${url}/header`}>
        <div class="field">
          <label class="field-label" for="header-headline">
            Headline
          </label>
          <input class="input" id="header-headline" type="text" name="headline" value={headline} />
        </div>
        <div class="field">
          <label class="field-label" for="header-summary">
            Summary
          </label>
          <textarea class="input" id="header-summary" name="summary" rows={5}>
            {summary}
          </textarea>
        </div>
        {error ? (
          <div class="error" role="alert" data-toast="error">
            {error}
          </div>
        ) : null}
        <div class="career-actions">
          <button type="submit" class="btn">
            Save
          </button>
        </div>
      </form>
    </article>
  );
};

const Meter = ({ percent }: { percent: number }) => (
  <span class="meter" aria-hidden="true">
    <span class={`meter-fill tone-${tone(percent)}`} style={`width: ${percent}%`} />
  </span>
);

/** Keyword Coverage of the current document: meter, count and the uncovered must-haves. */
const CoverageCard = ({
  url,
  coverage,
  rail,
}: {
  url: string;
  coverage: CoverageView | null;
  /** The resume tab's rail: compact, with a link to the questions. */
  rail?: boolean;
}) => (
  <article
    class={rail ? "card-pad rail-card" : "card-pad"}
    id={rail ? "keyword-coverage" : undefined}
  >
    <div class="card-head">
      <h2 class={rail ? "card-title" : "section-title"}>Keyword coverage</h2>
      {coverage && coverage.percent !== null ? (
        <span class="card-figure">
          {coverage.covered} / {coverage.evidenced}
        </span>
      ) : null}
    </div>
    {coverage === null ? (
      <p class="muted m-0">
        Coverage needs a Job Analysis and a generated resume.{" "}
        <TabLink url={url} tab="analysis">
          Job analysis →
        </TabLink>
      </p>
    ) : coverage.percent === null ? (
      <p class="muted m-0">No evidenced must-haves</p>
    ) : (
      <>
        <Meter percent={coverage.percent} />
        <p class="muted m-0">
          {coverage.covered} of {coverage.evidenced} must-haves ({coverage.percent}%) appear in the
          resume.
        </p>
      </>
    )}
    {coverage && coverage.uncovered.length > 0 ? (
      <div class="rail-list">
        <span class="field-label">Not covered</span>
        <ul class="uncovered">
          {coverage.uncovered.map((u) => (
            <li>
              <span>{u.requirement}</span>
              <span class="tags">
                {u.keywords.map((k) => (
                  <span class="tag">{k}</span>
                ))}
              </span>
            </li>
          ))}
        </ul>
        {rail ? (
          <TabLink url={url} tab="questions">
            Answer the clarifying questions →
          </TabLink>
        ) : null}
      </div>
    ) : null}
  </article>
);

interface LeftOutRow extends RowView {
  section: string;
}

const leftOutRows = (cards: CardView[]): LeftOutRow[] =>
  cards.flatMap((card) => (card.leftOut ?? []).map((row) => ({ ...row, section: card.section })));

/** The Left out items of every kind, each with "Add back"; swaps `#career-library`. */
const LeftOutCard = ({ url, cards }: { url: string; cards: CardView[] }) => {
  const rows = leftOutRows(cards);
  return (
    <article class="card-pad rail-card" id="left-out">
      <div class="card-head">
        <h2 class="card-title">Left out</h2>
        <span class="muted text-sm">
          {rows.length} {rows.length === 1 ? "item" : "items"}
        </span>
      </div>
      {rows.length === 0 ? (
        <p class="muted m-0">Every career item is in this resume.</p>
      ) : (
        <ul class="left-out-rows">
          {rows.map((row) => (
            <li class="left-out-row">
              <span class="career-row-text">
                <span class="left-out-title">{row.title}</span>
                <span class="muted text-sm">
                  {[row.section, row.meta].filter(Boolean).join(" · ")}
                </span>
              </span>
              <button
                type="button"
                class="career-add"
                aria-label={`Add back ${row.title}`}
                hx-post={`${url}/left-out/${row.id}`}
                hx-target="#career-library"
                hx-swap="outerHTML"
              >
                Add back
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
};

const MissingSkills = ({ skills }: { skills: string[] }) =>
  skills.length === 0 ? (
    <>
      <p class="m-0">
        <strong>No significant gaps</strong>
      </p>
      <p class="muted m-0">Your career library covers the role's stated requirements.</p>
    </>
  ) : (
    <p class="tags m-0">
      {skills.map((skill) => (
        <span class="badge badge-warning">{skill}</span>
      ))}
    </p>
  );

/**
 * The resume tab's side rail: Keyword Coverage, Left out and Missing skills. Card edits answer
 * it out of band (`oob`), so it moves with `#career-library`.
 */
export const ResumeRail = ({
  url,
  coverage,
  cards,
  assessment,
  oob,
}: {
  url: string;
  coverage: CoverageView | null;
  cards: CardView[];
  assessment: AssessmentView | null;
  oob?: boolean;
}) => (
  <aside
    class="resume-rail"
    id="resume-rail"
    aria-label="Fit summary"
    hx-swap-oob={oob ? "true" : undefined}
  >
    <CoverageCard url={url} coverage={coverage} rail />
    <LeftOutCard url={url} cards={cards} />
    {assessment ? (
      <article class="card-pad rail-card">
        <h2 class="card-title">Missing skills</h2>
        <MissingSkills skills={assessment.missingSkills} />
        <TabLink url={url} tab="fit">
          Why {Math.round(assessment.score)}? →
        </TabLink>
      </article>
    ) : null}
  </aside>
);

/**
 * The Header card and the item cards of a generated resume; the unit every card control swaps.
 * With `oob`, the rail follows out of band so coverage and Left out stay current.
 */
export const ResumeCards = ({
  basePath,
  resume,
  fullName,
  cards,
  form,
  headerError,
  leftOutError,
  coverage = null,
  assessment = null,
  options = [],
  oob,
}: {
  basePath: string;
  resume: ResumeView;
  fullName: string;
  /** One card per kind, empty ones included. */
  cards: CardView[];
  /** Null without a Job Analysis. */
  coverage?: CoverageView | null;
  assessment?: AssessmentView | null;
  options?: HeaderOption[];
  form?: FormView;
  headerError?: string;
  leftOutError?: string;
  oob?: boolean;
}) => {
  const url = `${basePath}/admin/resumes/${resume.id}`;
  if (!resume.document) {
    return (
      <div id="career-library" class="no-document">
        <p class="empty-state">{resume.invalid ? INVALID_DOCUMENT : NOT_GENERATED}</p>
      </div>
    );
  }
  const selected = resume.headerFields;
  const fields = options
    .filter((o) => selected === null || selected.includes(o.key))
    .map((o) => o.label);
  return (
    <>
      <CareerCards cards={cards} url={`${url}/items`} form={form}>
        {leftOutError ? (
          <div class="error" role="alert" data-toast="error">
            {leftOutError}
          </div>
        ) : null}
        <HeaderCard
          url={url}
          fullName={fullName}
          fields={fields}
          headline={resume.document.headline}
          summary={resume.document.summary}
          error={headerError}
        />
      </CareerCards>
      {oob ? (
        <ResumeRail url={url} coverage={coverage} cards={cards} assessment={assessment} oob />
      ) : null}
    </>
  );
};

/** What the Resume tab shows before there is a document: the Generate action, up front. */
const NoDocument = ({
  url,
  resume,
  questions,
}: {
  url: string;
  resume: ResumeView;
  questions: QuestionView[] | null;
}) => {
  const open = questions ? questions.length - answeredCount(questions) : 0;
  return (
    <div class="card-pad no-document-card">
      <h2 class="card-title">{resume.invalid ? INVALID_DOCUMENT : NOT_GENERATED}</h2>
      <p class="muted m-0">
        {questions === null
          ? "Generate analyses the job first, then asks a few clarifying questions."
          : open > 0
            ? `${open} of ${questions.length} clarifying questions are open. Answers make a stronger resume.`
            : "The Job Analysis is ready; generate the resume from it."}
      </p>
      <div class="actions">
        <GenerateButton url={url} label="Generate" />
        {questions && open > 0 ? (
          <TabLink url={url} tab="questions" class="btn-ghost">
            Answer questions
          </TabLink>
        ) : null}
        <GenerateIndicator />
      </div>
    </div>
  );
};

/** The last generation's Assessment and the Keyword Coverage, for the Fit & gaps tab. */
export const AssessmentPanels = ({
  assessment,
  url = "",
  coverage,
}: {
  assessment: AssessmentView | null;
  url?: string;
  /** Shown beside the assessment when given (the Fit & gaps tab). */
  coverage?: CoverageView | null;
}) => {
  if (!assessment) {
    return (
      <article class="card-pad" id="assessment">
        <h2 class="section-title">Not assessed yet</h2>
        <p class="muted m-0">Generate to see the assessment.</p>
      </article>
    );
  }
  return (
    <div class="fit-grid" id="assessment">
      <article class="card-pad fit-score">
        <h2 class="section-title">Why this score</h2>
        <p class="fit-score-line m-0">
          <strong class={`fit-score-value tone-${tone(assessment.score)}`}>
            {assessment.score}
          </strong>{" "}
          <span class={`badge badge-${tone(assessment.score)}`}>
            <span class="sr-only">{assessment.score} · </span>
            {assessment.band}
          </span>
        </p>
        <p class="fit-rationale m-0">{assessment.rationale}</p>
      </article>
      <article class="card-pad">
        <h2 class="section-title">Missing skills</h2>
        <MissingSkills skills={assessment.missingSkills} />
        {assessment.missingSkills.length > 0 && url ? (
          <p class="muted m-0">
            Have this experience? Answer the clarifying questions and regenerate.{" "}
            <TabLink url={url} tab="questions">
              Open questions →
            </TabLink>
          </p>
        ) : null}
      </article>
      {coverage !== undefined ? <CoverageCard url={url} coverage={coverage} /> : null}
      <article class="card-pad">
        <h2 class="section-title">What was left out</h2>
        {assessment.omissions.length === 0 ? (
          <>
            <p class="m-0">
              <strong>Nothing was left out</strong>
            </p>
            <p class="muted m-0">Your whole career library made it into this resume.</p>
          </>
        ) : (
          <ul class="omissions">
            {assessment.omissions.map((omission) => (
              <li>
                <strong>{omission.what}</strong>
                <span class="muted"> {omission.reason}</span>
              </li>
            ))}
          </ul>
        )}
      </article>
    </div>
  );
};

export interface EditorProps {
  basePath: string;
  resume: ResumeView;
  options: HeaderOption[];
  fullName: string;
  cards: CardView[];
  assessment: AssessmentView | null;
  /** The stored Job Analysis; null when the resume has none or the stored value is invalid. */
  analysis: AnalysisView | null;
  /** The Clarifying Questions with their stored answers; null without a Job Analysis. */
  questions: QuestionView[] | null;
  coverage: CoverageView | null;
  error?: string;
  /** The resume was just written: shows a success line the toast script upgrades. */
  generated?: boolean;
  /** The open tab; Resume by default. */
  tab?: TabId;
  /** The Job analysis requirement filter. */
  reqFilter?: ReqFilter;
  /** Admin timezone for displaying dates. */
  timezone?: string;
  /** Application section props for the Application tab. */
  application?: ApplicationSectionProps;
}

/** The whole resume editor: header, tabs and every panel; generate and analyze swap all of it. */
export const Editor = (p: EditorProps) => {
  const { basePath, resume, questions, assessment, analysis, coverage, cards } = p;
  const tab = p.tab ?? "resume";
  const url = `${basePath}/admin/resumes/${resume.id}`;
  const custom = resume.customInstructions.trim() !== "";
  const withAnswers = questions !== null && questions.length > 0;
  const template = regenerateTemplate(withAnswers);
  const ask: Ask = {
    template,
    question: fillConfirm(
      template,
      questions ? answersLine(answeredCount(questions), questions.length) : "",
      custom,
    ),
  };
  return (
    <div id="editor" class="editor" data-tab={tab}>
      <ResumeHeader
        url={url}
        resume={resume}
        assessment={assessment}
        ask={ask}
        timezone={p.timezone}
      />
      <p id="editor-status" class="status" role="status">
        {p.error && <span class="text-danger">{p.error}</span>}
        {p.generated && <span data-toast="success">Resume generated</span>}
      </p>
      <Tabs url={url} tab={tab} questions={questions} />
      <Panel id="resume" tab={tab}>
        {resume.document ? (
          <div class="resume-layout">
            <div class="resume-main">
              <ResumeCards
                basePath={basePath}
                resume={resume}
                fullName={p.fullName}
                cards={cards}
                options={p.options}
              />
            </div>
            <ResumeRail url={url} coverage={coverage} cards={cards} assessment={assessment} />
          </div>
        ) : (
          <NoDocument url={url} resume={resume} questions={questions} />
        )}
      </Panel>
      <Panel id="fit" tab={tab}>
        <AssessmentPanels assessment={assessment} url={url} coverage={coverage} />
      </Panel>
      <Panel id="analysis" tab={tab}>
        {analysis ? (
          <JobAnalysisPanel url={url} analysis={analysis} filter={p.reqFilter} />
        ) : (
          <NoAnalysis url={url} id="job-analysis" lead="This resume has not been analysed yet." />
        )}
      </Panel>
      <Panel id="questions" tab={tab}>
        {questions ? (
          <QuestionsPanel
            url={url}
            questions={questions}
            hasDocument={resume.document !== null}
            confirm={template}
            custom={custom}
          />
        ) : (
          <NoAnalysis url={url} lead="Clarifying questions come from the Job Analysis." />
        )}
      </Panel>
      <Panel id="details" tab={tab}>
        <JobDetailsPanel url={url} resume={resume} options={p.options} />
      </Panel>
      <Panel id="application" tab={tab}>
        {p.application ? <ApplicationSection {...p.application} /> : null}
      </Panel>
    </div>
  );
};

export const EditorPage = (p: EditorProps & { faviconUrl?: string }) => (
  <Layout title={p.resume.title} basePath={p.basePath} faviconUrl={p.faviconUrl} section="resumes">
    <a class="back-link" href={`${p.basePath}/admin/resumes`}>
      ← Resumes
    </a>
    <script src={`${p.basePath}/admin/resumes/editor.js`} />
    <Editor {...p} />
  </Layout>
);
