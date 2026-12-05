import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { McpTokenService } from "../../../src/security/mcp-token";
import { FakeMcpTokenRepo } from "../../support/mcp-token.fake";

const compared = vi.hoisted(() => ({ calls: [] as [Buffer, Buffer][] }));

vi.mock("node:crypto", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:crypto")>();
  return {
    ...actual,
    timingSafeEqual: (a: Buffer, b: Buffer) => {
      compared.calls.push([a, b]);
      return actual.timingSafeEqual(a, b);
    },
  };
});

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

describe("mcp token service", () => {
  let repo: FakeMcpTokenRepo;
  let service: McpTokenService;

  beforeEach(() => {
    repo = new FakeMcpTokenRepo();
    service = new McpTokenService(repo);
    compared.calls.length = 0;
  });

  describe("generate", () => {
    it("returns a cmcp_ token of 43 base64url characters", async () => {
      const token = await service.generate();
      expect(token).toMatch(/^cmcp_[A-Za-z0-9_-]{43}$/);
    });

    it("stores only the SHA-256 hex of the token", async () => {
      const token = await service.generate();
      expect(repo.row?.tokenHash).toBe(sha256(token));
      expect(JSON.stringify(repo.row)).not.toContain(token);
    });

    it("replaces the previous token so the old one stops verifying", async () => {
      const first = await service.generate();
      const second = await service.generate();
      expect(second).not.toBe(first);
      expect(await service.verify(`Bearer ${first}`)).toBe(false);
      expect(await service.verify(`Bearer ${second}`)).toBe(true);
    });
  });

  describe("status", () => {
    it("is null while no token exists", async () => {
      expect(await service.status()).toBeNull();
    });

    it("reports created and last used times, never the hash", async () => {
      const token = await service.generate();
      const before = await service.status();
      expect(before?.lastUsedAt).toBeNull();
      expect(before?.createdAt).toBeInstanceOf(Date);
      await service.verify(`Bearer ${token}`);
      expect((await service.status())?.lastUsedAt).toBeInstanceOf(Date);
      expect(Object.keys(before ?? {}).sort()).toEqual(["createdAt", "lastUsedAt"]);
    });
  });

  describe("revoke", () => {
    it("deletes the token so it no longer verifies", async () => {
      const token = await service.generate();
      await service.revoke();
      expect(await service.status()).toBeNull();
      expect(await service.verify(`Bearer ${token}`)).toBe(false);
    });
  });

  describe("verify", () => {
    it("rejects a missing header", async () => {
      await service.generate();
      expect(await service.verify(undefined)).toBe(false);
      expect(repo.touched).toEqual([]);
    });

    it("rejects a header that is not Bearer", async () => {
      const token = await service.generate();
      expect(await service.verify(`Basic ${token}`)).toBe(false);
      expect(await service.verify(token)).toBe(false);
      expect(await service.verify("Bearer ")).toBe(false);
      expect(repo.touched).toEqual([]);
    });

    it("rejects a token that does not match", async () => {
      await service.generate();
      expect(await service.verify("Bearer cmcp_wrong")).toBe(false);
      expect(repo.touched).toEqual([]);
    });

    it("rejects every request while no token is stored", async () => {
      expect(await service.verify("Bearer cmcp_anything")).toBe(false);
      expect(repo.touched).toEqual([]);
    });

    it("accepts the matching token and records last use", async () => {
      const token = await service.generate();
      expect(await service.verify(`Bearer ${token}`)).toBe(true);
      expect(repo.touched).toEqual([sha256(token)]);
      expect(repo.row?.lastUsedAt).toBeInstanceOf(Date);
    });

    it("compares hashes with the constant-time helper", async () => {
      const token = await service.generate();
      await service.verify(`Bearer ${token}`);
      await service.verify("Bearer cmcp_wrong");
      expect(compared.calls).toHaveLength(2);
      for (const [given, stored] of compared.calls) {
        expect(given.length).toBe(32);
        expect(stored.length).toBe(32);
        expect(stored.toString("hex")).toBe(sha256(token));
      }
    });
  });
});
