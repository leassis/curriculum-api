import type {
  CreateMcpTokenInput,
  McpTokenRepo,
  McpTokenRow,
} from "../../src/repositories/mcp-token.repository";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class FakeMcpTokenRepo implements McpTokenRepo {
  rows: McpTokenRow[] = [];
  recorded: string[] = [];
  private seq = 0;

  async list(): Promise<McpTokenRow[]> {
    return [...this.rows].sort((a, b) => {
      const diff = b.createdAt.getTime() - a.createdAt.getTime();
      return diff !== 0 ? diff : b.id.localeCompare(a.id);
    });
  }

  async create(input: CreateMcpTokenInput): Promise<McpTokenRow> {
    const row: McpTokenRow = {
      id: crypto.randomUUID(),
      label: input.label,
      tokenHash: input.tokenHash,
      tokenPrefix: input.tokenPrefix,
      createdAt: new Date(Date.now() + this.seq++),
      lastUsedAt: null,
      useCount: 0,
      revokedAt: null,
    };
    this.rows.push(row);
    return row;
  }

  async recordUse(hash: string): Promise<boolean> {
    this.recorded.push(hash);
    const row = this.rows.find((r) => r.tokenHash === hash && r.revokedAt === null);
    if (!row) return false;
    row.lastUsedAt = new Date();
    row.useCount += 1;
    return true;
  }

  async revoke(id: string): Promise<McpTokenRow | null> {
    if (!UUID_RE.test(id)) return null;
    const row = this.rows.find((r) => r.id === id);
    if (!row) return null;
    if (row.revokedAt === null) row.revokedAt = new Date();
    return row;
  }
}
