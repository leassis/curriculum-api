import { beforeEach, describe, expect, it } from "vitest";
import { createTransactionRunner } from "../../../src/db/transaction";
import { CareerRepository } from "../../../src/repositories/career.repository";
import { PersonalInfoRepository } from "../../../src/repositories/personal-info.repository";
import { ProfileRepository } from "../../../src/repositories/profile.repository";
import { SettingsRepository } from "../../../src/repositories/settings.repository";
import type { CareerLibrary } from "../../../src/services/career/item";
import { CareerService } from "../../../src/services/career.service";
import { ValidationError } from "../../../src/services/errors";
import { LlmService } from "../../../src/services/llm.service";
import { PersonalInfoService } from "../../../src/services/personal-info.service";
import { ProfileService } from "../../../src/services/profile.service";
import { SettingsService } from "../../../src/services/settings.service";
import { item } from "../../support/career";
import { resolvedConfig, TEST_PII_KEY } from "../../support/config";
import { resetDb, testDb } from "../../support/db";
import { createRecordingModel } from "../../support/mock-llm";

const db = testDb();
const repo = new CareerRepository(db);

function makeService() {
  const config = resolvedConfig({ models: { import: "vendor/import" } });
  const settings = new SettingsService(new SettingsRepository(db), config);
  const personalInfo = new PersonalInfoService(new PersonalInfoRepository(db), TEST_PII_KEY);
  const profile = new ProfileService(new ProfileRepository(db));
  const llm = new LlmService(config, settings, personalInfo, createRecordingModel().factory, {
    info: () => {},
    warn: () => {},
    error: () => {},
  });
  const career = new CareerService(
    repo,
    personalInfo,
    profile,
    settings,
    llm,
    createTransactionRunner(db, (tx) => ({ career: new CareerRepository(tx) })),
  );
  return { career, personalInfo, profile };
}

describe("career repository", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  it("answers an empty library on a fresh database", async () => {
    expect(await repo.get()).toEqual({ version: 1, items: [] });
  });

  it("ensureRow, getForUpdate, and save round-trip a document", async () => {
    const stored = item("experience", { title: "Staff" });
    await db.transaction(async (tx) => {
      const scoped = new CareerRepository(tx);
      await scoped.ensureRow();
      const before = (await scoped.getForUpdate()) as CareerLibrary;
      expect(before).toEqual({ version: 1, items: [] });
      await scoped.save({ version: 1, items: [stored] });
    });
    expect(await repo.get()).toEqual({ version: 1, items: [stored] });
  });

  it("serializes 2 concurrent adds without lost updates (S2-2)", async () => {
    const { career } = makeService();
    await Promise.all([
      career.add("experience", { title: "Role A", organisation: "Acme", startYear: "2020" }),
      career.add("experience", { title: "Role B", organisation: "Globex", startYear: "2021" }),
    ]);

    const lib = await career.library();
    expect(lib.items.map((i) => i.title).sort()).toEqual(["Role A", "Role B"]);
  });

  it("handles 5 concurrent adds matching POOL_MAX without deadlock (S2-1, S2-2)", async () => {
    const { career } = makeService();
    await Promise.all(
      [1, 2, 3, 4, 5].map((n) =>
        career.add("experience", {
          title: `Role ${n}`,
          organisation: "Acme",
          startYear: String(2015 + n),
        }),
      ),
    );

    const lib = await career.library();
    expect(lib.items).toHaveLength(5);
    expect(lib.items.map((i) => i.title).sort()).toEqual([
      "Role 1",
      "Role 2",
      "Role 3",
      "Role 4",
      "Role 5",
    ]);
  });

  it("rolls back on PII violation leaving stored library unchanged (S2-1)", async () => {
    const { career, personalInfo } = makeService();
    await personalInfo.create({
      key: "EMAIL",
      label: "Email",
      value: "ada@example.com",
      visibility: "print",
      sortOrder: 0,
    });
    await career.add("experience", { title: "Clean", organisation: "Acme", startYear: "2020" });

    await expect(
      career.add("experience", {
        title: "Leaky ada@example.com",
        organisation: "Globex",
        startYear: "2021",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    const lib = await career.library();
    expect(lib.items.map((i) => i.title)).toEqual(["Clean"]);
  });
});
