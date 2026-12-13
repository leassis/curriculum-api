import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { serverOptions } from "../../../examples/node/server";

describe("node example", () => {
  it("uses port 3001 and insecure cookies", () => {
    const options = serverOptions({
      DATABASE_URL: "postgres://x",
      OPENROUTER_API_KEY: "key",
      MODEL_PUBLIC: "vendor/model",
      MODEL_IMPORT: "vendor/import",
      TEMPERATURE_PUBLIC: "0.7",
      TEMPERATURE_TAILOR: "",
    });
    expect(options.port).toBe(3001);
    expect(options.secureCookies).toBe(false);
    expect(options.databaseUrl).toBe("postgres://x");
    expect(options.openrouterApiKey).toBe("key");
    expect(options.models).toEqual({
      default: undefined,
      public: "vendor/model",
      tailor: undefined,
      recruiter: undefined,
      import: "vendor/import",
    });
    expect(options.temperatures).toEqual({
      public: 0.7,
      tailor: undefined,
      recruiter: undefined,
      import: undefined,
    });
  });

  it("reads MODEL_ANALYZE and TEMPERATURE_ANALYZE", () => {
    const options = serverOptions({ MODEL_ANALYZE: "vendor/analyze", TEMPERATURE_ANALYZE: "0.2" });
    expect(options.models?.analyze).toBe("vendor/analyze");
    expect(options.temperatures?.analyze).toBe(0.2);
    const unset = serverOptions({ MODEL_ANALYZE: "", TEMPERATURE_ANALYZE: "" });
    expect(unset.models?.analyze).toBeUndefined();
    expect(unset.temperatures?.analyze).toBeUndefined();
  });

  it("documents MODEL_ANALYZE and TEMPERATURE_ANALYZE in .env.example and the README", () => {
    for (const file of [".env.example", "README.md"]) {
      const text = readFileSync(new URL(`../../../${file}`, import.meta.url), "utf8");
      expect(text, file).toContain("MODEL_ANALYZE");
      expect(text, file).toContain("TEMPERATURE_ANALYZE");
    }
  });
});
