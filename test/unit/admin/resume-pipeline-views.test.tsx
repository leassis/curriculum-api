import { describe, expect, it } from "vitest";
import { type AnalysisView, JobAnalysisPanel } from "../../../src/admin/resumes/analysis-view";
import { regenerateTemplate } from "../../../src/admin/resumes/confirm-text";
import { QuestionsPanel } from "../../../src/admin/resumes/questions-view";
import { type CoverageView, ResumeRail } from "../../../src/admin/resumes/view";
import { button, decode, formFields, gesture, tags } from "../../support/html";

const text = (html: string) =>
  decode(
    html
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );

const analysis = (overrides: Partial<AnalysisView> = {}): AnalysisView => ({
  positionTitle: "Senior Backend Engineer",
  company: {
    name: "Not specified",
    industry: "Fintech",
    size: "Not specified",
    cultureSignals: "Not specified",
  },
  requirements: [
    {
      requirement: "Run Postgres in production",
      priority: "must",
      keywords: ["Postgres"],
      status: "partial",
      evidence: "Listed as a skill only.",
      evidenceLabels: ["Backend skills"],
    },
    {
      requirement: "Build backend services in TypeScript",
      priority: "must",
      keywords: ["TypeScript", "Node.js"],
      status: "match",
      evidence: "Led the platform team in TypeScript.",
      evidenceLabels: ["Staff Engineer at Globex", "Payments API"],
    },
    {
      requirement: "Mentor engineers",
      priority: "nice",
      keywords: ["mentoring"],
      status: "none",
      evidence: "Nothing in the CV shows it.",
      evidenceLabels: [],
    },
  ],
  keywords: { technical: ["TypeScript", "Postgres"], soft: ["ownership"], industry: [] },
  atsPhrases: ["distributed systems"],
  postingVerbs: ["Design", "Lead"],
  ...overrides,
});

describe("resume pipeline views", () => {
  it("names evidence by title and organisation", () => {
    const html = String(<JobAnalysisPanel url="/admin/resumes/r1" analysis={analysis()} />);
    const body = text(html);
    expect(body).toContain("From: Staff Engineer at Globex; Payments API");
    expect(body).toContain("Backend skills");
    expect(html).not.toMatch(/\bc\d+\b/);
    expect(html).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
  });

  it("shows the requirements as a table with priority, status, evidence and keywords", () => {
    const html = String(<JobAnalysisPanel url="/admin/resumes/r1" analysis={analysis()} />);
    const body = text(html);
    expect(body).toContain("Senior Backend Engineer");
    expect(tags(html, "th").map((th) => th.text)).toEqual([
      "Requirement",
      "Status",
      "Evidence",
      "Keywords",
    ]);
    const rows = tags(html, "tr").slice(1);
    expect(rows.map((r) => r.attrs["data-priority"])).toEqual(["must", "must", "nice"]);
    expect(rows.map((r) => r.text.replace(/\s+/g, " "))).toEqual([
      expect.stringMatching(/^Run Postgres in productionMust-have\s*Partial/),
      expect.stringMatching(/^Build backend services in TypeScriptMust-have\s*Match/),
      expect.stringMatching(/^Mentor engineersNice-to-have\s*No evidence/),
    ]);
    for (const row of rows) expect(row.attrs).not.toHaveProperty("hidden");
    const keywords = [...(rows[1]?.html ?? "").matchAll(/<span class="tag">([^<]*)<\/span>/g)];
    expect(keywords.map((m) => m[1])).toEqual(["TypeScript", "Node.js"]);
    expect(body).toContain("Industry Fintech");
    expect(body).toContain("Size Not specified");
    expect(body).toContain("ATS phrases distributed systems");
    expect(body).toContain("Posting verbs Design Lead");
  });

  it("filters the requirements by priority with links that work without JS", () => {
    const html = String(
      <JobAnalysisPanel url="/admin/resumes/r1" analysis={analysis()} filter="nice" />,
    );
    const links = tags(html, "a").filter((a) => a.attrs["data-req-filter"]);
    expect(links.map((a) => [a.text, a.attrs.href])).toEqual([
      ["All 3", "/admin/resumes/r1?tab=analysis&req=all"],
      ["Must-have 2", "/admin/resumes/r1?tab=analysis&req=must"],
      ["Nice-to-have 1", "/admin/resumes/r1?tab=analysis&req=nice"],
    ]);
    expect(links.map((a) => a.attrs["aria-current"])).toEqual([undefined, undefined, "true"]);
    const rows = tags(html, "tr").slice(1);
    expect(rows.map((r) => "hidden" in r.attrs)).toEqual([true, true, false]);
  });

  const URL = "/admin/resumes/r1";
  const questions = [
    { id: "q1", text: "How many engineers did you lead?", answer: "" },
    { id: "q2", text: "Where did you run Postgres?", answer: "" },
  ];
  const panel = (props: { questions?: typeof questions; hasDocument?: boolean } = {}) =>
    String(
      <QuestionsPanel
        url={URL}
        questions={props.questions ?? questions}
        hasDocument={props.hasDocument ?? false}
      />,
    );

  it("shows each question with an answer field and both actions", () => {
    const html = panel();
    expect(tags(html, "details")).toHaveLength(0);
    expect(tags(html, "label").map((l) => l.text)).toEqual(questions.map((q) => q.text));
    const form = tags(html, "form")[0]?.html ?? "";
    expect(Object.keys(formFields(form))).toEqual(["answer.q1", "answer.q2"]);
    const generate = gesture(button(html, "Generate resume"));
    expect(generate).toEqual({ method: "POST", path: `${URL}/generate`, fields: {} });
    const skip = gesture(button(html, "Skip questions"));
    expect(skip).toEqual({ method: "POST", path: `${URL}/generate`, fields: { skip: "1" } });
  });

  it("marks each question answered or open and regenerates with answers once a document exists", () => {
    const answered = [{ ...questions[0], answer: "Answer 1" }, questions[1]] as typeof questions;
    const html = String(
      <QuestionsPanel
        url={URL}
        questions={answered}
        hasDocument
        confirm={regenerateTemplate(true)}
        custom
      />,
    );
    expect(tags(html, "details")).toHaveLength(0);
    const badges = tags(html, "span").filter((t) => "data-answer-badge" in t.attrs);
    expect(badges.map((b) => b.text)).toEqual(["Answered", "Open"]);
    expect(formFields(html)).toEqual({ "answer.q1": "Answer 1", "answer.q2": "" });
    expect(text(html)).toContain("8 / 500");
    const regenerate = button(html, "Regenerate with answers");
    expect(gesture(regenerate).path).toBe(`${URL}/generate`);
    expect(regenerate.attrs["hx-confirm"]).toContain(
      "• 1 of 2 answers to the Clarifying Questions",
    );
    expect(regenerate.attrs["hx-confirm"]).toContain("• your custom instructions");
    expect(regenerate.attrs["data-confirm-template"]).toContain("{answers}");
    const skip = button(html, "Skip questions");
    expect(skip.attrs["hx-confirm"]).toContain("• no answers (questions skipped)");
  });

  it("shows no questions for this job", () => {
    const html = panel({ questions: [] });
    expect(text(html)).toContain("No questions for this job");
    expect(tags(html, "textarea")).toHaveLength(0);
    expect(gesture(button(html, "Generate resume")).path).toBe(`${URL}/generate`);
  });

  it("disables both question actions while a request runs", () => {
    const html = panel();
    const form = tags(html, "form")[0];
    expect(form?.attrs.id).toBe("questions-form");
    const inForm = tags(form?.html ?? "", "button").map((b) => b.text);
    expect(inForm).toEqual(["Generate resume", "Skip questions"]);
    for (const label of ["Generate resume", "Skip questions"]) {
      const found = button(html, label);
      // Every generate control shares one busy state and indicator.
      expect(found.attrs.class).toContain("generate-action");
      expect(found.attrs["hx-disabled-elt"]).toBe(".generate-action");
      expect(found.attrs["hx-indicator"]).toBe(".generate-indicator");
      expect(found.attrs).not.toHaveProperty("hx-confirm");
    }
  });

  const cardsWith = (coverage: CoverageView) =>
    String(<ResumeRail url={URL} coverage={coverage} cards={[]} assessment={null} />);

  it("shows keyword coverage with the uncovered must-haves", () => {
    const html = cardsWith({
      evidenced: 3,
      covered: 2,
      percent: 67,
      uncovered: [{ requirement: "Run Kubernetes", keywords: ["Kubernetes", "k8s"] }],
    });
    const body = text(html);
    expect(body).toContain("Keyword coverage 2 / 3");
    expect(body).toContain("2 of 3 must-haves (67%) appear in the resume.");
    expect(body).toContain("Not covered Run Kubernetes Kubernetes k8s");
    expect(tags(html, "li")).toHaveLength(1);
    const link = tags(html, "a").find((a) => a.attrs["data-tab-link"] === "questions");
    expect(link?.attrs.href).toBe(`${URL}?tab=questions`);
  });

  it("shows no evidenced must-haves", () => {
    const html = cardsWith({ evidenced: 0, covered: 0, percent: null, uncovered: [] });
    expect(text(html)).toContain("No evidenced must-haves");
    expect(text(html)).not.toContain("must-haves (");
    expect(tags(html, "li")).toHaveLength(0);
  });
});
