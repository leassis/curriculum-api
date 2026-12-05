import type { McpTokenRepo, McpTokenRow } from "../../src/repositories/mcp-token.repository";

export class FakeMcpTokenRepo implements McpTokenRepo {
  row: McpTokenRow | null = null;
  touched: string[] = [];

  async get(): Promise<McpTokenRow | null> {
    return this.row;
  }

  async replace(hash: string): Promise<McpTokenRow> {
    this.row = {
      id: crypto.randomUUID(),
      tokenHash: hash,
      createdAt: new Date(),
      lastUsedAt: null,
    };
    return this.row;
  }

  async delete(): Promise<void> {
    this.row = null;
  }

  async touch(hash: string): Promise<void> {
    this.touched.push(hash);
    if (this.row?.tokenHash === hash) this.row.lastUsedAt = new Date();
  }
}
