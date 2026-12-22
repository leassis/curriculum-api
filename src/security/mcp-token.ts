import { randomBytes } from "node:crypto";
import type { McpTokenRepo, McpTokenRow } from "../repositories/mcp-token.repository.js";
import { NotFoundError, ValidationError } from "../services/errors.js";

export const MCP_TOKEN_PREFIX = "cmcp_";
export const MCP_TOKEN_LABEL_MAX = 80;
export const MCP_TOKEN_PREFIX_LENGTH = MCP_TOKEN_PREFIX.length + 4;

export interface McpTokenSummary {
  id: string;
  label: string;
  tokenPrefix: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  useCount: number;
  revokedAt: Date | null;
}

export interface CreatedMcpToken {
  token: string;
  record: McpTokenSummary;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function toSummary(row: McpTokenRow): McpTokenSummary {
  return {
    id: row.id,
    label: row.label,
    tokenPrefix: row.tokenPrefix,
    createdAt: row.createdAt,
    lastUsedAt: row.lastUsedAt,
    useCount: row.useCount,
    revokedAt: row.revokedAt,
  };
}

function validateLabel(raw: string): string {
  const label = raw.trim();
  if (label.length === 0) {
    throw new ValidationError("Label is required");
  }
  if (label.length > MCP_TOKEN_LABEL_MAX) {
    throw new ValidationError(`Label must be at most ${MCP_TOKEN_LABEL_MAX} characters`);
  }
  return label;
}

/** Labelled bearer tokens that let agents use `/mcp`; only their SHA-256 hashes are stored. */
export class McpTokenService {
  constructor(private readonly repo: McpTokenRepo) {}

  /** Creates a new labelled token; the plain value is returned once and never stored. */
  async create(rawLabel: string): Promise<CreatedMcpToken> {
    const label = validateLabel(rawLabel);
    const token = MCP_TOKEN_PREFIX + randomBytes(32).toString("base64url");
    const tokenPrefix = token.slice(0, MCP_TOKEN_PREFIX_LENGTH);
    const tokenHash = await sha256Hex(token);
    const row = await this.repo.create({ label, tokenHash, tokenPrefix });
    return { token, record: toSummary(row) };
  }

  /** Lists all tokens (never exposing tokenHash), newest created first. */
  async list(): Promise<McpTokenSummary[]> {
    const rows = await this.repo.list();
    return rows.map(toSummary).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /** Soft-revokes a token by id while keeping its usage history; idempotent. */
  async revoke(id: string): Promise<McpTokenSummary> {
    const row = await this.repo.revoke(id);
    if (!row) throw new NotFoundError("Token not found");
    return toSummary(row);
  }

  /** True for `Bearer <token>` matching an active (non-revoked) hash; atomically records use. */
  async verify(header: string | undefined): Promise<boolean> {
    const token = header?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return false;
    return this.repo.recordUse(await sha256Hex(token));
  }
}
