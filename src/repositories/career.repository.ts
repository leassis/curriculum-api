import { eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { careerLibrary } from "../db/schema.js";

const EMPTY = { version: 1, items: [] };

export interface CareerRepo {
  get(): Promise<unknown>;
  ensureRow(): Promise<void>;
  getForUpdate(): Promise<unknown>;
  save(document: unknown): Promise<void>;
}

export class CareerRepository implements CareerRepo {
  constructor(private readonly db: Db) {}

  async get(): Promise<unknown> {
    const [row] = await this.db.select().from(careerLibrary).where(eq(careerLibrary.id, 1));
    return row?.document ?? EMPTY;
  }

  async ensureRow(): Promise<void> {
    await this.db.insert(careerLibrary).values({ id: 1 }).onConflictDoNothing();
  }

  async getForUpdate(): Promise<unknown> {
    const [row] = await this.db
      .select()
      .from(careerLibrary)
      .where(eq(careerLibrary.id, 1))
      .for("update");
    return row?.document ?? EMPTY;
  }

  async save(document: unknown): Promise<void> {
    await this.db
      .update(careerLibrary)
      .set({ document, updatedAt: sql`now()` })
      .where(eq(careerLibrary.id, 1));
  }
}
