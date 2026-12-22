import { beforeEach, describe, expect, it } from "vitest";
import { createTransactionRunner } from "../../../src/db/transaction";
import { ApplicationRepository } from "../../../src/repositories/application.repository";
import { ResumeRepository } from "../../../src/repositories/resume.repository";
import { signSession } from "../../../src/security/session";
import { ApplicationService } from "../../../src/services/application.service";
import { resolvedConfig } from "../../support/config";
import { resetDb, testDb } from "../../support/db";
import { createTestApp } from "../../support/test-app";

const db = testDb();

async function setup() {
  const config = resolvedConfig();
  const appRepo = new ApplicationRepository(db);
  const resumeRepo = new ResumeRepository(db);
  const base = createTestApp();
  const applications = new ApplicationService(
    appRepo,
    base.services.settings,
    createTransactionRunner(db, (tx) => ({ applications: new ApplicationRepository(tx) })),
  );
  const { app } = createTestApp({ services: { applications } });
  const cookie = `curr_admin=${await signSession({ scope: "admin" }, config.sessionSecret, 60)}`;
  const send = (method: string, path: string, fields: Record<string, string> = {}) =>
    app.request(path, {
      method,
      headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    });
  const get = (path: string) => app.request(path, { headers: { cookie } });
  return { app, applications, resumeRepo, send, get };
}

describe("application statuses integration (S3)", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  it("propagates rename to timeline and resumes list, enforces uniqueness, reorders, archives and unarchives last (criteria 16-20)", async () => {
    const s = await setup();
    const resume = await s.resumeRepo.insert({
      title: "Platform Engineer",
      company: "Acme",
      jobDescription: "Postgres",
      customInstructions: "",
    });
    const initial = await s.applications.statuses();
    const offer = initial.active.find((st) => st.name === "Offer");
    const applied = initial.active.find((st) => st.name === "Applied");
    if (!offer || !applied) throw new Error("missing seeded statuses");

    await s.applications.add(resume.id, {
      statusId: offer.id,
      occurredAt: "2026-12-20T10:00",
      comment: "Verbal offer",
    });

    expect((await s.send("POST", "/admin/settings/statuses", { name: "  offer  " })).status).toBe(
      400,
    );
    expect((await s.send("POST", "/admin/settings/statuses", { name: "Offer call" })).status).toBe(
      200,
    );
    expect(
      (await s.send("PUT", `/admin/settings/statuses/${offer.id}`, { name: "offer" })).status,
    ).toBe(200);
    expect(
      (await s.send("PUT", `/admin/settings/statuses/${offer.id}`, { name: "Final Offer" })).status,
    ).toBe(200);

    expect((await s.applications.timeline(resume.id))[0]?.statusName).toBe("Final Offer");
    expect(await (await s.get("/admin/resumes")).text()).toContain("Final Offer");

    expect(
      (await s.send("POST", `/admin/settings/statuses/${applied.id}/move`, { direction: "down" }))
        .status,
    ).toBe(200);
    expect((await s.applications.activeStatuses()).slice(0, 2).map((st) => st.name)).toEqual([
      "Interview scheduled",
      "Applied",
    ]);

    expect((await s.send("POST", `/admin/settings/statuses/${offer.id}/archive`)).status).toBe(200);
    expect((await s.applications.activeStatuses()).map((st) => st.name)).not.toContain(
      "Final Offer",
    );
    expect(await (await s.get("/admin/resumes")).text()).toContain("Final Offer");
    expect((await s.applications.timeline(resume.id))[0]?.statusName).toBe("Final Offer");

    expect((await s.send("POST", `/admin/settings/statuses/${offer.id}/unarchive`)).status).toBe(
      200,
    );
    expect((await s.applications.activeStatuses()).at(-1)?.name).toBe("Final Offer");
    expect((await s.send("DELETE", `/admin/settings/statuses/${offer.id}`)).status).toBe(404);
  });

  it("serializes concurrent moveStatus calls and preserves original archivedAt on repeat archive (S4-2, S4-5)", async () => {
    const s = await setup();
    const initial = await s.applications.statuses();
    const [first, second] = initial.active;
    if (!first || !second) throw new Error("missing seeded statuses");

    await Promise.all([
      s.applications.moveStatus(first.id, "down"),
      s.applications.moveStatus(second.id, "down"),
    ]);
    const active = await s.applications.activeStatuses();
    expect(active.map((st) => st.sortOrder)).toEqual(active.map((_, i) => i));

    const archived1 = await s.applications.archiveStatus(first.id);
    const archivedAt1 = archived1.archived.find((st) => st.id === first.id)?.archivedAt;
    const archived2 = await s.applications.archiveStatus(first.id);
    const archivedAt2 = archived2.archived.find((st) => st.id === first.id)?.archivedAt;
    expect(archivedAt1).toBeInstanceOf(Date);
    expect(archivedAt2).toEqual(archivedAt1);
  });
});
