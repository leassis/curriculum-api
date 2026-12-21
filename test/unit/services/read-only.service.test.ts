import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { renderItemsMarkdown } from "../../../src/services/career/markdown";
import { NotFoundError } from "../../../src/services/errors";
import {
  createReadOnlyCareerService,
  createReadOnlyProfileService,
} from "../../../src/services/read-only.service";
import { item, sampleLibrary } from "../../support/career";
import { FakeCareerRepo } from "../../support/fakes/career.fake";
import { FakeProfileRepo, profileInput } from "../../support/fakes/profile.fake";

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
