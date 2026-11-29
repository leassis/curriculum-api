import { describe, expect, it } from "vitest";
import { finish } from "../../../../src/services/tailor/finish";
import { annotate, type TailorOutput } from "../../../../src/services/tailor/output";
import { item } from "../../../support/career";

function keep(library: ReturnType<typeof item>[], ids = new Set(library.map((i) => i.id))) {
  const tags = annotate(library);
  return library
    .filter((i) => ids.has(i.id))
    .map((i) => ({
      source_id: tags.get(i.id) as string,
      text: i.text,
      bullets: i.bullets,
      skills: i.skills,
    }));
}

function run(
  library: ReturnType<typeof item>[],
  items: TailorOutput["items"],
  overrides: Partial<TailorOutput> = {},
  earlyCareer = new Set<string>(),
) {
  const out: TailorOutput = {
    headline: "h",
    summary: "s",
    items,
    skill_groups: [],
    score: 72,
    score_rationale: "Covers the core requirements.",
    missing_skills: [],
    omissions: [],
    job_description_short: "- Backend engineer",
    ...overrides,
  };
  return finish(library, annotate(library), out, { earlyCareer });
}

function ok(result: ReturnType<typeof run>) {
  if (!result.ok) throw new Error(`rejected: ${result.reason}`);
  return result;
}

describe("finish", () => {
  it("orders omissions model, then restore notes, then left-out courses", () => {
    const dropped = item("education", { title: "BSc", organisation: "State" });
    const exp = item("experience", { title: "Analyst", organisation: "Initech", startYear: 2000 });
    const kotlin = item("course", {
      title: "Kotlin for Java Developers",
      organisation: "Coursera",
    });
    const library = [exp, dropped, kotlin];
    const result = ok(
      run(library, keep(library, new Set([dropped.id])), {
        omissions: [{ what: "  A bullet ", reason: "Off topic" }],
      }),
    );
    expect(result.assessment.omissions).toEqual([
      { what: "A bullet", reason: "Off topic" },
      { what: "Analyst at Initech", reason: "Experience items are always kept; restored by code." },
      { what: "Kotlin for Java Developers at Coursera", reason: "Left out for this job." },
    ]);
    expect(result.restored).toBe(1);
    expect(result.assessment).toMatchObject({
      score: 72,
      rationale: "Covers the core requirements.",
    });
  });

  it("lists each left-out course as an omission by title and organisation", () => {
    const kept = item("course", { title: "Go", organisation: "Udemy" });
    const left = item("course", { title: "Kotlin for Java Developers", organisation: "Coursera" });
    const library = [kept, left];
    const result = ok(run(library, keep(library, new Set([kept.id]))));
    expect(result.assessment.omissions).toEqual([
      { what: "Kotlin for Java Developers at Coursera", reason: "Left out for this job." },
    ]);
    expect(result.doc.items.map((i) => i.sourceId)).toEqual([kept.id]);
  });

  it("keeps early career roles with the library title, organisation, location and dates", () => {
    const old = item("experience", {
      title: "Software Engineer",
      organisation: "Crefisa S/A",
      location: "São Paulo",
      startYear: 2003,
      endYear: 2007,
      bullets: ["Built the loan engine", "Ran nightly batch"],
    });
    const recent = item("experience", { title: "Lead", startYear: 2015, endYear: 2020 });
    const library = [old, recent];
    const tags = annotate(library);
    const items = keep(library).map((o) =>
      o.source_id === tags.get(old.id) ? { ...o, bullets: ["Highlight"], title: "Invented" } : o,
    );
    const result = ok(run(library, items, {}, new Set([old.id])));
    const stored = result.doc.items.find((i) => i.sourceId === old.id);
    expect(stored).toMatchObject({
      earlyCareer: true,
      title: "Software Engineer",
      organisation: "Crefisa S/A",
      location: "São Paulo",
      startYear: 2003,
      endYear: 2007,
      bullets: ["Highlight"],
    });
    expect(result.doc.items.find((i) => i.sourceId === recent.id)?.earlyCareer).toBeUndefined();
  });

  it("replaces this call's ids in omissions with item labels", () => {
    const role = item("experience", {
      title: "Engineer",
      organisation: "Acme",
      startYear: 2020,
      bullets: ["A", "B"],
    });
    const result = ok(
      run([role], keep([role]), {
        omissions: [{ what: "Remaining 7 bullets from c1", reason: "c1 has more than the cap." }],
      }),
    );
    expect(result.assessment.omissions).toEqual([
      {
        what: "Remaining 7 bullets from Engineer at Acme",
        reason: "Engineer at Acme has more than the cap.",
      },
    ]);
  });

  it("leaves an id this call did not issue unchanged", () => {
    const role = item("experience", { title: "Engineer", organisation: "Acme", startYear: 2020 });
    const result = ok(
      run([role], keep([role]), {
        omissions: [{ what: "Bullet on the c99 chip", reason: "Not relevant to c1." }],
      }),
    );
    expect(result.assessment.omissions).toEqual([
      { what: "Bullet on the c99 chip", reason: "Not relevant to Engineer at Acme." },
    ]);
  });

  it("adds one restore note per restored item with a shared title", () => {
    const a = item("experience", { title: "Engineer", organisation: "Acme" });
    const b = item("experience", { title: "Engineer", organisation: "Globex" });
    const result = ok(run([a, b], []));
    expect(result.assessment.omissions.map((o) => o.what)).toEqual([
      "Engineer at Acme",
      "Engineer at Globex",
    ]);
  });

  it("drops model omissions that name a non-experience item", () => {
    const edu = item("education", { title: "BSc in CS", organisation: "State" });
    const result = ok(
      run([edu], [], { omissions: [{ what: "BSc in CS (2001)", reason: "Old role" }] }),
    );
    expect(result.assessment.omissions).toEqual([]);
  });

  it("adds no note for a left-out project, publication or honour", () => {
    const library = [item("project"), item("publication"), item("honour")];
    const result = ok(run(library, []));
    expect(result.assessment.omissions).toEqual([]);
    expect(result.doc.items).toEqual([]);
    expect(result.restored).toBe(0);
  });

  it("never shortens a role because of its age", () => {
    const old = item("experience", {
      title: "Analyst",
      organisation: "Initech",
      startYear: 1980,
      endYear: 1996,
      text: "Reported.",
      bullets: ["One", "Two", "Three", "Four"],
    });
    const kept = ok(run([old], keep([old])));
    expect(kept.doc.items[0]).toMatchObject({ bullets: ["One", "Two", "Three", "Four"] });
    expect(kept.assessment.omissions).toEqual([]);
    const restored = ok(run([old], []));
    expect(restored.doc.items[0]).toMatchObject({
      text: "Reported.",
      bullets: ["One", "Two", "Three", "Four"],
    });
    expect(restored.assessment.omissions.map((o) => o.reason)).toEqual([
      "Experience items are always kept; restored by code.",
    ]);
  });

  it("restores every always-kept item when the model returns none", () => {
    const library = [
      item("experience"),
      item("education"),
      item("certification"),
      item("course"),
      item("skill_group"),
      item("language"),
      item("project"),
    ];
    const result = ok(run(library, []));
    // experience, education, certification, language and the library's skill group; no course
    expect(result.doc.items.map((i) => i.kind).sort()).toEqual([
      "certification",
      "education",
      "experience",
      "language",
      "skill_group",
    ]);
    // the restored experience, and the course the model left out
    expect(result.assessment.omissions.map((o) => o.reason)).toEqual([
      "Experience items are always kept; restored by code.",
      "Left out for this job.",
    ]);
    expect(result.restored).toBe(1);
  });

  it("filters missing skills against the library", () => {
    const library = [item("skill_group", { skills: ["TypeScript"] })];
    const result = ok(run(library, keep(library), { missing_skills: ["typescript", "Rust"] }));
    expect(result.assessment.missingSkills).toEqual(["Rust"]);
  });

  it("rejects an assessment that breaks a bound", () => {
    const library = [item("experience")];
    expect(run(library, keep(library), { score: 101 })).toEqual({
      ok: false,
      reason: "assessment",
    });
  });

  it("returns ok with a truncated short job description", () => {
    const library = [item("experience")];
    const long = `${"a".repeat(1500)}. ${"b".repeat(600)}`;
    const result = ok(run(library, keep(library), { job_description_short: long }));
    expect(result.jobDescriptionShort).toBe(`${"a".repeat(1500)}.`);
  });

  it("returns ok with null for a blank short job description", () => {
    const library = [item("experience")];
    const result = ok(run(library, keep(library), { job_description_short: " \n " }));
    expect(result.jobDescriptionShort).toBeNull();
  });

  it("passes an assemble failure through", () => {
    const library = [item("experience")];
    const result = run(library, [{ source_id: "c99", text: "", bullets: [], skills: [] }]);
    expect(result).toEqual({ ok: false, reason: "unknown_id" });
  });
});
