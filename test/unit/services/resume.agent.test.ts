import { describe, expect, it } from "vitest";
import { ValidationError } from "../../../src/services/errors";
import type { AgentResumeInput } from "../../../src/services/resume.service";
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
});
