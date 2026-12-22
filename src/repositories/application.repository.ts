import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { applicationStatuses, applicationUpdates, tailoredResumes } from "../db/schema.js";

export type ApplicationStatusRow = typeof applicationStatuses.$inferSelect;
export type ApplicationUpdateRow = typeof applicationUpdates.$inferSelect;

export interface ApplicationTimelineEntry {
  id: string;
  resumeId: string;
  statusId: string;
  statusName: string;
  statusArchivedAt: Date | null;
  occurredAt: Date;
  comment: string;
  createdAt: Date;
}

export interface CurrentApplicationStatus {
  resumeId: string;
  statusId: string;
  statusName: string;
  occurredAt: Date;
}

export interface ApplicationUpdateInsert {
  resumeId: string;
  statusId: string;
  occurredAt: Date;
  comment: string;
}

export interface ApplicationUpdatePatch {
  statusId: string;
  occurredAt: Date;
  comment: string;
}

export interface ApplicationRepo {
  listStatuses(): Promise<ApplicationStatusRow[]>;
  findStatus(id: string): Promise<ApplicationStatusRow | null>;
  findStatusByNameLower(name: string): Promise<ApplicationStatusRow | null>;
  insertStatus(name: string): Promise<ApplicationStatusRow>;
  renameStatus(id: string, name: string): Promise<ApplicationStatusRow | null>;
  swapActiveStatuses(
    id: string,
    direction: "up" | "down",
  ): Promise<"ok" | "not_found" | "archived">;
  archiveStatus(id: string): Promise<ApplicationStatusRow | null>;
  unarchiveStatus(id: string): Promise<ApplicationStatusRow | null>;
  resumeExists(resumeId: string): Promise<boolean>;
  timeline(resumeId: string): Promise<ApplicationTimelineEntry[]>;
  currentStatuses(resumeIds?: string[]): Promise<Map<string, CurrentApplicationStatus>>;
  insertUpdate(input: ApplicationUpdateInsert): Promise<ApplicationUpdateRow>;
  findUpdate(resumeId: string, updateId: string): Promise<ApplicationUpdateRow | null>;
  updateUpdate(
    resumeId: string,
    updateId: string,
    patch: ApplicationUpdatePatch,
  ): Promise<ApplicationUpdateRow | null>;
  deleteUpdate(resumeId: string, updateId: string): Promise<boolean>;
}

export class ApplicationRepository implements ApplicationRepo {
  constructor(private readonly db: Db) {}

  listStatuses(): Promise<ApplicationStatusRow[]> {
    return this.db
      .select()
      .from(applicationStatuses)
      .orderBy(asc(applicationStatuses.sortOrder), asc(applicationStatuses.createdAt));
  }

  async findStatus(id: string): Promise<ApplicationStatusRow | null> {
    const [row] = await this.db
      .select()
      .from(applicationStatuses)
      .where(eq(applicationStatuses.id, id));
    return row ?? null;
  }

  async findStatusByNameLower(name: string): Promise<ApplicationStatusRow | null> {
    const [row] = await this.db
      .select()
      .from(applicationStatuses)
      .where(sql`lower(${applicationStatuses.name}) = lower(${name})`);
    return row ?? null;
  }

  async insertStatus(name: string): Promise<ApplicationStatusRow> {
    return this.db.transaction(async (tx) => {
      const [maxRow] = await tx
        .select({ max: sql<number>`coalesce(max(${applicationStatuses.sortOrder}), -1)` })
        .from(applicationStatuses)
        .where(isNull(applicationStatuses.archivedAt));
      const [created] = await tx
        .insert(applicationStatuses)
        .values({ name, sortOrder: Number(maxRow?.max ?? -1) + 1 })
        .returning();
      return created as ApplicationStatusRow;
    });
  }

  async renameStatus(id: string, name: string): Promise<ApplicationStatusRow | null> {
    const [updated] = await this.db
      .update(applicationStatuses)
      .set({ name })
      .where(eq(applicationStatuses.id, id))
      .returning();
    return updated ?? null;
  }

  async swapActiveStatuses(
    id: string,
    direction: "up" | "down",
  ): Promise<"ok" | "not_found" | "archived"> {
    return this.db.transaction(async (tx) => {
      const active = await tx
        .select()
        .from(applicationStatuses)
        .where(isNull(applicationStatuses.archivedAt))
        .orderBy(asc(applicationStatuses.sortOrder), asc(applicationStatuses.createdAt))
        .for("update");
      const index = active.findIndex((s) => s.id === id);
      if (index === -1) {
        const [existing] = await tx
          .select({ id: applicationStatuses.id })
          .from(applicationStatuses)
          .where(eq(applicationStatuses.id, id));
        return existing ? "archived" : "not_found";
      }
      const neighbor = direction === "up" ? index - 1 : index + 1;
      if (neighbor < 0 || neighbor >= active.length) return "ok";
      const reordered = [...active];
      const current = reordered[index] as ApplicationStatusRow;
      const target = reordered[neighbor] as ApplicationStatusRow;
      reordered[index] = target;
      reordered[neighbor] = current;
      for (const [sortOrder, row] of reordered.entries()) {
        await tx
          .update(applicationStatuses)
          .set({ sortOrder })
          .where(eq(applicationStatuses.id, row.id));
      }
      return "ok";
    });
  }

  async archiveStatus(id: string): Promise<ApplicationStatusRow | null> {
    const [existing] = await this.db
      .select()
      .from(applicationStatuses)
      .where(eq(applicationStatuses.id, id));
    if (!existing) return null;
    if (existing.archivedAt !== null) return existing;
    const [updated] = await this.db
      .update(applicationStatuses)
      .set({ archivedAt: sql`now()` })
      .where(eq(applicationStatuses.id, id))
      .returning();
    return updated ?? null;
  }

  async unarchiveStatus(id: string): Promise<ApplicationStatusRow | null> {
    return this.db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(applicationStatuses)
        .where(eq(applicationStatuses.id, id))
        .for("update");
      if (!existing) return null;
      if (existing.archivedAt === null) return existing;
      const [maxRow] = await tx
        .select({ max: sql<number>`coalesce(max(${applicationStatuses.sortOrder}), -1)` })
        .from(applicationStatuses)
        .where(isNull(applicationStatuses.archivedAt));
      const [updated] = await tx
        .update(applicationStatuses)
        .set({ archivedAt: null, sortOrder: Number(maxRow?.max ?? -1) + 1 })
        .where(eq(applicationStatuses.id, id))
        .returning();
      return updated ?? null;
    });
  }

  async resumeExists(resumeId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: tailoredResumes.id })
      .from(tailoredResumes)
      .where(eq(tailoredResumes.id, resumeId));
    return row !== undefined;
  }

  timeline(resumeId: string): Promise<ApplicationTimelineEntry[]> {
    return this.db
      .select({
        id: applicationUpdates.id,
        resumeId: applicationUpdates.resumeId,
        statusId: applicationUpdates.statusId,
        statusName: applicationStatuses.name,
        statusArchivedAt: applicationStatuses.archivedAt,
        occurredAt: applicationUpdates.occurredAt,
        comment: applicationUpdates.comment,
        createdAt: applicationUpdates.createdAt,
      })
      .from(applicationUpdates)
      .innerJoin(applicationStatuses, eq(applicationUpdates.statusId, applicationStatuses.id))
      .where(eq(applicationUpdates.resumeId, resumeId))
      .orderBy(desc(applicationUpdates.occurredAt), desc(applicationUpdates.createdAt));
  }

  async currentStatuses(resumeIds?: string[]): Promise<Map<string, CurrentApplicationStatus>> {
    const result = new Map<string, CurrentApplicationStatus>();
    if (resumeIds && resumeIds.length === 0) return result;
    const rows = await this.db
      .selectDistinctOn([applicationUpdates.resumeId], {
        resumeId: applicationUpdates.resumeId,
        statusId: applicationUpdates.statusId,
        statusName: applicationStatuses.name,
        occurredAt: applicationUpdates.occurredAt,
      })
      .from(applicationUpdates)
      .innerJoin(applicationStatuses, eq(applicationUpdates.statusId, applicationStatuses.id))
      .where(resumeIds ? inArray(applicationUpdates.resumeId, resumeIds) : undefined)
      .orderBy(
        applicationUpdates.resumeId,
        desc(applicationUpdates.occurredAt),
        desc(applicationUpdates.createdAt),
      );
    for (const row of rows) result.set(row.resumeId, row);
    return result;
  }

  async insertUpdate(input: ApplicationUpdateInsert): Promise<ApplicationUpdateRow> {
    const [created] = await this.db.insert(applicationUpdates).values(input).returning();
    return created as ApplicationUpdateRow;
  }

  async findUpdate(resumeId: string, updateId: string): Promise<ApplicationUpdateRow | null> {
    const [row] = await this.db
      .select()
      .from(applicationUpdates)
      .where(and(eq(applicationUpdates.id, updateId), eq(applicationUpdates.resumeId, resumeId)));
    return row ?? null;
  }

  async updateUpdate(
    resumeId: string,
    updateId: string,
    patch: ApplicationUpdatePatch,
  ): Promise<ApplicationUpdateRow | null> {
    const [row] = await this.db
      .update(applicationUpdates)
      .set(patch)
      .where(and(eq(applicationUpdates.id, updateId), eq(applicationUpdates.resumeId, resumeId)))
      .returning();
    return row ?? null;
  }

  async deleteUpdate(resumeId: string, updateId: string): Promise<boolean> {
    const rows = await this.db
      .delete(applicationUpdates)
      .where(and(eq(applicationUpdates.id, updateId), eq(applicationUpdates.resumeId, resumeId)))
      .returning({ id: applicationUpdates.id });
    return rows.length > 0;
  }
}
