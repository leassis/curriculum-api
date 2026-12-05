import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../../../src/services/errors";
import type { AgentResumeInput, AgentResumePatch } from "../../../src/services/resume.service";
import { EMPTY_LIBRARY } from "../../../src/services/resume.service";
import { EARLY_CAREER_YEAR_KEY } from "../../../src/services/settings-keys";
import { analysisReply, requirementOut } from "../../support/analysis";
import { SAMPLE_IDS, sampleLibrary } from "../../support/career";
import { FULL_NAME, JD, resumeSetup } from "../../support/resumes";

const MODEL = "mcp:claude-code";

function input(overrides: Partial<AgentResumeInput> = {}): AgentResumeInput {
  return {
    title: "Backend at Acme",
    jobDescription: JD,
    tailored: {
      headline: "Backend engineer",
      summary: "Ten years building payment systems.",
      items: sampleLibrary()
        .items.filter((i) => i.kind !== "skill_group")
        .map((i) => ({ source_id: i.id, text: i.text, bullets: i.bullets, skills: i.skills })),
      skill_groups: [{ title: "Backend", skills: ["TypeScript", "Postgres"] }],
    },
    ...overrides,
  };
}

const assessment = {
  score: 78,
  score_rationale: "Covers the core requirements.",
  missing_skills: ["Go"],
  omissions: [],
};

const withAnalysis = () =>
  analysisReply({
    requirements: [requirementOut({ evidence_ids: [SAMPLE_IDS.globex] })],
  });

async function rejected(run: Promise<unknown>): Promise<ValidationError> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationError);
    return error as ValidationError;
  }
  throw new Error("expected a ValidationError");
}

describe("resume agent writes", () => {
  it("createFromAgent stores the assembled document under the model", async () => {
    const { resumes, repo } = await resumeSetup();
    const created = await resumes.createFromAgent(input({ company: "Acme" }), MODEL);
    expect(repo.rows).toHaveLength(1);
    expect(created).toMatchObject({ title: "Backend at Acme", company: "Acme", model: MODEL });
    expect(created.jobDescription).toBe(JD);
    expect(created.document?.headline).toBe("Backend engineer");
    const globex = created.document?.items.find((i) => i.sourceId === SAMPLE_IDS.globex);
    expect(globex).toMatchObject({ title: "Staff Engineer", organisation: "Globex" });
    expect(created.assessment).toBeNull();
    expect(created.jobAnalysis).toBeNull();
    expect((await resumes.get(created.id)).document).toEqual(created.document);
  });

  it("createFromAgent marks early career from the settings year", async () => {
    const { resumes, settingsRepo } = await resumeSetup();
    settingsRepo.rows[EARLY_CAREER_YEAR_KEY] = "2020";
    const created = await resumes.createFromAgent(input(), MODEL);
    const marked = created.document?.items.filter((i) => i.earlyCareer).map((i) => i.sourceId);
    expect(marked).toEqual([SAMPLE_IDS.initech]);
  });

  it("createFromAgent marks early career by the settings year", async () => {
    const earlyFor = async (year: string) => {
      const { resumes, settingsRepo } = await resumeSetup();
      settingsRepo.rows[EARLY_CAREER_YEAR_KEY] = year;
      const created = await resumes.createFromAgent(input(), MODEL);
      return created.document?.items.filter((i) => i.earlyCareer).map((i) => i.sourceId);
    };
    // Initech ends in 2020; Globex is current and never early.
    expect(await earlyFor("2019")).toEqual([]);
    expect(await earlyFor("2020")).toEqual([SAMPLE_IDS.initech]);
    expect(await earlyFor("2021")).toEqual([SAMPLE_IDS.initech]);
  });

  it("createFromAgent rejects a failed tailor check and stores nothing", async () => {
    const { resumes, repo } = await resumeSetup();
    const first = input().tailored.items[0] as AgentResumeInput["tailored"]["items"][number];
    const twice = input({ tailored: { ...input().tailored, items: [first, first] } });
    const duplicate = await rejected(resumes.createFromAgent(twice, MODEL));
    expect(duplicate.message).toContain("Tailored document rejected");
    expect(duplicate.message).toContain("twice");
    const tooLong = input({ tailored: { ...input().tailored, headline: "x".repeat(201) } });
    const limits = await rejected(resumes.createFromAgent(tooLong, MODEL));
    expect(limits.message).toContain("Tailored document rejected");
    expect(limits.message).toContain("limits");
    expect(repo.rows).toEqual([]);
    expect(repo.inserts).toBe(0);
  });

  it("createFromAgent rejects an unknown library id and stores nothing", async () => {
    const { resumes, repo } = await resumeSetup();
    const bad = input({
      tailored: {
        ...input().tailored,
        items: [{ source_id: "c1", text: "", bullets: [], skills: [] }],
      },
    });
    const error = await rejected(resumes.createFromAgent(bad, MODEL));
    expect(error.message).toContain("Tailored document rejected");
    expect(error.message).toContain("not a Career Item");
    expect(repo.rows).toEqual([]);
    expect(repo.inserts).toBe(0);
  });

  it("createFromAgent rejects an empty title or job description", async () => {
    const { resumes, repo } = await resumeSetup();
    expect((await rejected(resumes.createFromAgent(input({ title: "  " }), MODEL))).message).toBe(
      "Title is required",
    );
    expect(
      (await rejected(resumes.createFromAgent(input({ jobDescription: "" }), MODEL))).message,
    ).toBe("Job Description is required");
    expect(repo.inserts).toBe(0);
  });

  it("createFromAgent rejects an empty library", async () => {
    const { resumes, repo } = await resumeSetup({ items: [] });
    const error = await rejected(resumes.createFromAgent(input(), MODEL));
    expect(error.message).toBe(EMPTY_LIBRARY);
    expect(repo.inserts).toBe(0);
  });

  it("createFromAgent rejects personal data and stores nothing", async () => {
    const { resumes, repo, addField } = await resumeSetup();
    await addField("EMAIL", "Email", "ada.private@example.com");
    const base = input();
    const leaks: Partial<AgentResumeInput>[] = [
      { title: "For ada.private@example.com" },
      { jobDescription: `${JD} Contact ada.private@example.com` },
      { tailored: { ...base.tailored, headline: "Mail ada.private@example.com" } },
      { tailored: { ...base.tailored, summary: `By ${FULL_NAME.toUpperCase()}` } },
      { notes: "ada.private@example.com" },
      { jobDescriptionShort: "- Email ada.private@example.com" },
      { assessment: { ...assessment, score_rationale: `Ask ${FULL_NAME}` } },
      {
        tailored: {
          ...base.tailored,
          items: base.tailored.items.map((o, i) =>
            i === 0 ? { ...o, bullets: ["Reach me at ada.private@example.com"] } : o,
          ),
        },
      },
    ];
    for (const leak of leaks) {
      await rejected(resumes.createFromAgent(input(leak), MODEL));
    }
    expect(repo.rows).toEqual([]);
    expect(repo.inserts).toBe(0);
  });

  it("createFromAgent validates tracking fields like the admin", async () => {
    const { resumes, repo } = await resumeSetup();
    const created = await resumes.createFromAgent(
      input({
        company: "  Acme  ",
        jobLink: " https://acme.test/jobs/1 ",
        recruiterName: " Pat ",
        notes: " Call back ",
      }),
      MODEL,
    );
    expect(created).toMatchObject({
      company: "Acme",
      jobLink: "https://acme.test/jobs/1",
      recruiterName: "Pat",
      notes: "Call back",
    });

    const bad: Partial<AgentResumeInput>[] = [
      { jobLink: "ftp://acme.test" },
      { jobLink: `https://acme.test/${"a".repeat(2000)}` },
      { recruiterName: "x".repeat(201) },
      { notes: "x".repeat(10_001) },
    ];
    for (const patch of bad) await rejected(resumes.createFromAgent(input(patch), MODEL));
    expect(repo.rows).toHaveLength(1);
  });

  it("createFromAgent stores a valid assessment and rejects an invalid one", async () => {
    const { resumes, repo } = await resumeSetup();
    const created = await resumes.createFromAgent(input({ assessment }), MODEL);
    expect(created.assessment).toMatchObject({
      score: 78,
      rationale: "Covers the core requirements.",
      missingSkills: ["Go"],
    });
    expect(repo.rows[0]?.score).toBe(78);

    for (const bad of [
      { ...assessment, score: 101 },
      { ...assessment, score_rationale: "" },
    ]) {
      const error = await rejected(resumes.createFromAgent(input({ assessment: bad }), MODEL));
      expect(error.message).toContain("assessment");
    }
    expect(repo.rows).toHaveLength(1);
  });

  it("createFromAgent bounds the short job description at 2000 characters", async () => {
    const { resumes, repo } = await resumeSetup();
    const created = await resumes.createFromAgent(
      input({ jobDescriptionShort: `  ${"😀".repeat(2000)}  ` }),
      MODEL,
    );
    expect(Array.from(created.jobDescriptionShort ?? "")).toHaveLength(2000);
    await rejected(
      resumes.createFromAgent(input({ jobDescriptionShort: "x".repeat(2001) }), MODEL),
    );
    expect(repo.rows).toHaveLength(1);
  });

  it("createFromAgent stores every personal info field as header", async () => {
    const { resumes, addField } = await resumeSetup();
    await addField("EMAIL", "Email", "ada.private@example.com", 1);
    await addField("PHONE", "Phone", "+55 11 91234-5678", 2);
    const created = await resumes.createFromAgent(input(), MODEL);
    expect(created.headerFields).toBeNull();
    expect((await resumes.printData(created.id)).header.map((h) => h.key)).toEqual([
      "EMAIL",
      "PHONE",
    ]);
  });

  it("createFromAgent stores a job analysis with its confirmed facts", async () => {
    const { resumes } = await resumeSetup();
    const created = await resumes.createFromAgent(
      input({ analysis: withAnalysis(), answers: { q1: "Six engineers" } }),
      MODEL,
    );
    expect(created.jobAnalysis).toMatchObject({
      version: 1,
      model: MODEL,
      facts: [{ questionId: "q1", answer: "Six engineers" }],
    });
    expect(created.jobAnalysis?.analysis.requirements[0]?.evidenceIds).toEqual([SAMPLE_IDS.globex]);
  });

  it("createFromAgent stores nothing when the job analysis or answers are rejected", async () => {
    const { resumes, repo } = await resumeSetup();
    const unknownEvidence = analysisReply({
      requirements: [requirementOut({ evidence_ids: ["c1"] })],
    });
    await rejected(resumes.createFromAgent(input({ analysis: unknownEvidence }), MODEL));
    await rejected(resumes.createFromAgent(input({ answers: { q1: "Six" } }), MODEL));
    await rejected(
      resumes.createFromAgent(
        input({ analysis: withAnalysis(), answers: { q1: "x".repeat(501) } }),
        MODEL,
      ),
    );
    expect(repo.rows).toEqual([]);
    expect(repo.inserts).toBe(0);
  });

  it("createFromAgent rejects a job analysis that holds personal data", async () => {
    const { resumes, repo } = await resumeSetup();
    const leaky = analysisReply({
      requirements: [requirementOut({ evidence_ids: [SAMPLE_IDS.globex] })],
      responsibilities: [`Report to ${FULL_NAME}`],
    });
    await rejected(resumes.createFromAgent(input({ analysis: leaky }), MODEL));
    expect(repo.inserts).toBe(0);
  });

  const UPDATER = "mcp:gemini-cli";

  async function seeded() {
    const setup = await resumeSetup();
    const created = await setup.resumes.createFromAgent(
      input({
        company: "Acme",
        jobLink: "https://acme.test/jobs/1",
        recruiterName: "Pat",
        notes: "First call done",
        assessment,
        jobDescriptionShort: "- Postgres\n- Remote",
        analysis: withAnalysis(),
        answers: { q1: "Six engineers" },
      }),
      MODEL,
    );
    return { ...setup, id: created.id, created };
  }

  const row = (repo: { rows: unknown[] }) => structuredClone(repo.rows[0]);

  it("updateFromAgent replaces the document under the tailor rules", async () => {
    const { resumes, repo, id, created } = await seeded();
    const tailored = {
      ...input().tailored,
      headline: "Platform lead",
      items: input().tailored.items.map((o) =>
        o.source_id === SAMPLE_IDS.globex ? { ...o, text: "New lead text." } : o,
      ),
    };
    const updated = await resumes.updateFromAgent(id, { tailored }, UPDATER);
    expect(updated.model).toBe(UPDATER);
    expect(updated.document?.headline).toBe("Platform lead");
    const globex = updated.document?.items.find((i) => i.sourceId === SAMPLE_IDS.globex);
    expect(globex).toMatchObject({
      text: "New lead text.",
      title: "Staff Engineer",
      organisation: "Globex",
    });
    expect(updated.document).not.toEqual(created.document);
    expect(repo.rows).toHaveLength(1);

    const before = row(repo);
    const bad = { ...tailored, items: [{ source_id: "c1", text: "", bullets: [], skills: [] }] };
    const error = await rejected(resumes.updateFromAgent(id, { tailored: bad }, UPDATER));
    expect(error.message).toContain("Tailored document rejected");
    expect(row(repo)).toEqual(before);
  });

  it("updateFromAgent keeps the fields not given", async () => {
    const { resumes, id, created } = await seeded();
    const updated = await resumes.updateFromAgent(id, { notes: "Second call booked" }, UPDATER);
    expect(updated.notes).toBe("Second call booked");
    expect({ ...updated, notes: created.notes, updatedAt: created.updatedAt }).toEqual(created);
    expect(updated.model).toBe(MODEL);
  });

  it("updateFromAgent replaces only the given tracking, assessment and short job description", async () => {
    const { resumes, id, created } = await seeded();
    const updated = await resumes.updateFromAgent(
      id,
      {
        title: " Renamed ",
        company: "",
        jobDescription: "New JD for a platform role.",
        jobLink: "https://acme.test/jobs/2",
        recruiterName: "Sam",
        jobDescriptionShort: "- Platform",
        assessment: { ...assessment, score: 91, missing_skills: ["Go", "Elixir"] },
      },
      UPDATER,
    );
    expect(updated).toMatchObject({
      title: "Renamed",
      company: null,
      jobDescription: "New JD for a platform role.",
      jobLink: "https://acme.test/jobs/2",
      recruiterName: "Sam",
      jobDescriptionShort: "- Platform",
      notes: "First call done",
      model: MODEL,
    });
    expect(updated.assessment).toMatchObject({ score: 91, missingSkills: ["Go", "Elixir"] });
    expect(updated.document).toEqual(created.document);
    expect(updated.jobAnalysis).toEqual(created.jobAnalysis);
  });

  it("updateFromAgent leaves the resume unchanged on any invalid field", async () => {
    const { resumes, repo, id, addField } = await seeded();
    await addField("EMAIL", "Email", "ada.private@example.com");
    const before = row(repo);
    const valid = { notes: "A valid change", tailored: input().tailored };
    const invalid: AgentResumePatch[] = [
      { title: " " },
      { jobDescription: "" },
      { jobLink: "ftp://acme.test" },
      { recruiterName: "x".repeat(201) },
      { notes: "reach ada.private@example.com" },
      { jobDescriptionShort: "x".repeat(2001) },
      { assessment: { ...assessment, score: 101 } },
      { analysis: analysisReply({ requirements: [requirementOut({ evidence_ids: ["c1"] })] }) },
      { answers: { q9: "No such question" } },
      { answers: { q1: "x".repeat(501) } },
      { tailored: { ...input().tailored, summary: `By ${FULL_NAME}` } },
    ];
    for (const bad of invalid) {
      await rejected(resumes.updateFromAgent(id, { ...valid, ...bad }, UPDATER));
      expect(row(repo)).toEqual(before);
    }
  });

  it("updateFromAgent rejects answers without a job analysis", async () => {
    const { resumes, repo } = await resumeSetup();
    const { id } = await resumes.createFromAgent(input(), MODEL);
    const before = row(repo);
    const error = await rejected(resumes.updateFromAgent(id, { answers: { q1: "Six" } }, UPDATER));
    expect(error.message).toContain("Send a Job Analysis before its answers");
    expect(row(repo)).toEqual(before);
  });

  it("updateFromAgent checks answers alone against the stored analysis", async () => {
    const { resumes, id, created } = await seeded();
    const updated = await resumes.updateFromAgent(
      id,
      { answers: { q1: "Eight engineers" } },
      UPDATER,
    );
    expect(updated.jobAnalysis?.facts).toEqual([
      {
        questionId: "q1",
        question: "How many engineers did you lead?",
        answer: "Eight engineers",
      },
    ]);
    expect(updated.jobAnalysis?.analysis).toEqual(created.jobAnalysis?.analysis);
    expect(updated.jobAnalysis?.model).toBe(MODEL);
  });

  it("updateFromAgent stores a new analysis with no facts", async () => {
    const { resumes, id, created } = await seeded();
    expect(created.jobAnalysis?.facts).toHaveLength(1);
    const next = analysisReply({
      position_title: "Platform Engineer",
      requirements: [requirementOut({ evidence_ids: [SAMPLE_IDS.globex] })],
    });
    const updated = await resumes.updateFromAgent(id, { analysis: next }, UPDATER);
    expect(updated.jobAnalysis).toMatchObject({ model: UPDATER, facts: [] });
    expect(updated.jobAnalysis?.analysis.positionTitle).toBe("Platform Engineer");
  });

  it("updateFromAgent returns Resume not found for an unknown id", async () => {
    const { resumes } = await seeded();
    for (const id of ["00000000-0000-4000-8000-0000000000ff", "not-a-uuid"]) {
      const run = resumes.updateFromAgent(id, { notes: "x" }, UPDATER);
      await expect(run).rejects.toBeInstanceOf(NotFoundError);
      await expect(run).rejects.toThrow("Resume not found");
    }
  });
});
