import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { mcpTokens } from "../db/schema.js";

export type McpTokenRow = typeof mcpTokens.$inferSelect;

export interface CreateMcpTokenInput {
  label: string;
  tokenHash: string;
  tokenPrefix: string;
}

export interface McpTokenRepo {
  list(): Promise<McpTokenRow[]>;
  create(input: CreateMcpTokenInput): Promise<McpTokenRow>;
  recordUse(hash: string): Promise<boolean>;
  revoke(id: string): Promise<McpTokenRow | null>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class McpTokenRepository implements McpTokenRepo {
  constructor(private readonly db: Db) {}

  async list(): Promise<McpTokenRow[]> {
    return this.db.select().from(mcpTokens).orderBy(desc(mcpTokens.createdAt), desc(mcpTokens.id));
  }

  async create(input: CreateMcpTokenInput): Promise<McpTokenRow> {
    const [row] = await this.db
      .insert(mcpTokens)
      .values({
        label: input.label,
        tokenHash: input.tokenHash,
        tokenPrefix: input.tokenPrefix,
      })
      .returning();
    if (!row) throw new Error("mcp token insert returned no row");
    return row;
  }

  /** Atomically verifies an active token hash and increments its usage counters. */
  async recordUse(hash: string): Promise<boolean> {
    const [row] = await this.db
      .update(mcpTokens)
      .set({
        lastUsedAt: sql`now()`,
        useCount: sql`${mcpTokens.useCount} + 1`,
      })
      .where(and(eq(mcpTokens.tokenHash, hash), isNull(mcpTokens.revokedAt)))
      .returning({ id: mcpTokens.id });
    return row !== undefined;
  }

  /** Soft-revokes a token idempotently; returns null for unknown or non-UUID ids. */
  async revoke(id: string): Promise<McpTokenRow | null> {
    if (!UUID_RE.test(id)) return null;
    const [row] = await this.db
      .update(mcpTokens)
      .set({ revokedAt: sql`COALESCE(${mcpTokens.revokedAt}, now())` })
      .where(eq(mcpTokens.id, id))
      .returning();
    return row ?? null;
  }
}
