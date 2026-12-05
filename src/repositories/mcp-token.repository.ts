import { eq } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { mcpTokens } from "../db/schema.js";

export type McpTokenRow = typeof mcpTokens.$inferSelect;

export interface McpTokenRepo {
  get(): Promise<McpTokenRow | null>;
  replace(hash: string): Promise<McpTokenRow>;
  delete(): Promise<void>;
  touch(hash: string): Promise<void>;
}

export class McpTokenRepository implements McpTokenRepo {
  constructor(private readonly db: Db) {}

  async get(): Promise<McpTokenRow | null> {
    const [row] = await this.db.select().from(mcpTokens).limit(1);
    return row ?? null;
  }

  /** Deletes every row and inserts the new hash in one transaction: at most one token exists. */
  async replace(hash: string): Promise<McpTokenRow> {
    return this.db.transaction(async (tx) => {
      await tx.delete(mcpTokens);
      const [row] = await tx.insert(mcpTokens).values({ tokenHash: hash }).returning();
      if (!row) throw new Error("mcp token insert returned no row");
      return row;
    });
  }

  async delete(): Promise<void> {
    await this.db.delete(mcpTokens);
  }

  /** Sets last_used_at only when the stored hash matches. */
  async touch(hash: string): Promise<void> {
    await this.db
      .update(mcpTokens)
      .set({ lastUsedAt: new Date() })
      .where(eq(mcpTokens.tokenHash, hash));
  }
}
