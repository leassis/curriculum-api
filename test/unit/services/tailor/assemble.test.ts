import { describe, expect, it } from "vitest";
import { assemble } from "../../../../src/services/tailor/assemble";
import { annotate, type TailorOutput } from "../../../../src/services/tailor/output";
import { item, SAMPLE_IDS, sampleLibrary } from "../../../support/career";

const library = sampleLibrary().items;
const ids = annotate(library);
const tag = (id: string) => ids.get(id) as string;

function reply(items: TailorOutput["items"], overrides: Partial<TailorOutput> = {}): TailorOutput {
  return {
    headline: "Backend engineer",
    summary: "Summary.",
    items,
    skill_groups: [],
    score: 70,
    score_rationale: "Covers the core requirements.",
    missing_skills: [],
    omissions: [],
    job_description_short: "- Backend engineer",
    ...overrides,
  };
}

const all = (): TailorOutput["items"] =>
  library.map((i) => ({
    source_id: tag(i.id),
    text: i.text,
    bullets: i.bullets,
    skills: i.skills,
  }));

function built(out: TailorOutput) {
  const r = assemble(library, ids, out);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.doc;
}

describe("assemble v2", () => {
  it("copies typed fields from the library and bodies from the model", () => {
    const out = reply(
      all().map((o) =>
        o.source_id === tag(SAMPLE_IDS.globex)
          ? { ...o, text: "Reworded lead.", bullets: ["Reworded **bullet**", ""] }
          : o,
      ),
    );
    const globex = built(out).items.find((i) => i.sourceId === SAMPLE_IDS.globex);
    const lib = library.find((i) => i.id === SAMPLE_IDS.globex);
    expect(globex).toMatchObject({
      kind: "experience",
      title: lib?.title,
      organisation: lib?.organisation,
      location: lib?.location,
      startYear: lib?.startYear,
      startMonth: lib?.startMonth,
      endYear: lib?.endYear,
      endMonth: lib?.endMonth,
      current: lib?.current,
      skills: lib?.skills,
      level: lib?.level,
      text: "Reworded lead.",
      bullets: ["Reworded **bullet**"],
    });
  });

  it("ignores a different title or date in the model reply", () => {
    const extra = all().map((o) => ({ ...o, title: "Invented CTO", startYear: 1999 }));
    const doc = built(reply(extra as TailorOutput["items"]));
    expect(doc.items.map((i) => i.title)).toEqual(library.map((i) => i.title));
    expect(doc.items.map((i) => i.startYear)).toEqual(library.map((i) => i.startYear));
  });

  it("sets source id to the library item id", () => {
    const doc = built(reply(all()));
    expect(doc.items.map((i) => i.sourceId)).toEqual(library.map((i) => i.id));
    for (const i of doc.items) expect(i.id).not.toBe(i.sourceId);
    expect(new Set(doc.items.map((i) => i.id)).size).toBe(doc.items.length);
  });

  it("takes headline and summary from the model with markers stripped", () => {
    const doc = built(reply(all(), { headline: "# Backend\nengineer", summary: "- Ten years" }));
    expect(doc).toMatchObject({ version: 2, headline: "Backend engineer", summary: "Ten years" });
  });

  it("restores experience, education, certification and language items", () => {
    const keep = all().filter((o) =>
      [SAMPLE_IDS.initech, SAMPLE_IDS.msc, SAMPLE_IDS.platform].includes(
        library.find((i) => ids.get(i.id) === o.source_id)?.id as never,
      ),
    );
    const out = reply(keep.map((o) => ({ ...o, text: "Model text", bullets: ["Model bullet"] })));
    const doc = built(out);
    const exp = doc.items.filter((i) => i.kind === "experience");
    expect(exp.map((i) => i.sourceId)).toEqual([SAMPLE_IDS.initech, SAMPLE_IDS.globex]);
    expect(exp[0]?.bullets).toEqual(["Model bullet"]);
    expect(exp[1]).toMatchObject({
      text: library[0]?.text,
      bullets: library[0]?.bullets,
    });
    const edu = doc.items.filter((i) => i.kind === "education");
    expect(edu.map((i) => i.sourceId)).toEqual([SAMPLE_IDS.msc, SAMPLE_IDS.bsc]);
    for (const kind of ["certification", "language"]) {
      const source = library.filter((i) => i.kind === kind);
      expect(doc.items.filter((i) => i.kind === kind).map((i) => i.sourceId)).toEqual(
        source.map((i) => i.id),
      );
    }
    expect(doc.items.filter((i) => i.kind === "project")).toHaveLength(1);

    const noExperience = all().filter(
      (o) => library.find((i) => ids.get(i.id) === o.source_id)?.kind !== "experience",
    );
    const both = built(
      reply(noExperience.map((o) => ({ ...o, text: "Model text", bullets: ["Model bullet"] }))),
    );
    const restored = both.items.filter((i) => i.kind === "experience");
    expect(restored.map((i) => i.sourceId)).toEqual([SAMPLE_IDS.globex, SAMPLE_IDS.initech]);
    for (const [at, source] of [library[0], library[1]].entries()) {
      expect(restored[at]).toMatchObject({ text: source?.text, bullets: source?.bullets });
    }
  });

  it("does not restore a course the model left out", () => {
    const withoutCourse = all().filter((o) => o.source_id !== tag(SAMPLE_IDS.course));
    const doc = built(reply(withoutCourse));
    expect(doc.items.some((i) => i.kind === "course")).toBe(false);
    const withCourse = built(reply(all()));
    expect(withCourse.items.filter((i) => i.kind === "course").map((i) => i.sourceId)).toEqual([
      SAMPLE_IDS.course,
    ]);
  });

  it("builds skill groups from the checked skill_groups, ignoring skill group items", () => {
    const doc = built(
      reply(all(), { skill_groups: [{ title: "Leadership", skills: ["Git", "Kubernetes"] }] }),
    );
    const groups = doc.items.filter((i) => i.kind === "skill_group");
    expect(groups.map((g) => ({ title: g.title, skills: g.skills, sourceId: g.sourceId }))).toEqual(
      [{ title: "Leadership", skills: ["Git", "Kubernetes"], sourceId: null }],
    );
  });

  it("keeps every returned bullet up to the library count", () => {
    const five = item("experience", { bullets: ["a", "b", "c", "d", "e"] });
    const lib = [five];
    const out = reply([{ source_id: "c1", text: "", bullets: ["1", "2", "3", "4"], skills: [] }]);
    const r = assemble(lib, annotate(lib), out);
    expect(r.ok && r.doc.items[0]?.bullets).toEqual(["1", "2", "3", "4"]);
    const over = reply([
      { source_id: "c1", text: "", bullets: ["1", "2", "3", "4", "5", "6"], skills: [] },
    ]);
    const r2 = assemble(lib, annotate(lib), over);
    expect(r2.ok && r2.doc.items[0]?.bullets).toHaveLength(5);
  });

  it("keeps the model order inside a kind and orders kinds as the library does", () => {
    const [globex, initech, platform] = all();
    const doc = built(reply([platform, initech, globex].filter(Boolean) as TailorOutput["items"]));
    expect(doc.items.map((i) => i.sourceId)).toEqual([
      SAMPLE_IDS.initech,
      SAMPLE_IDS.globex,
      SAMPLE_IDS.platform,
      SAMPLE_IDS.bsc,
      SAMPLE_IDS.msc,
      SAMPLE_IDS.aws,
      SAMPLE_IDS.backend,
      SAMPLE_IDS.tools,
      SAMPLE_IDS.english,
    ]);
  });

  it("rejects an unknown id", () => {
    const out = reply([...all(), { source_id: "c99", text: "", bullets: [], skills: [] }]);
    expect(assemble(library, ids, out)).toEqual({ ok: false, reason: "unknown_id" });
  });

  it("rejects a duplicate id", () => {
    const out = reply([...all(), ...all().slice(0, 1)]);
    expect(assemble(library, ids, out)).toEqual({ ok: false, reason: "duplicate_id" });
  });

  it("rejects a document the schema refuses", () => {
    expect(assemble(library, ids, reply(all(), { headline: "x".repeat(201) }))).toEqual({
      ok: false,
      reason: "schema",
    });
  });

  const stackOf = (kind: "experience" | "project" | "skill_group", returned: string[]) => {
    const fields =
      kind === "skill_group"
        ? { title: "Tools", skills: ["Java", "Go", "Kafka"] }
        : { title: "Role", organisation: "Acme", startYear: 2020, skills: ["Java", "Go", "Kafka"] };
    const source = item(kind, fields);
    const r = assemble(
      [source],
      annotate([source]),
      reply([{ source_id: "c1", text: "", bullets: [], skills: returned }]),
    );
    if (!r.ok) throw new Error(r.reason);
    return r.doc.items[0]?.skills;
  };

  it("keeps exactly the CV stack entries of every item", () => {
    for (const kind of ["experience", "project", "skill_group"] as const) {
      const stack = stackOf(kind, ["Kafka", "Rust", "go", "Kafka"]) ?? [];
      expect([...stack].sort(), kind).toEqual(["Go", "Java", "Kafka"]);
    }
  });

  it("keeps a CV stack entry repeated in the CV once per occurrence", () => {
    const role = item("experience", {
      title: "Role",
      organisation: "Acme",
      startYear: 2020,
      skills: ["Go", "GO", "Java", "Go"],
    });
    const r = assemble(
      [role],
      annotate([role]),
      reply([{ source_id: "c1", text: "", bullets: [], skills: ["java", "go"] }]),
    );
    if (!r.ok) throw new Error(r.reason);
    expect(r.doc.items[0]?.skills).toEqual(["Java", "Go", "GO", "Go"]);
  });

  it("keeps an item's text empty when the CV has none", () => {
    const role = item("experience", {
      title: "Software Engineer",
      organisation: "Contoso",
      startYear: 2017,
      text: "",
      bullets: ["Worked on the order service"],
    });
    const r = assemble(
      [role],
      annotate([role]),
      reply([
        {
          source_id: "c1",
          text: "Software Engineer at Contoso. Contributed to it.",
          bullets: ["Developed the order service"],
          skills: [],
        },
      ]),
    );
    if (!r.ok) throw new Error(r.reason);
    expect(r.doc.items[0]?.text).toBe("");
    expect(r.doc.items[0]?.bullets).toEqual(["Developed the order service"]);
  });

  it("never stores more bullets than the CV item has", () => {
    const role = item("experience", {
      title: "Role",
      organisation: "Acme",
      startYear: 2020,
      bullets: ["A", "B"],
    });
    const r = assemble(
      [role],
      annotate([role]),
      reply([{ source_id: "c1", text: "", bullets: ["X", "Y", "Z"], skills: [] }]),
    );
    if (!r.ok) throw new Error(r.reason);
    expect(r.doc.items[0]?.bullets).toEqual(["X", "Y"]);
  });

  it("keeps the CV text when the model returns none", () => {
    const role = item("experience", {
      title: "Role",
      organisation: "Acme",
      startYear: 2020,
      text: "Works on the payments platform.",
    });
    const r = assemble(
      [role],
      annotate([role]),
      reply([{ source_id: "c1", text: "", bullets: [], skills: [] }]),
    );
    if (!r.ok) throw new Error(r.reason);
    expect(r.doc.items[0]?.text).toBe("Works on the payments platform.");
  });

  it("stores the stack in the model's order", () => {
    expect(stackOf("experience", ["Kafka", "Java", "Go"])).toEqual(["Kafka", "Java", "Go"]);
  });

  it("appends left-out stack entries in CV order", () => {
    expect(stackOf("experience", ["Kafka"])).toEqual(["Kafka", "Java", "Go"]);
  });

  it("drops a stack entry the CV item lacks", () => {
    expect(stackOf("experience", ["Rust", "go", "Java", "Kafka"])).toEqual(["Go", "Java", "Kafka"]);
  });

  it("keeps a repeated stack entry once", () => {
    expect(stackOf("experience", ["Go", "Kafka", "GO", "Java", "Kafka"])).toEqual([
      "Go",
      "Kafka",
      "Java",
    ]);
  });

  it("keeps a skill group's library body whatever the model returns", () => {
    const skills = item("skill_group", { title: "Tools", skills: ["Git"] });
    const map = annotate([skills]);
    const r = assemble(
      [skills],
      map,
      reply([{ source_id: "c1", text: "invented", bullets: ["invented"], skills: [] }]),
    );
    expect(r.ok && r.doc.items[0]).toMatchObject({ text: "", bullets: [], skills: ["Git"] });
  });

  it("reports the items it restored in library order", () => {
    const r = assemble(
      library,
      ids,
      reply(
        all().filter(
          (o) => ![tag(SAMPLE_IDS.initech), tag(SAMPLE_IDS.english)].includes(o.source_id),
        ),
      ),
    );
    if (!r.ok) throw new Error(r.reason);
    expect(r.restored.map((i) => i.id)).toEqual([SAMPLE_IDS.initech, SAMPLE_IDS.english]);
    const full = assemble(library, ids, reply(all()));
    if (!full.ok) throw new Error(full.reason);
    expect(full.restored).toEqual([]);
  });
});
