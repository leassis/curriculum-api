import { AnalyzeButton, REANALYZE_CONFIRM, type ReqFilter, tabHref } from "./actions.js";

/** One requirement of the posting with its Requirement Mapping, evidence already named by the route. */
export interface RequirementView {
  requirement: string;
  priority: "must" | "nice";
  keywords: string[];
  status: "match" | "partial" | "none";
  /** One sentence on what shows the requirement, or why nothing does. */
  evidence: string;
  /** "Title at Organisation" of each Career Item that evidences it; never a per-call id or uuid. */
  evidenceLabels: string[];
}

/** The slice of a stored Job Analysis the editor shows. */
export interface AnalysisView {
  positionTitle: string;
  company: { name: string; industry: string; size: string; cultureSignals: string };
  requirements: RequirementView[];
  keywords: { technical: string[]; soft: string[]; industry: string[] };
  atsPhrases: string[];
  postingVerbs: string[];
}

export const STATUS: Record<RequirementView["status"], { label: string; badge: string }> = {
  match: { label: "Match", badge: "badge badge-success" },
  partial: { label: "Partial", badge: "badge badge-warning" },
  none: { label: "No evidence", badge: "badge badge-neutral" },
};

const PRIORITY: Record<RequirementView["priority"], string> = {
  must: "Must-have",
  nice: "Nice-to-have",
};

const Chips = ({ words, tone }: { words: string[]; tone?: string }) =>
  words.length === 0 ? (
    <span class="muted">None</span>
  ) : (
    <span class="tags">
      {words.map((w) => (
        <span class={tone ? `tag ${tone}` : "tag"}>{w}</span>
      ))}
    </span>
  );

const Filter = ({
  url,
  filter,
  rows,
}: {
  url: string;
  filter: ReqFilter;
  rows: RequirementView[];
}) => {
  const must = rows.filter((r) => r.priority === "must").length;
  const options: [ReqFilter, string][] = [
    ["all", `All ${rows.length}`],
    ["must", `Must-have ${must}`],
    ["nice", `Nice-to-have ${rows.length - must}`],
  ];
  return (
    <nav class="seg-group" aria-label="Filter requirements">
      {options.map(([value, label]) => (
        <a
          class="seg"
          href={`${tabHref(url, "analysis")}&req=${value}`}
          data-req-filter={value}
          aria-current={filter === value ? "true" : undefined}
        >
          {label}
        </a>
      ))}
    </nav>
  );
};

const RequirementsTable = ({
  url,
  rows,
  filter,
}: {
  url: string;
  rows: RequirementView[];
  filter: ReqFilter;
}) => (
  <div class="card req-card">
    <div class="req-head">
      <h2 class="card-title">Requirements</h2>
      <Filter url={url} filter={filter} rows={rows} />
    </div>
    {rows.length === 0 ? (
      <p class="muted req-empty">No requirements found in this posting.</p>
    ) : (
      <div class="table-scroll">
        <table class="table req-table">
          <thead>
            <tr>
              <th>Requirement</th>
              <th>Status</th>
              <th>Evidence</th>
              <th>Keywords</th>
            </tr>
          </thead>
          <tbody id="requirements">
            {rows.map((row) => (
              <tr data-priority={row.priority} hidden={filter !== "all" && filter !== row.priority}>
                <td class="req-name">
                  <strong>{row.requirement}</strong>
                  <span class="req-priority">{PRIORITY[row.priority]}</span>
                </td>
                <td data-label="Status">
                  <span class={STATUS[row.status].badge}>{STATUS[row.status].label}</span>
                </td>
                <td data-label="Evidence" class="req-evidence cell-wide">
                  <span>{row.evidence}</span>
                  {row.evidenceLabels.length > 0 && (
                    <span class="muted">From: {row.evidenceLabels.join("; ")}</span>
                  )}
                </td>
                <td data-label="Keywords" class="cell-wide">
                  <Chips words={row.keywords} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </div>
);

const KeywordGroup = ({ title, words }: { title: string; words: string[] }) => (
  <div class="keyword-group">
    <h3 class="field-label">{title}</h3>
    <Chips words={words} tone="tag-brand" />
  </div>
);

/** The Job Analysis of a resume: company facts, the requirements table and the keyword groups. */
export const JobAnalysisPanel = ({
  url,
  analysis,
  filter = "all",
}: {
  /** The resume's admin URL. */
  url: string;
  analysis: AnalysisView;
  filter?: ReqFilter;
}) => (
  <div class="tab-stack" id="job-analysis">
    <p class="tab-lead">
      Read as <strong>{analysis.positionTitle}</strong>
    </p>
    <dl class="facts">
      <div class="fact">
        <dt>Company</dt>
        <dd>{analysis.company.name}</dd>
      </div>
      <div class="fact">
        <dt>Industry</dt>
        <dd>{analysis.company.industry}</dd>
      </div>
      <div class="fact">
        <dt>Size</dt>
        <dd>{analysis.company.size}</dd>
      </div>
      <div class="fact">
        <dt>Culture signals</dt>
        <dd>{analysis.company.cultureSignals}</dd>
      </div>
    </dl>
    <RequirementsTable url={url} rows={analysis.requirements} filter={filter} />
    <div class="card-pad keyword-groups">
      <KeywordGroup title="Technical keywords" words={analysis.keywords.technical} />
      <KeywordGroup title="Soft-skill keywords" words={analysis.keywords.soft} />
      <KeywordGroup title="Industry keywords" words={analysis.keywords.industry} />
      <KeywordGroup title="ATS phrases" words={analysis.atsPhrases} />
      <KeywordGroup title="Posting verbs" words={analysis.postingVerbs} />
    </div>
    <div class="actions">
      <AnalyzeButton url={url} label="Re-analyze" confirm={REANALYZE_CONFIRM} />
      <span class="muted text-sm">Clears your answers to the current questions.</span>
    </div>
  </div>
);

/** The Analyze action while the resume has no Job Analysis. */
export const NoAnalysis = ({ url, lead, id }: { url: string; lead: string; id?: string }) => (
  <div class="card-pad" id={id}>
    <h2 class="card-title">Job analysis</h2>
    <p class="muted m-0">{lead}</p>
    <AnalyzeButton url={url} label="Analyze" />
  </div>
);
