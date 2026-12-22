import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { asc, eq, sql } from "drizzle-orm";
import { migrate as runMigrations } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, createDb } from "../../../src/db/client";
import { migrate } from "../../../src/db/migrate";
import { applicationStatuses, applicationUpdates, tailoredResumes } from "../../../src/db/schema";
import {
  DEFAULT_APPLICATION_STATUS_NAMES,
  pgErrorCode,
  TEST_DATABASE_URL,
  testDb,
} from "../../support/db";

const db = testDb();
const DRIZZLE = join(import.meta.dirname, "../../../drizzle");

function migrationsUpTo(last: number): string {
  const dir = mkdtempSync(join(tmpdir(), "drizzle-upto-"));
  cpSync(DRIZZLE, dir, { recursive: true });
  const journalPath = join(dir, "meta/_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8")) as {
    entries: { idx: number; tag: string }[];
  };
  journal.entries = journal.entries.filter((e) => e.idx <= last);
  writeFileSync(journalPath, JSON.stringify(journal));
  return dir;
}

describe("application timeline migration", () => {
  const tempFolders: string[] = [];

  beforeEach(async () => {
    await db.execute(sql.raw('DROP SCHEMA IF EXISTS "curriculum_api" CASCADE'));
  });

  afterAll(async () => {
    for (const dir of tempFolders) rmSync(dir, { recursive: true, force: true });
    await migrate(TEST_DATABASE_URL);
  });

  it("seeds the six default statuses in order, unarchived, on an empty database (criterion 1)", async () => {
    await migrate(TEST_DATABASE_URL);
    const statuses = await db
      .select()
      .from(applicationStatuses)
      .orderBy(asc(applicationStatuses.sortOrder));
    expect(
      statuses.map((s) => ({ name: s.name, sortOrder: s.sortOrder, archivedAt: s.archivedAt })),
    ).toEqual(
      DEFAULT_APPLICATION_STATUS_NAMES.map((name, sortOrder) => ({
        name,
        sortOrder,
        archivedAt: null,
      })),
    );
  });

  it("seeds the six default statuses and preserves existing resumes (criterion 1)", async () => {
    const folder = migrationsUpTo(11);
    tempFolders.push(folder);
    const direct = createDb(TEST_DATABASE_URL);
    try {
      await runMigrations(direct, {
        migrationsFolder: folder,
        migrationsSchema: "curriculum_api",
        migrationsTable: "__drizzle_migrations",
      });
    } finally {
      await closeDb(direct);
    }
    await db.execute(
      sql.raw(`
        INSERT INTO curriculum_api.tailored_resumes (title, company, job_description, notes)
        VALUES ('Backend at Acme', 'Acme', 'Build APIs', 'Existing note')`),
    );

    await migrate(TEST_DATABASE_URL);

    const statuses = await db
      .select()
      .from(applicationStatuses)
      .orderBy(asc(applicationStatuses.sortOrder));
    expect(statuses.map((s) => s.name)).toEqual([...DEFAULT_APPLICATION_STATUS_NAMES]);
    const resumes = await db.select().from(tailoredResumes);
    expect(resumes).toHaveLength(1);
    expect(resumes[0]).toMatchObject({
      title: "Backend at Acme",
      company: "Acme",
      jobDescription: "Build APIs",
      notes: "Existing note",
    });
    expect(await db.select().from(applicationUpdates)).toEqual([]);
  });

  it("enforces case-insensitive status name uniqueness, comment limit, cascade on resume delete and restrict on status delete", async () => {
    await migrate(TEST_DATABASE_URL);
    const [applied] = await db
      .select()
      .from(applicationStatuses)
      .where(eq(applicationStatuses.name, "Applied"));
    if (!applied) throw new Error("missing seeded Applied status");

    const dup = await db
      .insert(applicationStatuses)
      .values({ name: "applied", sortOrder: 99 })
      .catch((e: unknown) => e);
    expect(pgErrorCode(dup)).toBe("23505");

    const [resume] = await db
      .insert(tailoredResumes)
      .values({ title: "T", jobDescription: "JD" })
      .returning();
    if (!resume) throw new Error("missing resume");

    const tooLong = await db
      .insert(applicationUpdates)
      .values({
        resumeId: resume.id,
        statusId: applied.id,
        occurredAt: new Date("2026-12-22T12:00:00Z"),
        comment: "a".repeat(2001),
      })
      .catch((e: unknown) => e);
    expect(pgErrorCode(tooLong)).toBe("23514");

    await db.insert(applicationUpdates).values({
      resumeId: resume.id,
      statusId: applied.id,
      occurredAt: new Date("2026-12-22T12:00:00Z"),
      comment: "a".repeat(2000),
    });

    const restricted = await db
      .delete(applicationStatuses)
      .where(eq(applicationStatuses.id, applied.id))
      .catch((e: unknown) => e);
    expect(pgErrorCode(restricted)).toBe("23001");

    await db.delete(tailoredResumes).where(eq(tailoredResumes.id, resume.id));
    expect(await db.select().from(applicationUpdates)).toEqual([]);
  });
});
