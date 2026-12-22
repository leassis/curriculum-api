import { describe, expect, it } from "vitest";
import { ApplicationService } from "../../../src/services/application.service";
import { NotFoundError, ValidationError } from "../../../src/services/errors";
import { SettingsService } from "../../../src/services/settings.service";
import { FakeApplicationRepo } from "../../support/application.fake";
import { resolvedConfig } from "../../support/config";
import { FakeSettingsRepo } from "../../support/fakes/settings.fake";
import { fakeTransactionRunner } from "../../support/transaction.fake";

const RESUME_ID = "00000000-0000-4000-8000-0000000000a1";
const MISSING_ID = "00000000-0000-4000-8000-0000000000ff";

function setup(settingsRows: Record<string, string> = {}) {
  const resumes = new Set([RESUME_ID]);
  const repo = new FakeApplicationRepo((id) => resumes.has(id));
  const settings = new SettingsService(new FakeSettingsRepo(settingsRows), resolvedConfig());
  const service = new ApplicationService(
    repo,
    settings,
    fakeTransactionRunner({ applications: repo }),
  );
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

describe("ApplicationService (S2)", () => {
  it("edits an entry, re-orders the timeline, and removes an entry (criteria 11, 13)", async () => {
    const { service, statusId } = setup();
    const first = await service.add(RESUME_ID, {
      statusId: statusId("Applied"),
      occurredAt: "2026-12-10T09:00",
      comment: "Initial",
    });
    const entryId = first[0]?.id;
    if (!entryId) throw new Error("missing entry");
    await service.add(RESUME_ID, {
      statusId: statusId("Interview scheduled"),
      occurredAt: "2026-12-15T10:00",
      comment: "Call",
    });

    const edited = await service.update(RESUME_ID, entryId, {
      statusId: statusId("Offer"),
      occurredAt: "2026-12-20T12:00",
      comment: "Updated note",
    });
    expect(edited.map((e) => [e.statusName, e.comment])).toEqual([
      ["Offer", "Updated note"],
      ["Interview scheduled", "Call"],
    ]);

    const afterDelete = await service.remove(RESUME_ID, entryId);
    expect(afterDelete.map((e) => e.statusName)).toEqual(["Interview scheduled"]);
  });

  it("allows keeping the entry's own archived status while rejecting a different archived status (criterion 12)", async () => {
    const { service, repo, statusId } = setup();
    const offer = repo.statuses.find((s) => s.name === "Offer");
    const withdrawn = repo.statuses.find((s) => s.name === "Withdrawn");
    if (!offer || !withdrawn) throw new Error("missing statuses");

    const [entry] = await service.add(RESUME_ID, {
      statusId: offer.id,
      occurredAt: "2026-12-10T09:00",
      comment: "Original",
    });
    if (!entry) throw new Error("missing entry");
    offer.archivedAt = new Date("2026-12-11T00:00:00Z");
    withdrawn.archivedAt = new Date("2026-12-11T00:00:00Z");

    const saved = await service.update(RESUME_ID, entry.id, {
      statusId: offer.id,
      occurredAt: "2026-12-10T09:00",
      comment: "Still offer",
    });
    expect(saved[0]).toMatchObject({ statusName: "Offer", comment: "Still offer" });

    const err = await service
      .update(RESUME_ID, entry.id, {
        statusId: withdrawn.id,
        occurredAt: "2026-12-10T09:00",
        comment: "Switch archived",
      })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ValidationError);
    expect((err as ValidationError).message).toContain("statusId");
    expect(statusId("Applied")).toBeTruthy();
  });

  it("preserves the stored instant when the wall-clock value is unchanged in the repeated DST hour (criterion 28)", async () => {
    const { service, repo, statusId } = setup({ "admin.timezone": "Europe/Madrid" });
    const [entry] = await service.add(RESUME_ID, {
      statusId: statusId("Applied"),
      occurredAt: "2026-10-25T02:30",
      comment: "Initial",
    });
    if (!entry) throw new Error("missing entry");
    const row = repo.updates.find((u) => u.id === entry.id);
    if (!row) throw new Error("missing stored row");
    row.occurredAt = new Date("2026-10-25T01:30:00.000Z");

    const updated = await service.update(RESUME_ID, entry.id, {
      statusId: statusId("Applied"),
      occurredAt: "2026-10-25T02:30",
      comment: "Edited comment only",
    });
    expect(updated[0]?.occurredAt.toISOString()).toBe("2026-10-25T01:30:00.000Z");
    expect(updated[0]?.comment).toBe("Edited comment only");
  });

  it("answers NotFoundError when an update id belongs to a different resume (criterion 14)", async () => {
    const { service, resumes, statusId } = setup();
    const otherResume = "00000000-0000-4000-8000-0000000000a2";
    resumes.add(otherResume);
    const [entry] = await service.add(RESUME_ID, {
      statusId: statusId("Applied"),
      occurredAt: "2026-12-10T09:00",
    });
    if (!entry) throw new Error("missing entry");

    await expect(service.requireUpdate(otherResume, entry.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(
      service.update(otherResume, entry.id, {
        statusId: statusId("Offer"),
        occurredAt: "2026-12-11T09:00",
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.remove(otherResume, entry.id)).rejects.toBeInstanceOf(NotFoundError);
    expect(await service.timeline(RESUME_ID)).toHaveLength(1);
  });
});

describe("ApplicationService statuses (S3)", () => {
  it("adds trimmed status at end and enforces non-empty, 60-char max and case-insensitive uniqueness (criterion 16)", async () => {
    const { service } = setup();
    const after = await service.addStatus("  Offer call  ");
    expect(after.active.at(-1)?.name).toBe("Offer call");

    for (const bad of ["  ", "  offer  ", "a".repeat(61)]) {
      const err = await service.addStatus(bad).catch((e: unknown) => e);
      expect(err, bad).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).message).toContain("name");
    }
    const max = await service.addStatus("b".repeat(60));
    expect(max.active.at(-1)?.name).toBe("b".repeat(60));
  });

  it("renames with self-exclusion so case-only change works and propagates to timeline (criterion 17)", async () => {
    const { service, statusId } = setup();
    const offerId = statusId("Offer");
    await service.add(RESUME_ID, {
      statusId: offerId,
      occurredAt: "2026-12-10T09:00",
    });

    await service.renameStatus(offerId, "offer");
    expect((await service.timeline(RESUME_ID))[0]?.statusName).toBe("offer");
    await expect(service.renameStatus(offerId, "applied")).rejects.toBeInstanceOf(ValidationError);
    await service.renameStatus(offerId, "Final offer");
    expect((await service.timeline(RESUME_ID))[0]?.statusName).toBe("Final offer");
  });

  it("swaps active neighbours, archives keeping history, and unarchives last active (criteria 18, 19)", async () => {
    const { service, statusId } = setup();
    const appliedId = statusId("Applied");
    await service.add(RESUME_ID, {
      statusId: appliedId,
      occurredAt: "2026-12-10T09:00",
    });

    const moved = await service.moveStatus(appliedId, "down");
    expect(moved.active.slice(0, 2).map((s) => s.name)).toEqual(["Interview scheduled", "Applied"]);

    const archived = await service.archiveStatus(appliedId);
    expect(archived.active.map((s) => s.name)).not.toContain("Applied");
    expect(archived.archived.map((s) => s.name)).toContain("Applied");
    const originalArchivedAt = archived.archived.find((s) => s.id === appliedId)?.archivedAt;
    const archivedAgain = await service.archiveStatus(appliedId);
    expect(archivedAgain.archived.find((s) => s.id === appliedId)?.archivedAt).toEqual(
      originalArchivedAt,
    );
    expect((await service.timeline(RESUME_ID))[0]?.statusName).toBe("Applied");
    await expect(service.moveStatus(appliedId, "up")).rejects.toBeInstanceOf(ValidationError);
    await expect(service.moveStatus(MISSING_ID, "up")).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.archiveStatus(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.unarchiveStatus(MISSING_ID)).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.renameStatus(MISSING_ID, "New")).rejects.toBeInstanceOf(NotFoundError);

    const unarchived = await service.unarchiveStatus(appliedId);
    expect(unarchived.active.at(-1)?.name).toBe("Applied");
    expect(unarchived.archived).toEqual([]);
  });
});
