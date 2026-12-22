import { beforeEach, describe, expect, it } from "vitest";
import { recruiterChats, tailoredResumes } from "../../../src/db/schema";
import { createTransactionRunner } from "../../../src/db/transaction";
import { CareerRepository } from "../../../src/repositories/career.repository";
import { PersonalInfoRepository } from "../../../src/repositories/personal-info.repository";
import { ProfileRepository } from "../../../src/repositories/profile.repository";
import { ResumeRepository } from "../../../src/repositories/resume.repository";
import { SettingsRepository } from "../../../src/repositories/settings.repository";
import { CareerService } from "../../../src/services/career.service";
import { ValidationError } from "../../../src/services/errors";
import { LlmService } from "../../../src/services/llm.service";
import { PersonalInfoService } from "../../../src/services/personal-info.service";
import { ProfileService } from "../../../src/services/profile.service";
import { ResumeService } from "../../../src/services/resume.service";
import { SettingsService } from "../../../src/services/settings.service";
import { sampleDocumentV2 as sampleDocument, sampleLibrary } from "../../support/career";
import { resolvedConfig, TEST_PII_KEY } from "../../support/config";
import { resetDb, testDb } from "../../support/db";
import { profileInput } from "../../support/fakes/profile.fake";
import { createRecordingModel } from "../../support/mock-llm";

const db = testDb();
const repo = new ResumeRepository(db);

const input = (title: string) => ({
  title,
  company: null,
  jobDescription: `jd ${title}`,
  customInstructions: "",
});

describe("resume repository", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  it("stores and reads job_analysis", async () => {
    const created = await repo.insert(input("analysed"));
    expect(created.jobAnalysis).toBeNull();
    const analysis = { requirements: [{ requirement: "TypeScript", priority: "must" }] };
    const updated = await repo.update(created.id, { jobAnalysis: analysis });
    expect(updated?.jobAnalysis).toEqual(analysis);
    expect((await repo.find(created.id))?.jobAnalysis).toEqual(analysis);
    const cleared = await repo.update(created.id, { jobAnalysis: null });
    expect(cleared?.jobAnalysis).toBeNull();
  });

  it("createFromAgent rolls back the inserted row when the patch step fails (S3-1)", async () => {
    const config = resolvedConfig({ models: { tailor: "vendor/tailor" } });
    const settings = new SettingsService(new SettingsRepository(db), config);
    const personalInfo = new PersonalInfoService(new PersonalInfoRepository(db), TEST_PII_KEY);
    const profileRepo = new ProfileRepository(db);
    await profileRepo.upsert({
      ...profileInput,
      fullName: "Ada Lovelace",
      headline: "Engineer",
      summary: "",
      additionalInformation: "",
      lookingForwardNext: "",
    });
    const profile = new ProfileService(profileRepo);
    const llm = new LlmService(config, settings, personalInfo, createRecordingModel().factory, {
      info: () => {},
      warn: () => {},
      error: () => {},
    });
    const careerRepo = new CareerRepository(db);
    const lib = sampleLibrary();
    await careerRepo.ensureRow();
    await careerRepo.save(lib);
    const career = new CareerService(
      careerRepo,
      personalInfo,
      profile,
      settings,
      llm,
      createTransactionRunner(db, (tx) => ({ career: new CareerRepository(tx) })),
    );
    const failingResumes = new ResumeService(
      repo,
      profile,
      settings,
      personalInfo,
      llm,
      career,
      createTransactionRunner(db, (tx) => {
        const inner = new ResumeRepository(tx);
        return {
          resumes: {
            list: () => inner.list(),
            find: (id) => inner.find(id),
            findForUpdate: (id) => inner.findForUpdate(id),
            insert: (row) => inner.insert(row),
            delete: (id) => inner.delete(id),
            update: async () => {
              throw new Error("simulated patch failure");
            },
          },
        };
      }),
    );

    const first = lib.items[0];
    await expect(
      failingResumes.createFromAgent(
        {
          title: "Agent Role",
          jobDescription: "Senior engineer",
          tailored: {
            headline: "Backend Engineer",
            summary: "Experienced.",
            items: first
              ? [{ source_id: first.id, text: first.text, bullets: first.bullets, skills: [] }]
              : [],
            skill_groups: [],
          },
        },
        "mcp:test",
      ),
    ).rejects.toThrow("simulated patch failure");
    expect(await repo.list()).toEqual([]);
  });

  it("serializes concurrent changeDocument and updateFromAgent calls (S3-2, S3-3)", async () => {
    const config = resolvedConfig({ models: { tailor: "vendor/tailor" } });
    const settings = new SettingsService(new SettingsRepository(db), config);
    const personalInfo = new PersonalInfoService(new PersonalInfoRepository(db), TEST_PII_KEY);
    const profileRepo = new ProfileRepository(db);
    await profileRepo.upsert({
      ...profileInput,
      fullName: "Ada Lovelace",
      headline: "Engineer",
      summary: "",
      additionalInformation: "",
      lookingForwardNext: "",
    });
    const profile = new ProfileService(profileRepo);
    const llm = new LlmService(config, settings, personalInfo, createRecordingModel().factory, {
      info: () => {},
      warn: () => {},
      error: () => {},
    });
    const careerRepo = new CareerRepository(db);
    const lib = sampleLibrary();
    await careerRepo.ensureRow();
    await careerRepo.save(lib);
    const career = new CareerService(
      careerRepo,
      personalInfo,
      profile,
      settings,
      llm,
      createTransactionRunner(db, (tx) => ({ career: new CareerRepository(tx) })),
    );
    const service = new ResumeService(
      repo,
      profile,
      settings,
      personalInfo,
      llm,
      career,
      createTransactionRunner(db, (tx) => ({ resumes: new ResumeRepository(tx) })),
    );

    const created = await repo.insert(input("concurrent"));
    await repo.update(created.id, { structured: sampleDocument() });

    await Promise.all([
      service.editHeader(created.id, { headline: "Updated Headline", summary: "Updated Summary" }),
      service.updateFromAgent(created.id, { title: "Updated Title" }, "mcp:test"),
    ]);

    const after = await service.get(created.id);
    expect(after.title).toBe("Updated Title");
    expect(after.document?.headline).toBe("Updated Headline");
    expect(after.document?.summary).toBe("Updated Summary");

    await expect(
      service.editHeader(created.id, { headline: "Ada Lovelace", summary: "Bad" }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect((await service.get(created.id)).document?.headline).toBe("Updated Headline");
  });

  it("lists newest first", async () => {
    await repo.insert(input("first"));
    await repo.insert(input("second"));
    await repo.insert(input("third"));
    expect((await repo.list()).map((r) => r.title)).toEqual(["third", "second", "first"]);
  });

  it("stores headerFields on insert and reads them back unchanged", async () => {
    const some = await repo.insert({ ...input("some"), headerFields: ["EMAIL", "PHONE"] });
    const none = await repo.insert({ ...input("none"), headerFields: [] });
    const all = await repo.insert(input("all"));
    expect(some.headerFields).toEqual(["EMAIL", "PHONE"]);
    expect(none.headerFields).toEqual([]);
    expect((await repo.find(some.id))?.headerFields).toEqual(["EMAIL", "PHONE"]);
    expect((await repo.find(none.id))?.headerFields).toEqual([]);
    expect((await repo.find(all.id))?.headerFields).toBeNull();
  });

  it("stores and updates the tracking fields", async () => {
    const plain = await repo.insert(input("plain"));
    expect(plain).toMatchObject({ jobLink: "", recruiterName: "", notes: "" });

    const tracked = await repo.insert({
      ...input("tracked"),
      jobLink: "https://jobs.example.com/1",
      recruiterName: "Grace",
      notes: "Applied",
    });
    expect(await repo.find(tracked.id)).toMatchObject({
      jobLink: "https://jobs.example.com/1",
      recruiterName: "Grace",
      notes: "Applied",
    });

    const updated = await repo.update(tracked.id, {
      jobLink: "https://jobs.example.com/2",
      recruiterName: "Ada",
      notes: "Interview",
    });
    expect(updated).toMatchObject({
      jobLink: "https://jobs.example.com/2",
      recruiterName: "Ada",
      notes: "Interview",
    });

    await repo.update(tracked.id, { model: "m/x" });
    expect(await repo.find(tracked.id)).toMatchObject({
      model: "m/x",
      jobLink: "https://jobs.example.com/2",
      recruiterName: "Ada",
      notes: "Interview",
    });
  });

  it("inserts, finds, updates and deletes a resume", async () => {
    const created = await repo.insert({
      title: "T",
      company: "Acme",
      jobDescription: "JD",
      customInstructions: "",
    });
    expect(created).toMatchObject({
      title: "T",
      company: "Acme",
      jobDescription: "JD",
      model: null,
      structured: null,
      headerFields: null,
    });
    expect(created).not.toHaveProperty("content");
    expect(await repo.find(created.id)).toMatchObject({ id: created.id });
    expect(await repo.find("00000000-0000-4000-8000-000000000000")).toBeNull();

    const updated = await repo.update(created.id, { structured: sampleDocument(), model: "m/x" });
    expect(updated).toMatchObject({ structured: sampleDocument(), model: "m/x" });
    expect(updated?.updatedAt.getTime()).toBeGreaterThan(created.updatedAt.getTime());
    expect(await repo.update("00000000-0000-4000-8000-000000000000", { model: "x" })).toBeNull();

    expect(await repo.delete(created.id)).toBe(true);
    expect(await repo.delete(created.id)).toBe(false);
    expect(await repo.list()).toEqual([]);
  });

  it("reads custom instructions as empty by default", async () => {
    // Inserted without the field, as a row from before the migration would be.
    const [row] = await db
      .insert(tailoredResumes)
      .values({ title: "old", jobDescription: "jd" })
      .returning();
    expect(row?.customInstructions).toBe("");
    expect((await repo.find(row?.id ?? ""))?.customInstructions).toBe("");
  });

  it("stores and updates custom instructions", async () => {
    const created = await repo.insert({ ...input("ci"), customInstructions: "One page" });
    expect(created.customInstructions).toBe("One page");
    const replaced = await repo.update(created.id, { customInstructions: "Lead with platform" });
    expect(replaced?.customInstructions).toBe("Lead with platform");
    const kept = await repo.update(created.id, { model: "m/y" });
    expect(kept).toMatchObject({ model: "m/y", customInstructions: "Lead with platform" });
  });

  it("stores null and array header fields", async () => {
    const created = await repo.insert(input("h"));
    expect(
      (await repo.update(created.id, { headerFields: ["EMAIL", "PHONE"] }))?.headerFields,
    ).toEqual(["EMAIL", "PHONE"]);
    expect((await repo.update(created.id, { headerFields: [] }))?.headerFields).toEqual([]);
    expect((await repo.update(created.id, { headerFields: null }))?.headerFields).toBeNull();
  });

  it("deletes a resume linked to a recruiter chat and nulls the link", async () => {
    const resume = await repo.insert(input("linked"));
    const [chat] = await db
      .insert(recruiterChats)
      .values({ token: "tok", recruiterName: "R", tailoredResumeId: resume.id })
      .returning();
    expect(await repo.delete(resume.id)).toBe(true);
    const rows = await db.select().from(recruiterChats);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.id).toBe(chat?.id);
    expect(rows[0]?.tailoredResumeId).toBeNull();
  });

  it("writes and reads back the resume document", async () => {
    const created = await repo.insert(input("doc"));
    expect(created.structured).toBeNull();
    const updated = await repo.update(created.id, { structured: sampleDocument(), model: "m/x" });
    expect(updated?.structured).toEqual(sampleDocument());
    expect((await repo.find(created.id))?.structured).toEqual(sampleDocument());
    expect((await repo.list())[0]?.structured).toEqual(sampleDocument());
    await repo.update(created.id, { model: "m/y" });
    expect((await repo.find(created.id))?.structured).toEqual(sampleDocument());
    await repo.update(created.id, { structured: null });
    expect((await repo.find(created.id))?.structured).toBeNull();
  });
});
