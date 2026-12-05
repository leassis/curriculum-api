import { beforeEach, describe, expect, it } from "vitest";
import { McpTokenRepository } from "../../../src/repositories/mcp-token.repository";
import { resetDb, testDb } from "../../support/db";

const db = testDb();
const repo = new McpTokenRepository(db);

describe("mcp token repository", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  it("get returns null while no token is stored", async () => {
    expect(await repo.get()).toBeNull();
  });

  it("replace stores the hash with a created time and no last use", async () => {
    const row = await repo.replace("hash-a");
    expect(row.tokenHash).toBe("hash-a");
    expect(row.lastUsedAt).toBeNull();
    expect(row.createdAt).toBeInstanceOf(Date);
    expect(await repo.get()).toEqual(row);
  });

  it("replace keeps one row and touch matches the hash", async () => {
    await repo.replace("hash-a");
    await repo.replace("hash-b");
    const row = await repo.get();
    expect(row?.tokenHash).toBe("hash-b");

    await repo.touch("hash-a");
    expect((await repo.get())?.lastUsedAt).toBeNull();

    await repo.touch("hash-b");
    expect((await repo.get())?.lastUsedAt).toBeInstanceOf(Date);
  });

  it("replace clears the last use of the previous token", async () => {
    await repo.replace("hash-a");
    await repo.touch("hash-a");
    await repo.replace("hash-b");
    expect((await repo.get())?.lastUsedAt).toBeNull();
  });

  it("delete removes the token", async () => {
    await repo.replace("hash-a");
    await repo.delete();
    expect(await repo.get()).toBeNull();
  });

  it("delete with no token does nothing", async () => {
    await expect(repo.delete()).resolves.toBeUndefined();
  });
});
