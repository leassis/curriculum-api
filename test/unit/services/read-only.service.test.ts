import { describe, expect, it, vi } from "vitest";
import { NotFoundError } from "../../../src/services/errors";
import { createReadOnlyProfileService } from "../../../src/services/read-only.service";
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
