import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { renderItemsMarkdown } from "../../../src/services/career/markdown";
import { NotFoundError } from "../../../src/services/errors";
import {
  createReadOnlyCareerService,
  createReadOnlyProfileService,
  createReadOnlyResumeService,
} from "../../../src/services/read-only.service";
import { item, sampleDocumentV2, sampleLibrary } from "../../support/career";
import { FakeCareerRepo } from "../../support/fakes/career.fake";
import { FakeProfileRepo, profileInput } from "../../support/fakes/profile.fake";
import { FakeResumeRepo } from "../../support/resume.fake";

describe("ReadOnlyProfileService", () => {
  it("projects only the 6 public profile fields and omits id and system prompts", async () => {
    const repo = new FakeProfileRepo();
    const updatedAt = new Date("2026-05-01T12:00:00.000Z");
    repo.row = {
      ...profileInput,
      id: 1,
      summary: "Backend specialist",
      additionalInformation: "Open source contributor",
      lookingForwardNext: "Staff roles",
      publicSystemPrompt: "SECRET_PUBLIC_PROMPT",
      recruiterSystemPrompt: "SECRET_RECRUITER_PROMPT",
      tailorSystemPrompt: "SECRET_TAILOR_PROMPT",
      updatedAt,
    };

    const service = createReadOnlyProfileService(repo, () => {});
    const result = await service.get();

    expect(Object.keys(result).sort()).toEqual([
      "additionalInformation",
      "fullName",
      "headline",
      "lookingForwardNext",
      "summary",
      "updatedAt",
    ]);
    expect(result).toEqual({
      fullName: "Ada",
      headline: "Engineer",
      summary: "Backend specialist",
      additionalInformation: "Open source contributor",
      lookingForwardNext: "Staff roles",
      updatedAt,
    });
    expect("id" in result).toBe(false);
    expect("publicSystemPrompt" in result).toBe(false);
    expect("recruiterSystemPrompt" in result).toBe(false);
    expect("tailorSystemPrompt" in result).toBe(false);
  });

  it("throws NotFoundError when no profile row exists", async () => {
    const repo = new FakeProfileRepo();
    const service = createReadOnlyProfileService(repo, () => {});

    await expect(service.get()).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejects without querying the repository when closed", async () => {
    const find = vi.fn();
    const service = createReadOnlyProfileService({ find }, () => {
      throw new Error("Read services handle is closed");
    });

    await expect(service.get()).rejects.toThrow(/closed/i);
    expect(find).not.toHaveBeenCalled();
  });

  it("exposes only read methods on the profile sub-service", () => {
    const repo = new FakeProfileRepo();
    const service = createReadOnlyProfileService(repo, () => {});

    expect(Object.keys(service)).toEqual(["get"]);
    expect("update" in service).toBe(false);
    expect("upsert" in service).toBe(false);
  });
});

describe("ReadOnlyCareerService", () => {
  it("returns an empty CareerLibrary when the store is empty", async () => {
    const repo = new FakeCareerRepo();
    const service = createReadOnlyCareerService(repo, () => {});

    await expect(service.library()).resolves.toEqual({ version: 1, items: [] });
    await expect(service.items()).resolves.toEqual([]);
    await expect(service.markdown()).resolves.toBe("");
  });

  it("throws a ZodError when stored career library jsonb is invalid", async () => {
    const repo = new FakeCareerRepo({ version: 99, items: "not-an-array" });
    const service = createReadOnlyCareerService(repo, () => {});

    await expect(service.library()).rejects.toBeInstanceOf(ZodError);
    await expect(service.items()).rejects.toBeInstanceOf(ZodError);
    await expect(service.markdown()).rejects.toBeInstanceOf(ZodError);
  });

  it("filters items by single kind, multiple kinds in stored order, empty array, or no filter", async () => {
    const exp1 = item("experience", { title: "Staff Engineer" });
    const proj1 = item("project", { title: "CLI Tool" });
    const edu1 = item("education", { title: "BSc CS" });
    const exp2 = item("experience", { title: "Senior Engineer" });
    const repo = new FakeCareerRepo({ version: 1, items: [exp1, proj1, edu1, exp2] });
    const service = createReadOnlyCareerService(repo, () => {});

    expect(await service.items()).toEqual([exp1, proj1, edu1, exp2]);
    expect(await service.items({})).toEqual([exp1, proj1, edu1, exp2]);
    expect(await service.items({ kind: "experience" })).toEqual([exp1, exp2]);
    expect(await service.items({ kind: ["project", "experience"] })).toEqual([exp1, proj1, exp2]);
    expect(await service.items({ kind: [] })).toEqual([]);
  });

  it("renders markdown identical to renderItemsMarkdown", async () => {
    const lib = sampleLibrary();
    const repo = new FakeCareerRepo(lib);
    const service = createReadOnlyCareerService(repo, () => {});

    await expect(service.markdown()).resolves.toBe(renderItemsMarkdown(lib.items));
  });

  it("rejects without querying the repository when closed", async () => {
    const get = vi.fn();
    const service = createReadOnlyCareerService({ get }, () => {
      throw new Error("Read services handle is closed");
    });

    await expect(service.library()).rejects.toThrow(/closed/i);
    await expect(service.items()).rejects.toThrow(/closed/i);
    await expect(service.markdown()).rejects.toThrow(/closed/i);
    expect(get).not.toHaveBeenCalled();
  });

  it("exposes only read methods on the career sub-service", () => {
    const repo = new FakeCareerRepo();
    const service = createReadOnlyCareerService(repo, () => {});

    expect(Object.keys(service).sort()).toEqual(["items", "library", "markdown"]);
    expect("add" in service).toBe(false);
    expect("edit" in service).toBe(false);
    expect("remove" in service).toBe(false);
    expect("saveMarkdown" in service).toBe(false);
    expect("importText" in service).toBe(false);
  });
});

const READ_ONLY_RESUME_KEYS = [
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
];

const PRIVATE_RESUME_KEYS = [
  "recruiterName",
  "notes",
  "jobLink",
  "customInstructions",
  "headerFields",
  "jobDescription",
  "jobAnalysis",
  "structured",
  "score",
  "scoreRationale",
  "missingSkills",
  "omissions",
];

describe("ReadOnlyResumeService", () => {
  it("lists resumes newest-first with exact 10 sanitized keys and no private fields", async () => {
    const repo = new FakeResumeRepo();
    const doc = sampleDocumentV2();
    const olderCreated = await repo.insert({
      title: "Older Role",
      company: "Acme",
      jobDescription: "PRIVATE FULL JD",
      customInstructions: "PRIVATE INSTRUCTIONS",
      headerFields: ["email"],
      jobLink: "https://example.com/private-job",
      recruiterName: "Secret Recruiter",
      notes: "Private notes",
    });
    const older =
      (await repo.update(olderCreated.id, {
        model: "anthropic/claude-sonnet",
        structured: doc,
        score: 85,
        scoreRationale: "Strong fit",
        missingSkills: ["Go"],
        omissions: [{ what: "Old internship", reason: "Not relevant" }],
        jobDescriptionShort: "Short JD",
        jobAnalysis: { version: 1, requirements: [] },
      })) ?? olderCreated;
    const newer = await repo.insert({
      title: "Newer Role",
      company: null,
      jobDescription: "ANOTHER PRIVATE JD",
      customInstructions: "",
    });

    const service = createReadOnlyResumeService(repo, () => {});
    const list = await service.list();

    expect(list.map((r) => r.id)).toEqual([newer.id, older.id]);
    for (const entry of list) {
      expect(Object.keys(entry).sort()).toEqual(READ_ONLY_RESUME_KEYS);
      for (const forbidden of PRIVATE_RESUME_KEYS) {
        expect(forbidden in entry).toBe(false);
      }
    }
    expect(list[0]).toMatchObject({
      id: newer.id,
      title: "Newer Role",
      company: null,
      model: null,
      document: null,
      invalid: false,
      assessment: null,
      jobDescriptionShort: null,
    });
    expect(list[1]).toMatchObject({
      id: older.id,
      title: "Older Role",
      company: "Acme",
      model: "anthropic/claude-sonnet",
      document: doc,
      invalid: false,
      assessment: {
        score: 85,
        rationale: "Strong fit",
        missingSkills: ["Go"],
        omissions: [{ what: "Old internship", reason: "Not relevant" }],
      },
      jobDescriptionShort: "Short JD",
    });
  });

  it("returns empty array when no resumes exist", async () => {
    const repo = new FakeResumeRepo();
    const service = createReadOnlyResumeService(repo, () => {});

    await expect(service.list()).resolves.toEqual([]);
  });

  it("fetches a single sanitized resume by UUID and throws NotFoundError for non-UUID or missing UUID", async () => {
    const repo = new FakeResumeRepo();
    const created = await repo.insert({
      title: "Staff Role",
      company: "Globex",
      jobDescription: "SECRET JD",
      customInstructions: "SECRET",
      recruiterName: "Alice",
      notes: "Internal",
      jobLink: "https://globex.example/jobs/1",
    });
    const findSpy = vi.spyOn(repo, "find");
    const service = createReadOnlyResumeService(repo, () => {});

    await expect(service.get("not-a-uuid")).rejects.toBeInstanceOf(NotFoundError);
    expect(findSpy).not.toHaveBeenCalled();

    await expect(service.get("00000000-0000-4000-8000-999999999999")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(findSpy).toHaveBeenCalledTimes(1);

    const found = await service.get(created.id);
    expect(Object.keys(found).sort()).toEqual(READ_ONLY_RESUME_KEYS);
    expect(found.id).toBe(created.id);
    expect(found.title).toBe("Staff Role");
    for (const forbidden of PRIVATE_RESUME_KEYS) {
      expect(forbidden in found).toBe(false);
    }
  });

  it("tolerates invalid structured jsonb without throwing on list() or get()", async () => {
    const repo = new FakeResumeRepo();
    const badCreated = await repo.insert({
      title: "Corrupt Resume",
      company: "Broken Co",
      jobDescription: "JD",
      customInstructions: "",
    });
    const bad =
      (await repo.update(badCreated.id, {
        structured: { version: 99, broken: true },
        score: 50,
        scoreRationale: "Partial",
        missingSkills: [],
        omissions: "not-an-array",
      })) ?? badCreated;
    const service = createReadOnlyResumeService(repo, () => {});

    const [listed] = await service.list();
    expect(listed?.document).toBeNull();
    expect(listed?.invalid).toBe(true);
    expect(listed?.assessment).toEqual({
      score: 50,
      rationale: "Partial",
      missingSkills: [],
      omissions: [],
    });

    const fetched = await service.get(bad.id);
    expect(fetched.document).toBeNull();
    expect(fetched.invalid).toBe(true);
  });

  it("rejects without querying the repository when closed", async () => {
    const list = vi.fn();
    const find = vi.fn();
    const service = createReadOnlyResumeService({ list, find }, () => {
      throw new Error("Read services handle is closed");
    });

    await expect(service.list()).rejects.toThrow(/closed/i);
    await expect(service.get("00000000-0000-4000-8000-000000000001")).rejects.toThrow(/closed/i);
    expect(list).not.toHaveBeenCalled();
    expect(find).not.toHaveBeenCalled();
  });

  it("exposes only read methods on the resumes sub-service", () => {
    const repo = new FakeResumeRepo();
    const service = createReadOnlyResumeService(repo, () => {});

    expect(Object.keys(service).sort()).toEqual(["get", "list"]);
    expect("create" in service).toBe(false);
    expect("delete" in service).toBe(false);
    expect("generate" in service).toBe(false);
  });
});
