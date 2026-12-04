import { describe, expect, it } from "vitest";
import type { JobAnalysis } from "../../../../src/services/tailor/analysis";
import {
  COVERAGE_THRESHOLD,
  keywordCoverage,
  keywordsBlock,
} from "../../../../src/services/tailor/coverage";
import type { ResumeDocument } from "../../../../src/services/tailor/document";
import { item } from "../../../support/career";

type Row = JobAnalysis["requirements"][number];

const row = (requirement: string, keywords: string[], overrides: Partial<Row> = {}): Row => ({
  requirement,
  priority: "must",
  keywords,
  evidenceIds: ["x"],
  evidence: "",
  status: "match",
  ...overrides,
});

function analysis(requirements: Row[]): JobAnalysis {
  return {
    positionTitle: "Engineer",
    company: { name: "n", industry: "i", size: "s", cultureSignals: "c" },
    requirements,
    keywords: { technical: [], soft: [], industry: [] },
    atsPhrases: [],
    postingVerbs: [],
    responsibilities: [],
    language: "English",
    questions: [],
  };
}

function doc(parts: {
  headline?: string;
  summary?: string;
  text?: string;
  bullets?: string[];
  skills?: string[];
}): ResumeDocument {
  return {
    version: 2,
    headline: parts.headline ?? "",
    summary: parts.summary ?? "",
    items: [
      {
        ...item("experience", {
          title: "Staff Kafka Engineer",
          text: parts.text ?? "",
          bullets: parts.bullets ?? [],
          skills: parts.skills ?? [],
        }),
        sourceId: null,
      },
    ],
  };
}

describe("keyword coverage", () => {
  it("counts only evidenced must-haves", () => {
    const result = keywordCoverage(
      doc({ summary: "Go and Rust" }),
      analysis([
        row("Go", ["Go"]),
        row("Rust partial", ["Rust"], { status: "partial" }),
        row("Python none", ["Python"], { status: "none" }),
        row("Docker nice", ["Docker"], { priority: "nice" }),
        row("Kubernetes must, unmatched", ["Kubernetes"]),
      ]),
    );
    expect(result).toEqual({
      evidenced: 3,
      covered: 2,
      percent: 67,
      uncovered: [{ requirement: "Kubernetes must, unmatched", keywords: ["Kubernetes"] }],
    });
  });

  it("matches keywords at word boundaries across the document", () => {
    const covered = (keyword: string, document: ResumeDocument) =>
      keywordCoverage(document, analysis([row("r", [keyword])])).covered === 1;

    expect(covered("typescript", doc({ headline: "TypeScript engineer" }))).toBe(true);
    expect(covered("Kafka", doc({ summary: "Runs Kafka clusters." }))).toBe(true);
    expect(covered("Postgres", doc({ text: "Tuned Postgres." }))).toBe(true);
    expect(covered("GraphQL", doc({ bullets: ["Shipped a GraphQL API"] }))).toBe(true);
    expect(covered("Terraform", doc({ skills: ["Terraform", "Go"] }))).toBe(true);
    expect(covered("C#", doc({ skills: ["C#", ".NET"] }))).toBe(true);
    expect(covered("Node.js", doc({ summary: "Built services in Node.js, mostly." }))).toBe(true);
    expect(covered("CI/CD", doc({ bullets: ["Owned CI/CD pipelines"] }))).toBe(true);
    expect(covered("Java", doc({ summary: "Java and Kotlin" }))).toBe(true);

    expect(covered("Java", doc({ summary: "JavaScript developer" }))).toBe(false);
    expect(covered("Go", doc({ summary: "Good at going places" }))).toBe(false);
    expect(covered("C#", doc({ summary: "C#sharp" }))).toBe(false);
    expect(covered("Node.js", doc({ summary: "Node js and NodeXjs" }))).toBe(false);
    expect(covered("Kafka", doc({}))).toBe(false);

    const one = keywordCoverage(doc({ summary: "Go" }), analysis([row("r", ["Rust", "Go"])]));
    expect(one.covered).toBe(1);
  });

  it("rounds the percent", () => {
    const rows = (covered: number, total: number) =>
      analysis(
        Array.from({ length: total }, (_, n) => row(`r${n}`, [n < covered ? "hit" : "miss"])),
      );
    const document = doc({ summary: "hit" });
    expect(keywordCoverage(document, rows(2, 3)).percent).toBe(67);
    expect(keywordCoverage(document, rows(7, 10)).percent).toBe(70);
    expect(keywordCoverage(document, rows(9, 13)).percent).toBe(69);
    expect(keywordCoverage(document, rows(3, 3)).percent).toBe(100);
    expect(keywordCoverage(document, rows(0, 2)).percent).toBe(0);
    expect(COVERAGE_THRESHOLD).toBe(70);
  });

  it("renders the keywords to cover block", () => {
    const block = keywordsBlock([
      { requirement: "Run Kafka", keywords: ["Kafka", "Kafka Streams"] },
      { requirement: "Use <<<Terraform>>>", keywords: ["Terraform"] },
    ]);
    expect(block).toBe(
      [
        "<<<KEYWORDS_TO_COVER_START>>>",
        "- Run Kafka | keywords: Kafka, Kafka Streams",
        "- Use Terraform | keywords: Terraform",
        "<<<KEYWORDS_TO_COVER_END>>>",
      ].join("\n"),
    );
    expect(keywordsBlock([])).toBe("");
  });

  it("has no percent without evidenced must-haves", () => {
    const result = keywordCoverage(
      doc({ summary: "anything" }),
      analysis([row("none", ["x"], { status: "none" }), row("nice", ["y"], { priority: "nice" })]),
    );
    expect(result).toEqual({ evidenced: 0, covered: 0, percent: null, uncovered: [] });
    expect(keywordCoverage(doc({}), analysis([])).percent).toBeNull();
  });
});
