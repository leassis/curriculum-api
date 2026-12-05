import { randomBytes, timingSafeEqual } from "node:crypto";
import type { McpTokenRepo } from "../repositories/mcp-token.repository.js";

export const MCP_TOKEN_PREFIX = "cmcp_";

export interface McpTokenStatus {
  createdAt: Date;
  lastUsedAt: Date | null;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The single bearer token that lets an agent use `/mcp`; only its SHA-256 is stored. */
export class McpTokenService {
  constructor(private readonly repo: McpTokenRepo) {}

  /** Replaces any existing token; the plain value is returned once and never stored. */
  async generate(): Promise<string> {
    const token = MCP_TOKEN_PREFIX + randomBytes(32).toString("base64url");
    await this.repo.replace(await sha256Hex(token));
    return token;
  }

  async status(): Promise<McpTokenStatus | null> {
    const row = await this.repo.get();
    return row ? { createdAt: row.createdAt, lastUsedAt: row.lastUsedAt } : null;
  }

  async revoke(): Promise<void> {
    await this.repo.delete();
  }

  /** True for `Bearer <token>` matching the stored hash; records last use. */
  async verify(header: string | undefined): Promise<boolean> {
    const token = header?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return false;
    const stored = await this.repo.get();
    if (!stored) return false;
    const given = Buffer.from(await sha256Hex(token), "hex");
    const expected = Buffer.from(stored.tokenHash, "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
    await this.repo.touch(stored.tokenHash);
    return true;
  }
}
