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

const STATUS: Record<RequirementView["status"], { label: string; badge: string }> = {
  match: { label: "Match", badge: "badge badge-success" },
  partial: { label: "Partial", badge: "badge badge-warning" },
  none: { label: "No evidence", badge: "badge badge-neutral" },
};

const Requirements = ({ title, rows }: { title: string; rows: RequirementView[] }) => (
  <section>
    <h3 class="field-label">{title}</h3>
    {rows.length === 0 ? (
      <p class="muted">None</p>
    ) : (
      <ul class="flex flex-col gap-3">
        {rows.map((row) => (
          <li>
            <strong>{row.requirement}</strong>{" "}
            <span class={STATUS[row.status].badge}>{STATUS[row.status].label}</span>
            <span class="muted"> {row.evidence}</span>
            {row.evidenceLabels.length > 0 && (
              <span class="muted"> Evidence: {row.evidenceLabels.join("; ")}.</span>
            )}
            <span class="muted"> Keywords: {row.keywords.join(", ")}.</span>
          </li>
        ))}
      </ul>
    )}
  </section>
);

const Words = ({ title, words }: { title: string; words: string[] }) => (
  <p>
    <span class="field-label">{title}</span>{" "}
    {words.length === 0 ? <span class="muted">None</span> : words.join(", ")}
  </p>
);

/** The Job Analysis of a resume: company, requirements by priority with their mapping, and keywords. */
export const JobAnalysisPanel = ({ analysis }: { analysis: AnalysisView }) => (
  <article class="card-pad flex flex-col gap-4" id="job-analysis">
    <h2 class="section-title">Job analysis</h2>
    <p>
      <strong>{analysis.positionTitle}</strong>
    </p>
    <dl>
      <dt class="field-label">Company</dt>
      <dd>{analysis.company.name}</dd>
      <dt class="field-label">Industry</dt>
      <dd>{analysis.company.industry}</dd>
      <dt class="field-label">Size</dt>
      <dd>{analysis.company.size}</dd>
      <dt class="field-label">Culture signals</dt>
      <dd>{analysis.company.cultureSignals}</dd>
    </dl>
    <Requirements
      title="Must-have requirements"
      rows={analysis.requirements.filter((r) => r.priority === "must")}
    />
    <Requirements
      title="Nice-to-have requirements"
      rows={analysis.requirements.filter((r) => r.priority === "nice")}
    />
    <Words title="Technical keywords" words={analysis.keywords.technical} />
    <Words title="Soft-skill keywords" words={analysis.keywords.soft} />
    <Words title="Industry keywords" words={analysis.keywords.industry} />
    <Words title="ATS phrases" words={analysis.atsPhrases} />
    <Words title="Posting verbs" words={analysis.postingVerbs} />
  </article>
);
