import { beforeEach, describe, expect, it } from "vitest";
import { McpTokenRepository } from "../../../src/repositories/mcp-token.repository";
import { resetDb, testDb } from "../../support/db";

const db = testDb();
const repo = new McpTokenRepository(db);

describe("mcp token repository (S1)", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  it("list returns empty while no token is stored", async () => {
    expect(await repo.list()).toEqual([]);
  });

  it("create stores label, hash, prefix, zero useCount, and null timestamps", async () => {
    const row = await repo.create({
      label: "Claude Code",
      tokenHash: "hash-a",
      tokenPrefix: "cmcp_abcd",
    });
    expect(row.label).toBe("Claude Code");
    expect(row.tokenHash).toBe("hash-a");
    expect(row.tokenPrefix).toBe("cmcp_abcd");
    expect(row.useCount).toBe(0);
    expect(row.lastUsedAt).toBeNull();
    expect(row.revokedAt).toBeNull();
    expect(row.createdAt).toBeInstanceOf(Date);
    expect(await repo.list()).toEqual([row]);
  });

  it("allows multiple active tokens and tracks use independently", async () => {
    const a = await repo.create({
      label: "Laptop",
      tokenHash: "hash-a",
      tokenPrefix: "cmcp_aaaa",
    });
    const b = await repo.create({
      label: "Laptop",
      tokenHash: "hash-b",
      tokenPrefix: "cmcp_bbbb",
    });

    expect(await repo.recordUse("hash-missing")).toBe(false);
    expect(await repo.recordUse("hash-a")).toBe(true);
    expect(await repo.recordUse("hash-a")).toBe(true);

    const rows = await repo.list();
    expect(rows).toHaveLength(2);
    const updatedA = rows.find((r) => r.id === a.id);
    const updatedB = rows.find((r) => r.id === b.id);
    expect(updatedA?.useCount).toBe(2);
    expect(updatedA?.lastUsedAt).toBeInstanceOf(Date);
    expect(updatedB?.useCount).toBe(0);
    expect(updatedB?.lastUsedAt).toBeNull();
  });

  it("revoke preserves usage, rejects recordUse, is idempotent, and handles bad ids (S2, criteria 11-14)", async () => {
    const a = await repo.create({
      label: "A",
      tokenHash: "hash-a",
      tokenPrefix: "cmcp_aaaa",
    });
    await repo.create({
      label: "B",
      tokenHash: "hash-b",
      tokenPrefix: "cmcp_bbbb",
    });
    expect(await repo.recordUse("hash-a")).toBe(true);
    const before = (await repo.list()).find((r) => r.id === a.id);

    const revoked = await repo.revoke(a.id);
    expect(revoked?.revokedAt).toBeInstanceOf(Date);
    expect(revoked?.useCount).toBe(1);
    expect(revoked?.lastUsedAt).toEqual(before?.lastUsedAt);

    expect(await repo.recordUse("hash-a")).toBe(false);
    const afterDenied = (await repo.list()).find((r) => r.id === a.id);
    expect(afterDenied?.useCount).toBe(1);
    expect(afterDenied?.lastUsedAt).toEqual(before?.lastUsedAt);

    const revokedAgain = await repo.revoke(a.id);
    expect(revokedAgain?.revokedAt?.getTime()).toBe(revoked?.revokedAt?.getTime());

    expect(await repo.recordUse("hash-b")).toBe(true);
    expect(await repo.revoke("not-a-uuid")).toBeNull();
    expect(await repo.revoke("00000000-0000-4000-8000-000000000000")).toBeNull();
  });
});
