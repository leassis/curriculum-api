import { describe, expect, it } from "vitest";
import { ApplicationService } from "../../../src/services/application.service";
import { NotFoundError, ValidationError } from "../../../src/services/errors";
import { SettingsService } from "../../../src/services/settings.service";
import { FakeApplicationRepo } from "../../support/application.fake";
import { resolvedConfig } from "../../support/config";
import { FakeSettingsRepo } from "../../support/fakes/settings.fake";

const RESUME_ID = "00000000-0000-4000-8000-0000000000a1";
const MISSING_ID = "00000000-0000-4000-8000-0000000000ff";

function setup(settingsRows: Record<string, string> = {}) {
  const resumes = new Set([RESUME_ID]);
  const repo = new FakeApplicationRepo((id) => resumes.has(id));
  const settings = new SettingsService(new FakeSettingsRepo(settingsRows), resolvedConfig());
  const service = new ApplicationService(repo, settings);
  const statusId = (name: string) => {
    const found = repo.statuses.find((s) => s.name === name);
    if (!found) throw new Error(`Missing status ${name}`);
    return found.id;
  };
  return { repo, settings, service, statusId, resumes };
}

describe("ApplicationService (S1)", () => {
  it("adds valid updates with empty, multiline and 2000-char comments (criteria 3, 5)", async () => {
    const { service, statusId } = setup({ "admin.timezone": "America/Sao_Paulo" });
    const t1 = await service.add(RESUME_ID, {
      statusId: statusId("Applied"),
      occurredAt: "2027-01-15T18:00",
      comment: "  ",
    });
    expect(t1).toHaveLength(1);
    expect(t1[0]?.comment).toBe("");
    expect(t1[0]?.occurredAt.toISOString()).toBe("2027-01-15T21:00:00.000Z");

    const maxComment = "a".repeat(2000);
    const t2 = await service.add(RESUME_ID, {
      statusId: statusId("Offer"),
      occurredAt: "2027-02-01T10:00",
      comment: `  ${maxComment}  `,
    });
    expect(t2[0]?.comment).toBe(maxComment);
  });

  it("rejects missing or archived statusId and stores nothing (criterion 4)", async () => {
    const { service, repo, statusId } = setup();
    const offer = repo.statuses.find((s) => s.name === "Offer");
    if (!offer) throw new Error("missing Offer");
    offer.archivedAt = new Date("2026-12-01T00:00:00Z");

    for (const bad of ["", "nope", MISSING_ID, statusId("Offer")]) {
      const err = await service
        .add(RESUME_ID, { statusId: bad, occurredAt: "2027-01-10T14:00", comment: "" })
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).message).toContain("statusId");
    }
    expect(repo.updates).toHaveLength(0);
  });

  it("rejects comments longer than 2000 characters after trimming (criterion 5)", async () => {
    const { service, repo, statusId } = setup();
    const err = await service
      .add(RESUME_ID, {
        statusId: statusId("Applied"),
        occurredAt: "2027-01-10T14:00",
        comment: "a".repeat(2001),
      })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ValidationError);
    expect((err as ValidationError).message).toContain("comment");
    expect(repo.updates).toHaveLength(0);
  });

  it("rejects empty or invalid occurredAt and stores past/future valid dates (criterion 6)", async () => {
    const { service, repo, statusId } = setup();
    for (const bad of ["", "tomorrow", "2027-02-30T10:00"]) {
      const err = await service
        .add(RESUME_ID, { statusId: statusId("Applied"), occurredAt: bad, comment: "" })
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).message).toContain("occurredAt");
    }
    expect(repo.updates).toHaveLength(0);

    await service.add(RESUME_ID, {
      statusId: statusId("Applied"),
      occurredAt: "2020-01-10T14:00",
      comment: "past",
    });
    await service.add(RESUME_ID, {
      statusId: statusId("Interview scheduled"),
      occurredAt: "2030-01-10T14:00",
      comment: "future",
    });
    expect(repo.updates).toHaveLength(2);
  });

  it("orders by occurredAt descending then createdAt descending (criterion 7)", async () => {
    const { service, statusId } = setup();
    await service.add(RESUME_ID, {
      statusId: statusId("Interview scheduled"),
      occurredAt: "2027-01-10T14:00",
      comment: "first",
    });
    await service.add(RESUME_ID, {
      statusId: statusId("Applied"),
      occurredAt: "2026-12-15T09:00",
      comment: "older event created later",
    });
    await service.add(RESUME_ID, {
      statusId: statusId("Technical interview"),
      occurredAt: "2027-01-10T14:00",
      comment: "same instant created later",
    });
    const list = await service.timeline(RESUME_ID);
    expect(list.map((e) => e.statusName)).toEqual([
      "Technical interview",
      "Interview scheduled",
      "Applied",
    ]);
    const current = await service.currentStatuses([RESUME_ID]);
    expect(current.get(RESUME_ID)?.statusName).toBe("Technical interview");
  });

  it("answers NotFoundError for an unknown or malformed resume id", async () => {
    const { service, statusId } = setup();
    for (const id of [MISSING_ID, "not-a-uuid"]) {
      await expect(service.timeline(id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(
        service.add(id, { statusId: statusId("Applied"), occurredAt: "2027-01-10T14:00" }),
      ).rejects.toBeInstanceOf(NotFoundError);
    }
  });
});
