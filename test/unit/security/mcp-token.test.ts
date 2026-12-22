import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { McpTokenService } from "../../../src/security/mcp-token";
import { NotFoundError, ValidationError } from "../../../src/services/errors";
import { FakeMcpTokenRepo } from "../../support/mcp-token.fake";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

describe("mcp token service (S1)", () => {
  let repo: FakeMcpTokenRepo;
  let service: McpTokenService;

  beforeEach(() => {
    repo = new FakeMcpTokenRepo();
    service = new McpTokenService(repo);
  });

  describe("create", () => {
    it("creates a cmcp_ token of 43 base64url characters, trims label, stores hash and prefix only (criteria 1, 3)", async () => {
      const { token, record } = await service.create("  Claude Code  ");
      expect(token).toMatch(/^cmcp_[A-Za-z0-9_-]{43}$/);
      expect(record.label).toBe("Claude Code");
      expect(record.tokenPrefix).toBe(token.slice(0, 9));
      expect(record.tokenPrefix).toMatch(/^cmcp_[A-Za-z0-9_-]{4}$/);
      expect(record.useCount).toBe(0);
      expect(record.lastUsedAt).toBeNull();
      expect(record.revokedAt).toBeNull();
      expect(record.createdAt).toBeInstanceOf(Date);

      expect(Object.keys(record).sort()).toEqual([
        "createdAt",
        "id",
        "label",
        "lastUsedAt",
        "revokedAt",
        "tokenPrefix",
        "useCount",
      ]);

      const stored = repo.rows[0];
      expect(stored?.tokenHash).toBe(sha256(token));
      expect(JSON.stringify(stored)).not.toContain(token);
      expect(JSON.stringify(record)).not.toContain(sha256(token));
    });

    it("accepts labels up to 80 chars and rejects blank or >80 chars (criterion 1)", async () => {
      const max = await service.create("a".repeat(80));
      expect(max.record.label).toBe("a".repeat(80));

      for (const bad of ["", "   ", "a".repeat(81)]) {
        await expect(service.create(bad)).rejects.toBeInstanceOf(ValidationError);
      }
      expect(repo.rows).toHaveLength(1);
    });

    it("keeps earlier tokens active and allows duplicate labels (criterion 2)", async () => {
      const first = await service.create("Laptop");
      const second = await service.create("Laptop");
      expect(second.record.id).not.toBe(first.record.id);
      expect(second.token).not.toBe(first.token);

      expect(await service.verify(`Bearer ${first.token}`)).toBe(true);
      expect(await service.verify(`Bearer ${second.token}`)).toBe(true);

      const list = await service.list();
      expect(list).toHaveLength(2);
      expect(list.find((t) => t.id === first.record.id)?.useCount).toBe(1);
      expect(list.find((t) => t.id === second.record.id)?.useCount).toBe(1);
    });
  });

  describe("list", () => {
    it("is empty while no token exists", async () => {
      expect(await service.list()).toEqual([]);
    });

    it("returns summaries without tokenHash ordered by createdAt desc (criteria 3, 9)", async () => {
      const first = await service.create("First");
      const second = await service.create("Second");
      const list = await service.list();
      expect(list.map((t) => t.id)).toEqual([second.record.id, first.record.id]);
      for (const item of list) {
        expect(Object.keys(item).sort()).toEqual([
          "createdAt",
          "id",
          "label",
          "lastUsedAt",
          "revokedAt",
          "tokenPrefix",
          "useCount",
        ]);
      }
    });
  });

  describe("verify", () => {
    it("rejects missing, non-Bearer, or unknown tokens without recording use (criterion 4)", async () => {
      const { token } = await service.create("Agent");
      expect(await service.verify(undefined)).toBe(false);
      expect(await service.verify(`Basic ${token}`)).toBe(false);
      expect(await service.verify(token)).toBe(false);
      expect(await service.verify("Bearer ")).toBe(false);
      expect(repo.recorded).toEqual([]);

      expect(await service.verify("Bearer cmcp_wrong")).toBe(false);
      expect((await service.list())[0]?.useCount).toBe(0);
      expect((await service.list())[0]?.lastUsedAt).toBeNull();
    });

    it("increments useCount and sets lastUsedAt only for the matching token (criterion 4)", async () => {
      const a = await service.create("A");
      const b = await service.create("B");
      expect(await service.verify(`Bearer ${a.token}`)).toBe(true);
      expect(await service.verify(`Bearer ${a.token}`)).toBe(true);
      expect(await service.verify(`Bearer ${a.token}`)).toBe(true);

      const list = await service.list();
      const summaryA = list.find((t) => t.id === a.record.id);
      const summaryB = list.find((t) => t.id === b.record.id);
      expect(summaryA?.useCount).toBe(3);
      expect(summaryA?.lastUsedAt).toBeInstanceOf(Date);
      expect(summaryB?.useCount).toBe(0);
      expect(summaryB?.lastUsedAt).toBeNull();
    });
  });

  describe("revoke (S2)", () => {
    it("soft-revokes without deleting or altering usage, and rejects subsequent verify (criteria 11, 13)", async () => {
      const a = await service.create("A");
      const b = await service.create("B");
      await service.verify(`Bearer ${a.token}`);
      await service.verify(`Bearer ${a.token}`);
      const before = (await service.list()).find((t) => t.id === a.record.id);
      const revoked = await service.revoke(a.record.id);

      expect(revoked.revokedAt).toBeInstanceOf(Date);
      expect(revoked.useCount).toBe(2);
      expect(revoked.lastUsedAt).toEqual(before?.lastUsedAt);

      expect(await service.verify(`Bearer ${a.token}`)).toBe(false);
      const after = (await service.list()).find((t) => t.id === a.record.id);
      expect(after?.useCount).toBe(2);
      expect(after?.lastUsedAt).toEqual(before?.lastUsedAt);

      expect(await service.verify(`Bearer ${b.token}`)).toBe(true);
    });

    it("is idempotent and keeps the original revokedAt (criterion 12)", async () => {
      const a = await service.create("A");
      const first = await service.revoke(a.record.id);
      const second = await service.revoke(a.record.id);
      expect(second.revokedAt?.getTime()).toBe(first.revokedAt?.getTime());
    });

    it("throws NotFoundError for unknown or non-UUID ids (criterion 14)", async () => {
      await expect(service.revoke("not-a-uuid")).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.revoke("00000000-0000-4000-8000-000000000000")).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });
  });
});
