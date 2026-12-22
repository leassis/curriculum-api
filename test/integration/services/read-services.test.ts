import { beforeEach, describe, expect, it } from "vitest";
import { createReadServices, NotFoundError } from "../../../src/index";
import { CareerRepository } from "../../../src/repositories/career.repository";
import { ProfileRepository } from "../../../src/repositories/profile.repository";
import { ResumeRepository } from "../../../src/repositories/resume.repository";
import { renderItemsMarkdown } from "../../../src/services/career/markdown";
import { sampleDocumentV2, sampleLibrary } from "../../support/career";
import { resetDb, TEST_DATABASE_URL, testDb } from "../../support/db";

describe("createReadServices (integration)", () => {
  beforeEach(() => resetDb());

  it("reads the sanitized profile from Postgres and omits id and system prompts", async () => {
    const profileRepo = new ProfileRepository(testDb());
    await profileRepo.upsert({
      fullName: "Ada Lovelace",
      headline: "Principal Systems Engineer",
      summary: "Builds reliable distributed systems.",
      additionalInformation: "Speaker and OSS maintainer.",
      lookingForwardNext: "Staff+ backend roles.",
      publicSystemPrompt: "INTERNAL_PUBLIC_PROMPT",
      recruiterSystemPrompt: "INTERNAL_RECRUITER_PROMPT",
      tailorSystemPrompt: "INTERNAL_TAILOR_PROMPT",
    });

    await using reader = createReadServices({ databaseUrl: TEST_DATABASE_URL });
    const profile = await reader.profile.get();

    expect(Object.keys(profile).sort()).toEqual([
      "additionalInformation",
      "fullName",
      "headline",
      "lookingForwardNext",
      "summary",
      "updatedAt",
    ]);
    expect(profile.fullName).toBe("Ada Lovelace");
    expect(profile.headline).toBe("Principal Systems Engineer");
    expect(profile.summary).toBe("Builds reliable distributed systems.");
    expect(profile.additionalInformation).toBe("Speaker and OSS maintainer.");
    expect(profile.lookingForwardNext).toBe("Staff+ backend roles.");
    expect(profile.updatedAt).toBeInstanceOf(Date);
    expect("id" in profile).toBe(false);
    expect("publicSystemPrompt" in profile).toBe(false);
    expect("recruiterSystemPrompt" in profile).toBe(false);
    expect("tailorSystemPrompt" in profile).toBe(false);
  });

  it("throws NotFoundError when profile table is empty", async () => {
    await using reader = createReadServices({ databaseUrl: TEST_DATABASE_URL });
    await expect(reader.profile.get()).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejects reads after close() and allows calling close() twice", async () => {
    const reader = createReadServices({ databaseUrl: TEST_DATABASE_URL });
    await reader.close();
    await expect(reader.close()).resolves.toBeUndefined();
    await expect(reader.profile.get()).rejects.toThrow(/closed/i);
    await expect(reader.career.library()).rejects.toThrow(/closed/i);
    await expect(reader.resumes.list()).rejects.toThrow(/closed/i);
    await expect(reader.resumes.get("00000000-0000-4000-8000-000000000001")).rejects.toThrow(
      /closed/i,
    );
  });

  it("reads an empty and populated career library, filters by kind, and renders markdown", async () => {
    await using reader = createReadServices({ databaseUrl: TEST_DATABASE_URL });

    expect(await reader.career.library()).toEqual({ version: 1, items: [] });
    expect(await reader.career.items()).toEqual([]);
    expect(await reader.career.markdown()).toBe("");

    const lib = sampleLibrary();
    const careerRepo = new CareerRepository(testDb());
    await careerRepo.ensureRow();
    await careerRepo.save(lib);

    expect(await reader.career.library()).toEqual(lib);
    expect((await reader.career.items({ kind: "experience" })).map((i) => i.title)).toEqual([
      "Staff Engineer",
      "Engineer",
    ]);
    expect(
      (await reader.career.items({ kind: ["experience", "project"] })).map((i) => i.title),
    ).toEqual(["Staff Engineer", "Engineer", "Open source CLI"]);
    expect(await reader.career.items({ kind: [] })).toEqual([]);
    expect(await reader.career.markdown()).toBe(renderItemsMarkdown(lib.items));
  });

  it("lists and fetches sanitized resumes newest-first and tolerates invalid structured jsonb", async () => {
    await using reader = createReadServices({ databaseUrl: TEST_DATABASE_URL });
    expect(await reader.resumes.list()).toEqual([]);

    const resumeRepo = new ResumeRepository(testDb());
    const doc = sampleDocumentV2();
    const firstCreated = await resumeRepo.insert({
      title: "Backend Staff",
      company: "Globex",
      jobDescription: "PRIVATE FULL JD",
      customInstructions: "PRIVATE STEERING",
      headerFields: ["email"],
      jobLink: "https://globex.example/jobs/42",
      recruiterName: "Jane Recruiter",
      notes: "Internal notes",
    });
    const first =
      (await resumeRepo.update(firstCreated.id, {
        model: "openai/gpt-5",
        structured: doc,
        score: 90,
        scoreRationale: "Great match",
        missingSkills: ["Rust"],
        omissions: [{ what: "Course", reason: "Space" }],
        jobDescriptionShort: "Backend role at Globex",
        jobAnalysis: { version: 1, requirements: [] },
      })) ?? firstCreated;
    const secondCreated = await resumeRepo.insert({
      title: "Corrupt Resume",
      company: null,
      jobDescription: "PRIVATE JD 2",
      customInstructions: "",
    });
    const second =
      (await resumeRepo.update(secondCreated.id, {
        structured: { version: 99, invalid: true },
      })) ?? secondCreated;

    const list = await reader.resumes.list();
    expect(list.map((r) => r.id)).toEqual([second.id, first.id]);
    expect(list[0]).toMatchObject({
      id: second.id,
      title: "Corrupt Resume",
      document: null,
      invalid: true,
      assessment: null,
    });
    expect(list[1]).toMatchObject({
      id: first.id,
      title: "Backend Staff",
      company: "Globex",
      model: "openai/gpt-5",
      document: doc,
      invalid: false,
      assessment: {
        score: 90,
        rationale: "Great match",
        missingSkills: ["Rust"],
        omissions: [{ what: "Course", reason: "Space" }],
      },
      jobDescriptionShort: "Backend role at Globex",
    });

    const fetched = await reader.resumes.get(first.id);
    expect(Object.keys(fetched).sort()).toEqual([
      "assessment",
      "company",
      "createdAt",
      "document",
      "id",
      "invalid",
      "jobDescriptionShort",
      "model",
      "title",
      "updatedAt",
    ]);
    for (const forbidden of [
      "recruiterName",
      "notes",
      "jobLink",
      "customInstructions",
      "headerFields",
      "jobDescription",
      "jobAnalysis",
    ]) {
      expect(forbidden in fetched).toBe(false);
    }

    await expect(reader.resumes.get("not-a-uuid")).rejects.toBeInstanceOf(NotFoundError);
    await expect(reader.resumes.get("00000000-0000-4000-8000-999999999999")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
