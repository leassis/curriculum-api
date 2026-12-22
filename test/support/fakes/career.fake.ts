import type { CareerRepo } from "../../../src/repositories/career.repository";

export class FakeCareerRepo implements CareerRepo {
  constructor(public document: unknown = { version: 1, items: [] }) {}

  writes = 0;

  async get(): Promise<unknown> {
    return this.document;
  }

  async ensureRow(): Promise<void> {}

  async getForUpdate(): Promise<unknown> {
    return this.document;
  }

  async save(document: unknown): Promise<void> {
    this.document = document;
    this.writes += 1;
  }
}
