import { describe, expect, it } from "vitest";
import { type AnalysisView, JobAnalysisPanel } from "../../../src/admin/resumes/analysis-view";
import { QuestionsPanel } from "../../../src/admin/resumes/questions-view";
import { type CoverageView, ResumeCards } from "../../../src/admin/resumes/view";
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
    const html = String(<JobAnalysisPanel analysis={analysis()} />);
    const body = text(html);
    expect(body).toContain("Staff Engineer at Globex; Payments API");
    expect(body).toContain("Backend skills");
    expect(html).not.toMatch(/\bc\d+\b/);
    expect(html).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
  });

  it("lists requirements by priority with their status, keywords and the company fields", () => {
    const body = text(String(<JobAnalysisPanel analysis={analysis()} />));
    expect(body).toContain("Senior Backend Engineer");
    const must = body.indexOf("Must-have requirements");
    const nice = body.indexOf("Nice-to-have requirements");
    expect(must).toBeGreaterThan(-1);
    expect(nice).toBeGreaterThan(must);
    expect(body.indexOf("Run Postgres in production")).toBeGreaterThan(must);
    expect(body.indexOf("Run Postgres in production")).toBeLessThan(nice);
    expect(body.indexOf("Mentor engineers")).toBeGreaterThan(nice);
    expect(body).toContain("Run Postgres in production Partial");
    expect(body).toContain("Build backend services in TypeScript Match");
    expect(body).toContain("Mentor engineers No evidence");
    expect(body).toContain("Keywords: TypeScript, Node.js.");
    expect(body).toContain("Industry Fintech");
    expect(body).toContain("Size Not specified");
    expect(body).toContain("ATS phrases distributed systems");
    expect(body).toContain("Posting verbs Design, Lead");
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

  it("collapses the answered questions once a document exists", () => {
    const answered = questions.map((q, i) => ({ ...q, answer: `Answer ${i + 1}` }));
    const html = panel({ questions: answered, hasDocument: true });
    const details = tags(html, "details");
    expect(details).toHaveLength(1);
    expect(details[0]?.attrs).not.toHaveProperty("open");
    expect(tags(details[0]?.html ?? "", "summary")[0]?.text).toBe("Clarifying questions");
    expect(formFields(details[0]?.html ?? "")).toEqual({
      "answer.q1": "Answer 1",
      "answer.q2": "Answer 2",
    });
    expect(gesture(button(html, "Generate resume")).path).toBe(`${URL}/generate`);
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
      // "#questions-form button" selects exactly the two buttons checked above.
      expect(found.attrs["hx-disabled-elt"]).toBe("#questions-form button");
      expect(found.attrs["hx-indicator"]).toBe("#questions-indicator");
    }
  });

  const resume = {
    id: "r1",
    title: "Backend",
    company: null,
    model: null,
    updatedAt: new Date(0),
    jobDescription: "jd",
    jobDescriptionShort: null,
    customInstructions: "",
    jobLink: "",
    recruiterName: "",
    notes: "",
    headerFields: null,
    document: { headline: "Engineer", summary: "Builds." },
    invalid: false,
  };
  const cardsWith = (coverage: CoverageView) =>
    String(
      <ResumeCards basePath="" resume={resume} fullName="Ada" cards={[]} coverage={coverage} />,
    );

  it("shows keyword coverage with the uncovered must-haves", () => {
    const html = cardsWith({
      evidenced: 3,
      covered: 2,
      percent: 67,
      uncovered: [{ requirement: "Run Kubernetes", keywords: ["Kubernetes", "k8s"] }],
    });
    const body = text(html);
    expect(body).toContain("Keyword coverage: 2 of 3 must-haves (67%)");
    expect(body).toContain("Run Kubernetes Keywords: Kubernetes, k8s");
    expect(tags(html, "li")).toHaveLength(1);
  });

  it("shows no evidenced must-haves", () => {
    const html = cardsWith({ evidenced: 0, covered: 0, percent: null, uncovered: [] });
    expect(text(html)).toContain("Keyword coverage: no evidenced must-haves");
    expect(text(html)).not.toContain("must-haves (");
    expect(tags(html, "li")).toHaveLength(0);
  });
});
