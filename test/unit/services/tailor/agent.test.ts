import { describe, expect, it } from "vitest";
import { type AgentTailored, agentDocument } from "../../../../src/services/tailor/agent";
import { item, SAMPLE_IDS, sampleLibrary } from "../../../support/career";

const library = sampleLibrary().items;

function tailored(overrides: Partial<AgentTailored> = {}): AgentTailored {
  return {
    headline: "Backend engineer",
    summary: "Ten years building payment systems.",
    items: library
      .filter((i) => i.kind !== "skill_group")
      .map((i) => ({ source_id: i.id, text: i.text, bullets: i.bullets, skills: i.skills })),
    skill_groups: [{ title: "Backend", skills: ["TypeScript", "Postgres"] }],
    ...overrides,
  };
}

const assessment = {
  score: 80,
  score_rationale: "Strong match.",
  missing_skills: ["Go", "TypeScript"],
  omissions: [{ what: "On-call bullet at Globex", reason: "Not relevant" }],
};

function ok(result: ReturnType<typeof agentDocument>) {
  if (!result.ok) throw new Error(`rejected: ${result.reason}`);
  return result;
}

describe("agentDocument", () => {
  it("copies title, organisation, dates and stack from the library", () => {
    const forged = tailored().items.map((o) =>
      o.source_id === SAMPLE_IDS.globex
        ? {
            ...o,
            title: "CEO",
            organisation: "Evil Corp",
            startYear: 1999,
            endYear: 2001,
            current: false,
            skills: ["Postgres", "COBOL", "TypeScript"],
          }
        : o,
    );
    const { doc } = ok(
      agentDocument(library, tailored({ items: forged }), { earlyCareer: new Set() }),
    );
    const globex = doc.items.find((i) => i.sourceId === SAMPLE_IDS.globex);
    expect(globex).toMatchObject({
      kind: "experience",
      title: "Staff Engineer",
      organisation: "Globex",
      startYear: 2020,
      startMonth: 1,
      endYear: null,
      current: true,
      skills: ["Postgres", "TypeScript"],
    });
  });

  it("takes the headline, summary, text and bullets from the agent", () => {
    const rewritten = tailored().items.map((o) =>
      o.source_id === SAMPLE_IDS.globex ? { ...o, text: "New text.", bullets: ["New bullet"] } : o,
    );
    const { doc } = ok(
      agentDocument(library, tailored({ items: rewritten, headline: "Platform lead" }), {
        earlyCareer: new Set(),
      }),
    );
    expect(doc.headline).toBe("Platform lead");
    const globex = doc.items.find((i) => i.sourceId === SAMPLE_IDS.globex);
    expect(globex?.text).toBe("New text.");
    expect(globex?.bullets).toEqual(["New bullet"]);
  });

  it("marks early career experience", () => {
    const { doc } = ok(
      agentDocument(library, tailored(), { earlyCareer: new Set([SAMPLE_IDS.initech]) }),
    );
    expect(doc.items.find((i) => i.sourceId === SAMPLE_IDS.initech)?.earlyCareer).toBe(true);
    expect(doc.items.find((i) => i.sourceId === SAMPLE_IDS.globex)?.earlyCareer).toBeFalsy();
  });

  it("returns no assessment when none is given", () => {
    const result = ok(agentDocument(library, tailored(), { earlyCareer: new Set() }));
    expect(result.assessment).toBeNull();
  });

  it("rejects an unknown library id", () => {
    const bad = tailored({
      items: [{ source_id: "c1", text: "", bullets: [], skills: [] }],
    });
    const result = agentDocument(library, bad, { earlyCareer: new Set() });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("not a Career Item");
  });

  it("rejects the same library id twice", () => {
    const first = tailored().items[0] as AgentTailored["items"][number];
    const result = agentDocument(library, tailored({ items: [first, first] }), {
      earlyCareer: new Set(),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("twice");
  });

  it("rejects a document that breaks the Resume Document limits", () => {
    const result = agentDocument(library, tailored({ headline: "x".repeat(201) }), {
      earlyCareer: new Set(),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("limits");
  });

  it("stores a valid assessment with missing skills the library lacks and the courses left out", () => {
    const result = ok(
      agentDocument(
        library,
        tailored({ items: tailored().items.filter((o) => o.source_id !== SAMPLE_IDS.course) }),
        { earlyCareer: new Set(), assessment },
      ),
    );
    expect(result.assessment).toMatchObject({
      score: 80,
      rationale: "Strong match.",
      missingSkills: ["Go"],
    });
    expect(result.assessment?.omissions).toEqual([
      { what: "On-call bullet at Globex", reason: "Not relevant" },
      { what: "Distributed Systems at Online School", reason: "Left out for this job." },
    ]);
  });

  it("rejects an assessment that fails the tailor's checks", () => {
    for (const bad of [
      { ...assessment, score: 101 },
      { ...assessment, score: 50.5 },
      { ...assessment, score_rationale: "" },
      { ...assessment, omissions: [{ what: "", reason: "r" }] },
    ]) {
      const result = agentDocument(library, tailored(), {
        earlyCareer: new Set(),
        assessment: bad,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toContain("assessment");
    }
  });

  it("restores the experience the agent leaves out", () => {
    const only = [item("experience", { id: SAMPLE_IDS.globex, title: "Staff Engineer" })];
    const gone = item("experience", { title: "Analyst", organisation: "Initech", startYear: 2000 });
    const { doc } = ok(
      agentDocument([...only, gone], tailored({ items: [] }), { earlyCareer: new Set() }),
    );
    expect(doc.items.map((i) => i.sourceId).sort()).toEqual([only[0]?.id, gone.id].sort());
  });
});
