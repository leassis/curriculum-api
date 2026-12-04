import { describe, expect, it } from "vitest";
import { type AnalysisView, JobAnalysisPanel } from "../../../src/admin/resumes/analysis-view";
import { decode } from "../../support/html";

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
});
