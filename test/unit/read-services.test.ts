import { describe, expect, it } from "vitest";
import { ConfigError, createReadServices } from "../../src/index";

const UNUSED_URL = "postgres://unused:unused@127.0.0.1:1/unused";

describe("createReadServices", () => {
  it("validates databaseUrl and throws ConfigError with fields: ['databaseUrl'] when blank or missing", () => {
    for (const input of [
      undefined,
      null,
      {},
      { databaseUrl: "" },
      { databaseUrl: "   " },
      { databaseUrl: 123 },
    ]) {
      let caught: unknown;
      try {
        createReadServices(input as never);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(ConfigError);
      expect((caught as ConfigError).fields).toEqual(["databaseUrl"]);
    }
  });

  it("constructs synchronously without opening a DB connection and exposes only read-only members", async () => {
    const reader = createReadServices({ databaseUrl: UNUSED_URL });
    try {
      expect(Object.keys(reader).sort()).toEqual(["career", "close", "profile", "resumes"]);
      expect(typeof reader.close).toBe("function");
      expect(typeof reader[Symbol.asyncDispose]).toBe("function");
      expect(Object.keys(reader.profile)).toEqual(["get"]);
      expect(Object.keys(reader.career).sort()).toEqual(["items", "library", "markdown"]);
      expect(Object.keys(reader.resumes).sort()).toEqual(["get", "list"]);
      expect("db" in reader).toBe(false);
      expect("personalInfo" in reader).toBe(false);
      expect("mcpTokens" in reader).toBe(false);
      expect("recruiterChats" in reader).toBe(false);
      expect("adminLoginAttempts" in reader).toBe(false);
    } finally {
      await reader.close();
    }
  });

  it("closes idempotently and rejects subsequent reads with a closed error", async () => {
    const reader = createReadServices({ databaseUrl: UNUSED_URL });
    await reader.close();
    await expect(reader.close()).resolves.toBeUndefined();
    await expect(reader.profile.get()).rejects.toThrow(/closed/i);
    await expect(reader.career.library()).rejects.toThrow(/closed/i);
    await expect(reader.career.items()).rejects.toThrow(/closed/i);
    await expect(reader.career.markdown()).rejects.toThrow(/closed/i);
    await expect(reader.resumes.list()).rejects.toThrow(/closed/i);
    await expect(reader.resumes.get("00000000-0000-4000-8000-000000000001")).rejects.toThrow(
      /closed/i,
    );
  });

  it("supports Symbol.asyncDispose (await using)", async () => {
    let handle: ReturnType<typeof createReadServices>;
    {
      await using reader = createReadServices({ databaseUrl: UNUSED_URL });
      handle = reader;
    }
    await expect(handle.profile.get()).rejects.toThrow(/closed/i);
    await expect(handle.close()).resolves.toBeUndefined();
  });
});
