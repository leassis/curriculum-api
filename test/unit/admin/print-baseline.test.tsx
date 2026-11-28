import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CareerItem } from "../../../src/services/career/item";
import type { ResumeDocument } from "../../../src/services/tailor/document";
import { item } from "../../support/career";
import { resumeApp } from "../../support/resumes";

const FIXTURE = new URL("./__fixtures__/print-baseline.txt", import.meta.url);
const INLINE_TAGS = new Set(["strong", "em", "code", "a", "span", "b", "i"]);

/** Visible text of the page body: scripts and styles dropped, block tags become spaces. */
function visibleText(html: string): string {
  const body = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? html;
  return body
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, "")
    .replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)[^>]*>/g, (_, name: string) =>
      INLINE_TAGS.has(name.toLowerCase()) ? "" : " ",
    )
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** One item of every kind, dates with and without months, and a current role. */
const items = (): CareerItem[] => [
  item("experience", {
    title: "Staff Engineer",
    organisation: "Globex",
    location: "Remote",
    startYear: 2020,
    startMonth: 1,
    current: true,
    text: "Led the platform team.\n\nOwned the on-call rotation.",
    bullets: ["Cut p99 latency by 40%", "Mentored six engineers"],
    skills: ["TypeScript", "Postgres"],
  }),
  item("experience", {
    title: "Engineer",
    organisation: "Initech",
    startYear: 2016,
    endYear: 2020,
    bullets: ["Built the billing service"],
  }),
  item("project", {
    title: "Open source CLI",
    organisation: "Personal",
    startYear: 2022,
    startMonth: 3,
    endYear: 2023,
    endMonth: 8,
    text: "A command line tool for migrations.",
    skills: ["Rust"],
  }),
  item("education", {
    title: "BSc Computer Science",
    organisation: "State University",
    startYear: 2012,
    endYear: 2016,
  }),
  item("certification", {
    title: "AWS Solutions Architect",
    organisation: "Amazon",
    startYear: 2021,
    startMonth: 6,
    current: true,
  }),
  item("course", { title: "Distributed Systems", organisation: "Online School", startYear: 2018 }),
  item("skill_group", { title: "Backend", skills: ["TypeScript", "Postgres", "Kubernetes"] }),
  item("language", { title: "English", level: "Fluent" }),
  item("publication", {
    title: "Scaling billing",
    organisation: "Tech Journal",
    startYear: 2019,
    startMonth: 11,
    text: "An article about **billing** at scale.",
  }),
  item("honour", {
    title: "Engineer of the year",
    organisation: "Globex",
    startYear: 2021,
    bullets: ["Voted by peers"],
  }),
];

describe("print baseline", () => {
  it("keeps the visible text of the print view", async () => {
    const { get, repo, resumes, addField } = await resumeApp();
    await addField("EMAIL", "Email", "ada@example.com", 1);
    await addField("CITY", "City", "London", 2);
    const { id } = await resumes.create({ title: "Backend / Acme", jobDescription: "jd" });
    const doc: ResumeDocument = {
      version: 2,
      headline: "Backend engineer",
      summary: "Ten years building payment systems.\n\nWhat I do:\n\n- Design APIs\n- Run teams",
      items: items().map((i) => ({ ...i, sourceId: null })),
    };
    const row = repo.rows[0];
    if (row) row.structured = doc;

    const html = await (await get(`/admin/resumes/${id}/print`)).text();
    const text = visibleText(html);
    expect(text).toBe(readFileSync(FIXTURE, "utf8").trim());
  });
});
