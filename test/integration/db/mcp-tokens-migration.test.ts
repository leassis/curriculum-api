import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { migrate as runMigrations } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, createDb } from "../../../src/db/client";
import { migrate } from "../../../src/db/migrate";
import { mcpTokens } from "../../../src/db/schema";
import { signSession } from "../../../src/security/session";
import { resolvedConfig } from "../../support/config";
import { pgErrorCode, TEST_DATABASE_URL, testDb } from "../../support/db";
import { createTestApp } from "../../support/test-app";

const db = testDb();
const DRIZZLE = join(import.meta.dirname, "../../../drizzle");
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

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

describe("multi mcp tokens migration (S1, criterion 5)", () => {
  const tempFolders: string[] = [];

  beforeEach(async () => {
    await db.execute(sql.raw('DROP SCHEMA IF EXISTS "curriculum_api" CASCADE'));
  });

  afterAll(async () => {
    for (const dir of tempFolders) rmSync(dir, { recursive: true, force: true });
    await migrate(TEST_DATABASE_URL);
  });

  it("backfills pre-migration token row and keeps it working on POST /mcp", async () => {
    const folder = migrationsUpTo(12);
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

    const legacyToken = "cmcp_legacy_token_1234567890_abcdef";
    const legacyHash = sha256(legacyToken);
    const createdAt = "2026-10-01T10:00:00.000Z";
    const lastUsedAt = "2026-10-02T12:30:00.000Z";
    await db.execute(
      sql.raw(`
        INSERT INTO curriculum_api.mcp_tokens (token_hash, created_at, last_used_at)
        VALUES ('${legacyHash}', '${createdAt}', '${lastUsedAt}')`),
    );

    await migrate(TEST_DATABASE_URL);

    const rows = await db.select().from(mcpTokens);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      label: "Default",
      tokenHash: legacyHash,
      tokenPrefix: "",
      useCount: 0,
      revokedAt: null,
    });
    expect(rows[0]?.createdAt.toISOString()).toBe(createdAt);
    expect(rows[0]?.lastUsedAt?.toISOString()).toBe(lastUsedAt);

    const config = resolvedConfig();
    const { app } = createTestApp();
    const mcpRes = await app.request("/mcp", {
      method: "POST",
      headers: {
        authorization: `Bearer ${legacyToken}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(mcpRes.status).toBe(200);

    const after = await db.select().from(mcpTokens);
    expect(after[0]?.useCount).toBe(1);

    const cookie = `curr_admin=${await signSession({ scope: "admin" }, config.sessionSecret, 60)}`;
    const html = await (await app.request("/admin/mcp", { headers: { cookie } })).text();
    expect(html).toContain("Default");
    expect(html).toContain("cmcp_…");
  });

  it("enforces unique token_hash and label length check", async () => {
    await migrate(TEST_DATABASE_URL);
    await db
      .insert(mcpTokens)
      .values({ label: "One", tokenHash: "same-hash", tokenPrefix: "cmcp_1111" });

    const dup = await db
      .insert(mcpTokens)
      .values({ label: "Two", tokenHash: "same-hash", tokenPrefix: "cmcp_2222" })
      .catch((e: unknown) => e);
    expect(pgErrorCode(dup)).toBe("23505");

    const emptyLabel = await db
      .insert(mcpTokens)
      .values({ label: "", tokenHash: "hash-empty", tokenPrefix: "cmcp_3333" })
      .catch((e: unknown) => e);
    expect(pgErrorCode(emptyLabel)).toBe("23514");

    const longLabel = await db
      .insert(mcpTokens)
      .values({ label: "a".repeat(81), tokenHash: "hash-long", tokenPrefix: "cmcp_4444" })
      .catch((e: unknown) => e);
    expect(pgErrorCode(longLabel)).toBe("23514");
  });
});
