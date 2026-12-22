import { randomUUID } from "node:crypto";
import type {
  ApplicationRepo,
  ApplicationStatusRow,
  ApplicationTimelineEntry,
  ApplicationUpdateInsert,
  ApplicationUpdatePatch,
  ApplicationUpdateRow,
  CurrentApplicationStatus,
} from "../../src/repositories/application.repository";

const DEFAULT_NAMES = [
  "Applied",
  "Interview scheduled",
  "Technical interview",
  "Offer",
  "Rejected",
  "Withdrawn",
];

/** In-memory ApplicationRepo matching the PostgreSQL repository's ordering and resume existence rules. */
export class FakeApplicationRepo implements ApplicationRepo {
  statuses: ApplicationStatusRow[];
  updates: ApplicationUpdateRow[] = [];
  private seq = 0;

  constructor(
    private readonly hasResume: (id: string) => boolean,
    seeded = true,
  ) {
    this.statuses = seeded
      ? DEFAULT_NAMES.map((name, sortOrder) => ({
          id: `00000000-0000-4000-8000-00000000010${sortOrder}`,
          name,
          sortOrder,
          archivedAt: null,
          createdAt: new Date(1_700_000_000_000 + sortOrder * 1000),
        }))
      : [];
  }

  async listStatuses(): Promise<ApplicationStatusRow[]> {
    return [...this.statuses].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.createdAt.getTime() - b.createdAt.getTime(),
    );
  }

  async listActiveStatusesForUpdate(): Promise<ApplicationStatusRow[]> {
    return (await this.listStatuses()).filter((s) => s.archivedAt === null);
  }

  async findStatus(id: string): Promise<ApplicationStatusRow | null> {
    return this.statuses.find((s) => s.id === id) ?? null;
  }

  async findStatusForUpdate(id: string): Promise<ApplicationStatusRow | null> {
    return this.findStatus(id);
  }

  async findStatusByNameLower(name: string): Promise<ApplicationStatusRow | null> {
    const lower = name.toLowerCase();
    return this.statuses.find((s) => s.name.toLowerCase() === lower) ?? null;
  }

  async maxActiveSortOrder(): Promise<number> {
    const active = this.statuses.filter((s) => s.archivedAt === null);
    return active.reduce((max, s) => Math.max(max, s.sortOrder), -1);
  }

  async insertStatus(name: string, sortOrder: number): Promise<ApplicationStatusRow> {
    const row: ApplicationStatusRow = {
      id: randomUUID(),
      name,
      sortOrder,
      archivedAt: null,
      createdAt: new Date(1_700_000_000_000 + ++this.seq * 1000),
    };
    this.statuses.push(row);
    return row;
  }

  async renameStatus(id: string, name: string): Promise<ApplicationStatusRow | null> {
    const row = this.statuses.find((s) => s.id === id);
    if (!row) return null;
    row.name = name;
    return row;
  }

  async setStatusSortOrder(id: string, sortOrder: number): Promise<void> {
    const row = this.statuses.find((s) => s.id === id);
    if (row) row.sortOrder = sortOrder;
  }

  async setStatusArchived(id: string): Promise<ApplicationStatusRow | null> {
    const row = this.statuses.find((s) => s.id === id);
    if (!row) return null;
    row.archivedAt = new Date();
    return row;
  }

  async unarchiveStatusAt(id: string, sortOrder: number): Promise<ApplicationStatusRow | null> {
    const row = this.statuses.find((s) => s.id === id);
    if (!row) return null;
    row.archivedAt = null;
    row.sortOrder = sortOrder;
    return row;
  }

  async resumeExists(resumeId: string): Promise<boolean> {
    return this.hasResume(resumeId);
  }

  async timeline(resumeId: string): Promise<ApplicationTimelineEntry[]> {
    const byStatus = new Map(this.statuses.map((s) => [s.id, s]));
    return this.updates
      .filter((u) => u.resumeId === resumeId)
      .sort(
        (a, b) =>
          b.occurredAt.getTime() - a.occurredAt.getTime() ||
          b.createdAt.getTime() - a.createdAt.getTime(),
      )
      .map((u) => {
        const status = byStatus.get(u.statusId);
        if (!status) throw new Error(`Missing status ${u.statusId}`);
        return {
          id: u.id,
          resumeId: u.resumeId,
          statusId: u.statusId,
          statusName: status.name,
          statusArchivedAt: status.archivedAt,
          occurredAt: u.occurredAt,
          comment: u.comment,
          createdAt: u.createdAt,
        };
      });
  }

  async currentStatuses(resumeIds?: string[]): Promise<Map<string, CurrentApplicationStatus>> {
    const allowed = resumeIds ? new Set(resumeIds) : null;
    const ids = new Set(
      this.updates.filter((u) => !allowed || allowed.has(u.resumeId)).map((u) => u.resumeId),
    );
    const out = new Map<string, CurrentApplicationStatus>();
    for (const id of ids) {
      const [first] = await this.timeline(id);
      if (first) {
        out.set(id, {
          resumeId: id,
          statusId: first.statusId,
          statusName: first.statusName,
          occurredAt: first.occurredAt,
        });
      }
    }
    return out;
  }

  async insertUpdate(input: ApplicationUpdateInsert): Promise<ApplicationUpdateRow> {
    const row: ApplicationUpdateRow = {
      id: randomUUID(),
      ...input,
      createdAt: new Date(1_700_000_000_000 + ++this.seq * 1000),
    };
    this.updates.push(row);
    return row;
  }

  async findUpdate(resumeId: string, updateId: string): Promise<ApplicationUpdateRow | null> {
    return this.updates.find((u) => u.id === updateId && u.resumeId === resumeId) ?? null;
  }

  async updateUpdate(
    resumeId: string,
    updateId: string,
    patch: ApplicationUpdatePatch,
  ): Promise<ApplicationUpdateRow | null> {
    const row = this.updates.find((u) => u.id === updateId && u.resumeId === resumeId);
    if (!row) return null;
    row.statusId = patch.statusId;
    row.occurredAt = patch.occurredAt;
    row.comment = patch.comment;
    return row;
  }

  async deleteUpdate(resumeId: string, updateId: string): Promise<boolean> {
    const idx = this.updates.findIndex((u) => u.id === updateId && u.resumeId === resumeId);
    if (idx === -1) return false;
    this.updates.splice(idx, 1);
    return true;
  }
}
