import { beforeEach, describe, expect, it } from "vitest";
import { createReadServices, NotFoundError } from "../../../src/index";
import { CareerRepository } from "../../../src/repositories/career.repository";
import { ProfileRepository } from "../../../src/repositories/profile.repository";
import { renderItemsMarkdown } from "../../../src/services/career/markdown";
import { sampleLibrary } from "../../support/career";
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
  });

  it("reads an empty and populated career library, filters by kind, and renders markdown", async () => {
    await using reader = createReadServices({ databaseUrl: TEST_DATABASE_URL });

    expect(await reader.career.library()).toEqual({ version: 1, items: [] });
    expect(await reader.career.items()).toEqual([]);
    expect(await reader.career.markdown()).toBe("");

    const lib = sampleLibrary();
    const careerRepo = new CareerRepository(testDb());
    await careerRepo.update(() => lib);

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
});
