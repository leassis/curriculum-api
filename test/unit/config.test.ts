import { describe, expect, it } from "vitest";
import { resolveConfig } from "../../src/config";
import { ConfigError } from "../../src/services/errors";
import { TEST_PII_KEY, validConfig } from "../support/config";

function failure(input: unknown): ConfigError {
  try {
    resolveConfig(input as never);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return error as ConfigError;
  }
  throw new Error("expected resolveConfig to throw");
}

describe("config", () => {
  it("lists every missing required field", () => {
    const error = failure({});
    const required = [
      "databaseUrl",
      "openrouterApiKey",
      "sessionSecret",
      "turnstileSecret",
      "adminPasswordHash",
      "ipHashSalt",
      "piiEncryptionKey",
    ];
    expect(error.fields.sort()).toEqual([...required].sort());
    for (const field of required) expect(error.message).toContain(field);
    expect(failure(validConfig({ databaseUrl: "" })).fields).toEqual(["databaseUrl"]);
  });

  it("rejects a short session secret and a bad pii key", () => {
    expect(failure(validConfig({ sessionSecret: "short" })).fields).toEqual(["sessionSecret"]);
    expect(failure(validConfig({ piiEncryptionKey: "not base64 !!" })).fields).toEqual([
      "piiEncryptionKey",
    ]);
    const sixteenBytes = Buffer.alloc(16, 1).toString("base64");
    expect(failure(validConfig({ piiEncryptionKey: sixteenBytes })).message).toContain(
      "piiEncryptionKey",
    );
    expect(resolveConfig(validConfig({ piiEncryptionKey: TEST_PII_KEY })).piiEncryptionKey).toBe(
      TEST_PII_KEY,
    );
  });

  it("accepts models.import", () => {
    expect(resolveConfig(validConfig({ models: { import: "vendor/import" } })).models.import).toBe(
      "vendor/import",
    );
  });

  it("accepts an analyze model and temperature", () => {
    const resolved = resolveConfig(
      validConfig({ models: { analyze: "vendor/analyze" }, temperatures: { analyze: 0.2 } }),
    );
    expect(resolved.models.analyze).toBe("vendor/analyze");
    expect(resolved.temperatures.analyze).toBe(0.2);
    expect(failure(validConfig({ temperatures: { analyze: 3 } })).message).toContain("analyze");
  });

  it("applies documented defaults", () => {
    const { secureCookies: _omit, ...rest } = validConfig();
    const resolved = resolveConfig(rest);
    expect(resolved.basePath).toBe("");
    expect(resolved.secureCookies).toBe(true);
    expect(resolved.faviconUrl).toBeUndefined();
    expect(resolved.limits).toEqual({
      publicQuestionsPerIpPerDay: 5,
      recruiterQuestionsDefault: 10,
      publicMaxOutputTokens: 500,
      recruiterMaxOutputTokens: 1200,
      tailorMaxOutputTokens: 16000,
      analyzeMaxOutputTokens: 12000,
      importMaxOutputTokens: 16000,
      maxQuestionChars: 1000,
      maxHistoryMessages: 10,
      sessionTtlMinutes: 120,
    });
    const custom = resolveConfig(validConfig({ limits: { maxQuestionChars: 50 } }));
    expect(custom.limits.maxQuestionChars).toBe(50);
    expect(custom.limits.sessionTtlMinutes).toBe(120);
  });

  it("leaves unset temperatures out and validates set ones", () => {
    expect(resolveConfig(validConfig()).temperatures).toEqual({});
    const custom = resolveConfig(validConfig({ temperatures: { public: 0, tailor: 2 } }));
    expect(custom.temperatures).toEqual({ public: 0, tailor: 2 });
    expect(failure(validConfig({ temperatures: { public: 2.1 } })).fields).toEqual([
      "temperatures.public",
    ]);
    expect(failure(validConfig({ temperatures: { import: -0.1 } })).fields).toEqual([
      "temperatures.import",
    ]);
    expect(failure(validConfig({ temperatures: { recruiter: Number.NaN } })).fields).toEqual([
      "temperatures.recruiter",
    ]);
  });

  it("accepts only a same-origin faviconUrl path", () => {
    expect(resolveConfig(validConfig({ faviconUrl: "/favicon.svg?v=2" })).faviconUrl).toBe(
      "/favicon.svg?v=2",
    );
    for (const bad of [
      "favicon.svg",
      "//evil.example/x.svg",
      "/\\evil.example",
      "https://x.io/f.ico",
      "/a b",
    ]) {
      expect(failure(validConfig({ faviconUrl: bad })).fields).toEqual(["faviconUrl"]);
    }
  });

  it("keeps printTemplate on the resolved config", () => {
    const printTemplate = () => "" as never;
    expect(resolveConfig(validConfig({ printTemplate })).printTemplate).toBe(printTemplate);
  });

  it("rejects a printTemplate that is not a function", () => {
    const bad = validConfig({ printTemplate: "nope" as never });
    expect(() => resolveConfig(bad)).toThrow(TypeError);
    expect(() => resolveConfig(bad)).toThrow(/printTemplate/);
    for (const value of [42, {}, true]) {
      expect(() => resolveConfig(validConfig({ printTemplate: value as never }))).toThrow(
        /printTemplate/,
      );
    }
  });

  it("treats a null printTemplate as unset", () => {
    const unset = resolveConfig(validConfig({ printTemplate: null as never }));
    expect(unset.printTemplate).toBeUndefined();
  });
});
