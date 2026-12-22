import { describe, expect, it } from "vitest";
import { ConfigError, ValidationError } from "../../../src/services/errors";
import { SettingsService } from "../../../src/services/settings.service";
import { resolvedConfig } from "../../support/config";
import { FakeSettingsRepo } from "../../support/fakes/settings.fake";

describe("SettingsService", () => {
  it("model prefers override then config else ConfigError", async () => {
    const repo = new FakeSettingsRepo({ "model.public": "override/model" });
    const service = new SettingsService(
      repo,
      resolvedConfig({ models: { public: "cfg/public", tailor: "cfg/tailor" } }),
    );
    expect(await service.model("public")).toBe("override/model");
    expect(await service.model("tailor")).toBe("cfg/tailor");

    const error = await service.model("recruiter").catch((e) => e);
    expect(error).toBeInstanceOf(ConfigError);
    expect(error.message).toContain("model.recruiter");
    expect(error.fields).toEqual(["model.recruiter"]);
  });

  it("uses models.default for unset areas, after the analyze tailor fallback", async () => {
    const service = new SettingsService(
      new FakeSettingsRepo(),
      resolvedConfig({ models: { default: "cfg/default", public: "cfg/public" } }),
    );
    expect(await service.model("public")).toBe("cfg/public");
    expect(await service.model("recruiter")).toBe("cfg/default");
    expect(await service.model("analyze")).toBe("cfg/default");

    const withTailor = new SettingsService(
      new FakeSettingsRepo(),
      resolvedConfig({ models: { default: "cfg/default", tailor: "cfg/tailor" } }),
    );
    expect(await withTailor.model("analyze")).toBe("cfg/tailor");
  });

  it("resolves the import model from override then config", async () => {
    const config = resolvedConfig({ models: { import: "cfg/import" } });
    const overridden = new SettingsService(
      new FakeSettingsRepo({ "model.import": "ovr/import" }),
      config,
    );
    expect(await overridden.model("import")).toBe("ovr/import");
    expect(await new SettingsService(new FakeSettingsRepo(), config).model("import")).toBe(
      "cfg/import",
    );

    const error = await new SettingsService(new FakeSettingsRepo(), resolvedConfig())
      .model("import")
      .catch((e) => e);
    expect(error).toBeInstanceOf(ConfigError);
    expect(error.fields).toEqual(["model.import"]);
  });

  it("resolves the analyze model with a tailor fallback", async () => {
    const config = resolvedConfig({ models: { analyze: "cfg/analyze", tailor: "cfg/tailor" } });
    const overridden = new SettingsService(
      new FakeSettingsRepo({ "model.analyze": "ovr/analyze" }),
      config,
    );
    expect(await overridden.model("analyze")).toBe("ovr/analyze");
    expect(await new SettingsService(new FakeSettingsRepo(), config).model("analyze")).toBe(
      "cfg/analyze",
    );

    const tailorOnly = resolvedConfig({ models: { tailor: "cfg/tailor" } });
    expect(await new SettingsService(new FakeSettingsRepo(), tailorOnly).model("analyze")).toBe(
      "cfg/tailor",
    );
    const tailorOverride = new SettingsService(
      new FakeSettingsRepo({ "model.tailor": "ovr/tailor" }),
      tailorOnly,
    );
    expect(await tailorOverride.model("analyze")).toBe("ovr/tailor");

    const error = await new SettingsService(new FakeSettingsRepo(), resolvedConfig())
      .model("analyze")
      .catch((e) => e);
    expect(error).toBeInstanceOf(ConfigError);
    expect(error.fields).toEqual(["model.analyze"]);
  });

  it("gives the analyze area no reasoning effort and no temperature by default", async () => {
    const service = new SettingsService(new FakeSettingsRepo(), resolvedConfig());
    expect(await service.temperature("analyze")).toBeUndefined();
    expect(await service.reasoningEffort("analyze")).toBeUndefined();
    const overridden = new SettingsService(
      new FakeSettingsRepo({ "temperature.analyze": "0.3", "reasoning.analyze": "high" }),
      resolvedConfig(),
    );
    expect(await overridden.temperature("analyze")).toBe(0.3);
    expect(await overridden.reasoningEffort("analyze")).toBe("high");
  });

  it("accepts the analyze override keys", async () => {
    const repo = new FakeSettingsRepo();
    const service = new SettingsService(repo, resolvedConfig());
    await service.set("model.analyze", "a/b");
    await service.set("temperature.analyze", "0.2");
    await service.set("reasoning.analyze", "medium");
    expect(repo.rows).toEqual({
      "model.analyze": "a/b",
      "temperature.analyze": "0.2",
      "reasoning.analyze": "medium",
    });
  });

  it("limit prefers override then config", async () => {
    const repo = new FakeSettingsRepo({ "limits.maxQuestionChars": "250" });
    const service = new SettingsService(
      repo,
      resolvedConfig({ limits: { maxHistoryMessages: 4 } }),
    );
    expect(await service.limit("maxQuestionChars")).toBe(250);
    expect(await service.limit("maxHistoryMessages")).toBe(4);
    expect(await service.limit("sessionTtlMinutes")).toBe(120);
  });

  it("limit ignores a stored output budget that is not a positive integer", async () => {
    for (const bad of ["0", "-1", "1.5", "abc"]) {
      const repo = new FakeSettingsRepo({ "limits.tailorMaxOutputTokens": bad });
      const service = new SettingsService(repo, resolvedConfig());
      expect(await service.limit("tailorMaxOutputTokens")).toBe(16000);
    }
  });

  it("set validates keys and values and deletes on empty", async () => {
    const repo = new FakeSettingsRepo();
    const service = new SettingsService(repo, resolvedConfig());

    await service.set("model.public", "a/b");
    await service.set("limits.maxQuestionChars", "300");
    await service.set("print.pageSize", "Letter");
    expect(repo.rows).toEqual({
      "model.public": "a/b",
      "limits.maxQuestionChars": "300",
      "print.pageSize": "Letter",
    });
    expect(await service.pageSize()).toBe("Letter");

    await service.set("model.public", "");
    expect(repo.rows["model.public"]).toBeUndefined();

    for (const [key, value] of [
      ["unknown.key", "x"],
      ["limits.nope", "5"],
      ["limits.maxQuestionChars", "0"],
      ["limits.maxQuestionChars", "-3"],
      ["limits.maxQuestionChars", "1.5"],
      ["limits.maxQuestionChars", "abc"],
      ["print.pageSize", "A3"],
    ] as const) {
      await expect(service.set(key, value)).rejects.toBeInstanceOf(ValidationError);
    }
    expect(repo.rows["limits.maxQuestionChars"]).toBe("300");
    expect(await new SettingsService(new FakeSettingsRepo(), resolvedConfig()).pageSize()).toBe(
      "A4",
    );
  });

  it("temperature prefers a valid override, then config, else none", async () => {
    const repo = new FakeSettingsRepo({
      "temperature.public": "0.9",
      "temperature.recruiter": "default",
      "temperature.tailor": "3",
      "temperature.import": "abc",
    });
    const service = new SettingsService(repo, resolvedConfig({ temperatures: { tailor: 0.2 } }));
    expect(await service.temperature("public")).toBe(0.9);
    // A legacy "default" row is no longer special: invalid, so it falls back (here to none).
    expect(await service.temperature("recruiter")).toBeUndefined();
    expect(await service.temperature("tailor")).toBe(0.2);
    expect(await service.temperature("import")).toBeUndefined();
    const plain = new SettingsService(new FakeSettingsRepo(), resolvedConfig());
    expect(await plain.temperature("public")).toBeUndefined();
    expect(await plain.temperature("tailor")).toBeUndefined();
  });

  it("set validates temperature values", async () => {
    const repo = new FakeSettingsRepo();
    const service = new SettingsService(repo, resolvedConfig());
    for (const ok of ["0", "2", "0.7", "1.25"]) {
      await service.set("temperature.public", ok);
      expect(repo.rows["temperature.public"]).toBe(ok);
    }
    for (const bad of ["2.1", "-0.5", "-1", "abc", "1e0", ".5", "default"]) {
      await expect(service.set("temperature.tailor", bad)).rejects.toBeInstanceOf(ValidationError);
    }
    expect(repo.rows["temperature.tailor"]).toBeUndefined();
  });

  it("reasoning effort is a valid override, else none", async () => {
    const repo = new FakeSettingsRepo({
      "reasoning.public": "high",
      "reasoning.recruiter": "turbo",
    });
    const service = new SettingsService(repo, resolvedConfig());
    expect(await service.reasoningEffort("public")).toBe("high");
    expect(await service.reasoningEffort("tailor")).toBeUndefined();
    expect(await service.reasoningEffort("recruiter")).toBeUndefined();
    expect(await service.reasoningEffort("import")).toBeUndefined();
    const plain = new SettingsService(new FakeSettingsRepo(), resolvedConfig());
    expect(await plain.reasoningEffort("tailor")).toBeUndefined();
    expect(await plain.reasoningEffort("public")).toBeUndefined();
    const invalidTailor = new SettingsService(
      new FakeSettingsRepo({ "reasoning.tailor": "turbo" }),
      resolvedConfig(),
    );
    expect(await invalidTailor.reasoningEffort("tailor")).toBeUndefined();
  });

  it("set validates reasoning effort values", async () => {
    const repo = new FakeSettingsRepo();
    const service = new SettingsService(repo, resolvedConfig());
    for (const ok of ["xhigh", "high", "medium", "low", "minimal", "none"]) {
      await service.set("reasoning.tailor", ok);
      expect(repo.rows["reasoning.tailor"]).toBe(ok);
    }
    for (const bad of ["turbo", "LOW", "default", "2000"]) {
      await expect(service.set("reasoning.public", bad)).rejects.toBeInstanceOf(ValidationError);
    }
    expect(repo.rows["reasoning.public"]).toBeUndefined();
  });

  it("early career year defaults to 2007", async () => {
    const service = new SettingsService(new FakeSettingsRepo(), resolvedConfig());
    expect(await service.earlyCareerYear()).toBe(2007);
  });

  it("stores an early career year from 1950 to 2100", async () => {
    const repo = new FakeSettingsRepo();
    const service = new SettingsService(repo, resolvedConfig());
    await service.set("resume.earlyCareerYear", "2013");
    expect(repo.rows["resume.earlyCareerYear"]).toBe("2013");
    expect(await service.earlyCareerYear()).toBe(2013);
    await service.set("resume.earlyCareerYear", "1950");
    expect(await service.earlyCareerYear()).toBe(1950);
    await service.set("resume.earlyCareerYear", "2100");
    expect(await service.earlyCareerYear()).toBe(2100);
  });

  it("rejects an early career year outside 1950 to 2100", async () => {
    const repo = new FakeSettingsRepo({ "resume.earlyCareerYear": "2010" });
    const service = new SettingsService(repo, resolvedConfig());
    for (const bad of ["1949", "2101", "abc", "2007.5"]) {
      await expect(service.set("resume.earlyCareerYear", bad)).rejects.toThrow(/Early Career/);
      await expect(service.set("resume.earlyCareerYear", bad)).rejects.toBeInstanceOf(
        ValidationError,
      );
    }
    expect(repo.rows["resume.earlyCareerYear"]).toBe("2010");
    expect(await service.earlyCareerYear()).toBe(2010);
  });

  it("early career year off returns null", async () => {
    const repo = new FakeSettingsRepo();
    const service = new SettingsService(repo, resolvedConfig());
    await service.set("resume.earlyCareerYear", "off");
    expect(repo.rows["resume.earlyCareerYear"]).toBe("off");
    expect(await service.earlyCareerYear()).toBeNull();
  });

  it("clearing the early career year restores 2007", async () => {
    const repo = new FakeSettingsRepo({ "resume.earlyCareerYear": "off" });
    const service = new SettingsService(repo, resolvedConfig());
    await service.set("resume.earlyCareerYear", "");
    expect(repo.rows["resume.earlyCareerYear"]).toBeUndefined();
    expect(await service.earlyCareerYear()).toBe(2007);
  });

  it("older role bullets is empty by default", async () => {
    const service = new SettingsService(new FakeSettingsRepo(), resolvedConfig());
    expect(await service.olderRoleBullets()).toBeNull();
  });

  it("stores older role bullets from 1 to 10 and clears them", async () => {
    const repo = new FakeSettingsRepo();
    const service = new SettingsService(repo, resolvedConfig());
    await service.set("resume.olderRoleBullets", "3");
    expect(await service.olderRoleBullets()).toBe(3);
    await service.set("resume.olderRoleBullets", "10");
    expect(await service.olderRoleBullets()).toBe(10);
    await service.set("resume.olderRoleBullets", "");
    expect(await service.olderRoleBullets()).toBeNull();
  });

  it("rejects older role bullets outside 1 to 10", async () => {
    const repo = new FakeSettingsRepo({ "resume.olderRoleBullets": "2" });
    const service = new SettingsService(repo, resolvedConfig());
    for (const bad of ["0", "11", "abc"]) {
      await expect(service.set("resume.olderRoleBullets", bad)).rejects.toThrow(
        /Max bullets for older roles/,
      );
      await expect(service.set("resume.olderRoleBullets", bad)).rejects.toBeInstanceOf(
        ValidationError,
      );
    }
    expect(repo.rows["resume.olderRoleBullets"]).toBe("2");
  });

  it("resolves admin.timezone with UTC fallback and validates via Intl (criteria 22-24)", async () => {
    const repo = new FakeSettingsRepo();
    const service = new SettingsService(repo, resolvedConfig());
    expect(await service.timezone()).toBe("UTC");
    await service.set("admin.timezone", "Asia/Kolkata");
    expect(await service.timezone()).toBe("Asia/Kolkata");
    await expect(service.set("admin.timezone", "Mars/Olympus")).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(repo.rows["admin.timezone"]).toBe("Asia/Kolkata");
    repo.rows["admin.timezone"] = "Mars/Olympus";
    expect(await service.timezone()).toBe("UTC");
  });
});
