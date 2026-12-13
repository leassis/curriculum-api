import { APICallError } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  LlmOutputInvalidError,
  LlmUnavailableError,
  PiiLeakError,
} from "../../../src/services/errors";
import { describeLlmError, LlmService } from "../../../src/services/llm.service";
import { PersonalInfoService } from "../../../src/services/personal-info.service";
import { SettingsService } from "../../../src/services/settings.service";
import { TailorOutputSchema } from "../../../src/services/tailor/output";
import { resolvedConfig, TEST_PII_KEY } from "../../support/config";
import { FakePersonalInfoRepo } from "../../support/fakes/personal-info.fake";
import { FakeSettingsRepo } from "../../support/fakes/settings.fake";
import { createRecordingModel, type RecordingModelOptions } from "../../support/mock-llm";

const API_KEY = "sk-or-super-secret";
const EMAIL = "ada@example.com";
const PHONE = "+55 11 91234-5678";

async function setup(mock: RecordingModelOptions = {}, overrides: Record<string, string> = {}) {
  const config = resolvedConfig({
    openrouterApiKey: API_KEY,
    models: {
      public: "vendor/public-model",
      recruiter: "vendor/recruiter-model",
      tailor: "vendor/tailor-model",
    },
  });
  const settings = new SettingsService(new FakeSettingsRepo(overrides), config);
  const personalInfo = new PersonalInfoService(new FakePersonalInfoRepo(), TEST_PII_KEY);
  await personalInfo.create({ key: "EMAIL", label: "Email", value: EMAIL, visibility: "public" });
  await personalInfo.create({ key: "PHONE", label: "Phone", value: PHONE, visibility: "print" });
  const { factory, calls } = createRecordingModel(mock);
  const logs: { level: string; message: string; data: unknown }[] = [];
  const logger = {
    info: (message: string, data?: unknown) => logs.push({ level: "info", message, data }),
    warn: (message: string, data?: unknown) => logs.push({ level: "warn", message, data }),
    error: (message: string, data?: unknown) => logs.push({ level: "error", message, data }),
  };
  const llm = new LlmService(config, settings, personalInfo, factory, logger);
  return { llm, calls, logs };
}

async function read(stream: ReadableStream<string>): Promise<string> {
  let out = "";
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out;
    out += value;
  }
}

const baseReq = {
  area: "public" as const,
  system: "You answer questions about the candidate.",
  body: "Senior engineer with ten years of experience.",
  messages: [{ role: "user" as const, content: "What do you do?" }],
  maxOutputTokens: 321,
};

describe("LlmService", () => {
  it("refuses a body with pii without calling the provider", async () => {
    const { llm, calls, logs } = await setup();
    const leakyBody = `Contact: ${EMAIL.toUpperCase()}`;

    await expect(llm.stream({ ...baseReq, body: leakyBody })).rejects.toBeInstanceOf(PiiLeakError);
    await expect(llm.stream({ ...baseReq, system: `Call ${PHONE}` })).rejects.toBeInstanceOf(
      PiiLeakError,
    );
    await expect(
      llm.generate({ ...baseReq, body: leakyBody, input: "tailor" }),
    ).rejects.toBeInstanceOf(PiiLeakError);

    expect(calls).toHaveLength(0);
    const warns = logs.filter((l) => l.level === "warn");
    expect(warns.length).toBeGreaterThan(0);
    expect(warns[0]?.data).toEqual({ fieldKey: "EMAIL" });
    const logged = JSON.stringify(logs);
    expect(logged).not.toContain("example.com");
    expect(logged).not.toContain("91234");
  });

  it("redacts pii in user messages", async () => {
    const { llm, calls } = await setup();
    const { stream } = await llm.stream({
      ...baseReq,
      messages: [{ role: "user", content: `is ${EMAIL} yours?` }],
    });
    await read(stream);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.prompt).toContain("is [redacted] yours?");
    expect(calls[0]?.prompt).not.toContain("example.com");

    await llm.generate({ ...baseReq, input: `call me at ${PHONE}` });
    expect(calls[1]?.prompt).toContain("call me at [redacted]");
    expect(calls[1]?.prompt).not.toContain("91234");
  });

  it("uses the settings model and max output tokens", async () => {
    const { llm, calls } = await setup();
    const result = await llm.stream({ ...baseReq, area: "recruiter" });
    await read(result.stream);
    expect(result.model).toBe("vendor/recruiter-model");
    expect(calls[0]?.modelId).toBe("vendor/recruiter-model");
    expect(calls[0]?.maxOutputTokens).toBe(321);
    expect(calls[0]?.prompt).toContain("<cv>\nSenior engineer");

    const generated = await llm.generate({ ...baseReq, input: "x", maxOutputTokens: 55 });
    expect(generated.model).toBe("vendor/public-model");
    expect(calls[1]?.maxOutputTokens).toBe(55);
  });

  it("throws LlmUnavailableError before the first chunk", async () => {
    const { llm } = await setup({ failBeforeFirstChunk: true });
    await expect(llm.stream(baseReq)).rejects.toBeInstanceOf(LlmUnavailableError);
  });

  it("logs the provider error when the stream fails", async () => {
    const { llm, logs } = await setup({ failBeforeFirstChunk: true });
    const error = await llm.stream(baseReq).catch((e: unknown) => e);
    expect((error as Error).cause).toBeInstanceOf(Error);
    const failed = logs.filter((l) => l.level === "error");
    expect(failed).toHaveLength(1);
    expect(failed[0]?.message).toBe("llm call failed");
    expect(failed[0]?.data).toMatchObject({
      area: "public",
      model: "vendor/public-model",
      message: "provider down",
    });
    expect(JSON.stringify(failed[0]?.data)).not.toContain("Senior engineer");
  });

  it("logs the provider error when generate fails", async () => {
    const logs: unknown[][] = [];
    const config = resolvedConfig({ models: { public: "vendor/public" } });
    const outage = new LlmService(
      config,
      new SettingsService(new FakeSettingsRepo(), config),
      new PersonalInfoService(new FakePersonalInfoRepo(), TEST_PII_KEY),
      (modelId) =>
        new MockLanguageModelV4({
          modelId,
          doGenerate: async () => {
            throw new APICallError({
              message: "Payment Required",
              url: "https://openrouter.ai/api/v1/chat/completions",
              requestBodyValues: {},
              statusCode: 402,
              responseBody: '{"error":{"message":"Insufficient credits"}}',
              isRetryable: false,
            });
          },
        }),
      { info: () => {}, warn: () => {}, error: (...args) => logs.push(args) },
    );
    const error = await outage.generate({ ...baseReq, input: "x" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LlmUnavailableError);
    expect(logs).toHaveLength(1);
    expect(logs[0]?.[1]).toMatchObject({
      area: "public",
      model: "vendor/public",
      name: "AI_APICallError",
      message: "Payment Required",
      statusCode: 402,
      responseBody: '{"error":{"message":"Insufficient credits"}}',
    });
  });

  it("describes a non-Error failure", () => {
    expect(describeLlmError("boom")).toEqual({ message: "boom" });
  });

  it("streams the chunks in order after the first one", async () => {
    const { llm } = await setup({ chunks: ["a", "b", "c"] });
    const { stream } = await llm.stream(baseReq);
    expect(await read(stream)).toBe("abc");
  });

  it("logs model usage and latency and never secrets", async () => {
    const { llm, logs } = await setup();
    const { stream } = await llm.stream({
      ...baseReq,
      messages: [{ role: "user", content: `my mail is ${EMAIL}` }],
    });
    await read(stream);
    await vi.waitFor(() => expect(logs.some((l) => l.message === "llm call")).toBe(true));

    const call = logs.find((l) => l.message === "llm call")?.data as Record<string, unknown>;
    expect(call.model).toBe("vendor/public-model");
    expect(call.inputTokens).toBe(3);
    expect(call.outputTokens).toBe(5);
    expect(typeof call.latencyMs).toBe("number");

    const logged = JSON.stringify(logs);
    for (const secret of [
      API_KEY,
      "What do you do",
      "Senior engineer",
      EMAIL,
      "example.com",
      "91234",
    ]) {
      expect(logged).not.toContain(secret);
    }
  });
});

/** Every object property in a JSON Schema, with its path, walking nested objects and arrays. */
function properties(schema: unknown, path = ""): { path: string; node: Record<string, unknown> }[] {
  const node = schema as Record<string, unknown>;
  const out: { path: string; node: Record<string, unknown> }[] = [];
  const props = (node.properties ?? {}) as Record<string, unknown>;
  for (const [key, child] of Object.entries(props)) {
    const p = path ? `${path}.${key}` : key;
    out.push({ path: p, node: child as Record<string, unknown> }, ...properties(child, p));
  }
  if (node.items) out.push(...properties(node.items, `${path}[]`));
  return out;
}

describe("llm service generate object", () => {
  const objectReq = {
    area: "tailor" as const,
    system: "Tailor the CV.",
    body: "## Experience\n### Engineer [c1]",
    input: "Today's date: 2026-11-23",
    maxOutputTokens: 600,
    schema: TailorOutputSchema,
    schemaName: "tailored_resume",
  };
  const reply = {
    headline: "Engineer",
    summary: "Lead",
    items: [{ source_id: "c1", text: "Did things", bullets: ["One"], skills: [] }],
    skill_groups: [{ title: "Backend", skills: ["Go"] }],
    score: 70,
    score_rationale: "Covers the core requirements.",
    missing_skills: ["Kubernetes"],
    omissions: [{ what: "A bullet", reason: "Off topic" }],
    job_description_short: "- Engineer",
  };

  it("returns the parsed object and the model through a structured model", async () => {
    const { llm, calls, logs } = await setup({ text: JSON.stringify(reply) });
    const result = await llm.generateObject({ ...objectReq, area: "public" });
    expect(result).toEqual({ object: reply, model: "vendor/public-model" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.structured).toBe(true);
    expect(calls[0]?.maxOutputTokens).toBe(600);
    expect(calls[0]?.prompt).toContain("<cv>\n## Experience");
    expect(logs.find((l) => l.message === "llm call")?.data).toMatchObject({
      model: "vendor/public-model",
      inputTokens: 3,
      outputTokens: 5,
    });
  });

  it("sends the schema with a description on every field", async () => {
    const { llm, calls } = await setup({ text: JSON.stringify(reply) });
    await llm.generateObject(objectReq);
    const format = calls[0]?.responseFormat;
    expect(format?.type).toBe("json");
    const sent = format?.type === "json" ? format : undefined;
    expect(sent?.name).toBe("tailored_resume");
    const props = properties(sent?.schema);
    expect(props.map((p) => p.path)).toEqual([
      "headline",
      "summary",
      "items",
      "items[].source_id",
      "items[].text",
      "items[].bullets",
      "items[].skills",
      "skill_groups",
      "skill_groups[].title",
      "skill_groups[].skills",
      "score",
      "score_rationale",
      "missing_skills",
      "omissions",
      "omissions[].what",
      "omissions[].reason",
      "job_description_short",
    ]);
    for (const { path, node } of props) {
      expect(typeof node.description, path).toBe("string");
      expect((node.description as string).length, path).toBeGreaterThan(0);
    }
    const tree = (sent?.schema ?? {}) as {
      properties: {
        items: { items: { properties: { bullets: { items: { description?: string } } } } };
      };
    };
    expect(tree.properties.items.items.properties.bullets.items.description).toBeTruthy();
  });

  it("tells invalid output apart from an outage", async () => {
    for (const text of ["not json", JSON.stringify({ items: [] }), '{"sections": [}']) {
      const { llm } = await setup({ text });
      await expect(llm.generateObject(objectReq)).rejects.toBeInstanceOf(LlmOutputInvalidError);
    }
    const config = resolvedConfig({ models: { tailor: "vendor/tailor" } });
    const outage = new LlmService(
      config,
      new SettingsService(new FakeSettingsRepo(), config),
      new PersonalInfoService(new FakePersonalInfoRepo(), TEST_PII_KEY),
      (modelId) =>
        new MockLanguageModelV4({
          modelId,
          doGenerate: async () => {
            throw new Error("provider down");
          },
        }),
      { info: () => {}, warn: () => {}, error: () => {} },
    );
    const error = await outage.generateObject(objectReq).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LlmUnavailableError);
    expect(error).not.toBeInstanceOf(LlmOutputInvalidError);
  });

  it("treats a reply with no text as invalid output and logs why it stopped", async () => {
    const config = resolvedConfig({ models: { tailor: "vendor/tailor" } });
    const logs: { message: string; data: unknown }[] = [];
    const empty = new LlmService(
      config,
      new SettingsService(new FakeSettingsRepo(), config),
      new PersonalInfoService(new FakePersonalInfoRepo(), TEST_PII_KEY),
      (modelId) =>
        new MockLanguageModelV4({
          modelId,
          doGenerate: async () => ({
            content: [],
            finishReason: { unified: "length", raw: "length" },
            usage: {
              inputTokens: { total: 3, noCache: 3, cacheRead: undefined, cacheWrite: undefined },
              outputTokens: { total: 600, text: 0, reasoning: 600 },
            },
            warnings: [],
          }),
        }),
      {
        info: () => {},
        warn: () => {},
        error: (message, data) => logs.push({ message, data }),
      },
    );
    const error = await empty.generateObject(objectReq).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LlmOutputInvalidError);
    expect(logs).toHaveLength(1);
    expect(logs[0]?.data).toMatchObject({
      area: "tailor",
      name: "AI_NoOutputGeneratedError",
      finishReason: "length",
      rawFinishReason: "length",
      outputTokens: 600,
      reasoningTokens: 600,
    });
  });

  it("refuses a body with pii without calling the provider", async () => {
    const { llm, calls } = await setup({ text: JSON.stringify(reply) });
    await expect(
      llm.generateObject({ ...objectReq, body: `Mail ${EMAIL}` }),
    ).rejects.toBeInstanceOf(PiiLeakError);
    expect(calls).toHaveLength(0);
  });

  it("redacts pii in the input", async () => {
    const { llm, calls } = await setup({ text: JSON.stringify(reply) });
    await llm.generateObject({ ...objectReq, input: `call ${PHONE}` });
    expect(calls[0]?.prompt).toContain("call [redacted]");
    expect(calls[0]?.prompt).not.toContain("91234");
  });
});

describe("LlmService temperature", () => {
  const input = { system: "Sys.", body: "Body.", input: "Go.", maxOutputTokens: 50 };
  const json = JSON.stringify({ ok: true });
  const schema = TailorOutputSchema;

  it("sends no temperature when none is set", async () => {
    const { llm, calls } = await setup({ text: json });
    await read((await llm.stream(baseReq)).stream);
    await llm.generate({ ...input, area: "tailor" });
    await llm
      .generateObject({ ...input, area: "recruiter", schema, schemaName: "x" })
      .catch(() => {});
    expect(calls.map((c) => c.temperature)).toEqual([undefined, undefined, undefined]);
  });

  it("sends an override on stream, generate and generateObject", async () => {
    const { llm, calls } = await setup(
      { text: json },
      { "temperature.public": "0.9", "temperature.tailor": "0" },
    );
    await read((await llm.stream(baseReq)).stream);
    await llm.generate({ ...input, area: "tailor" });
    await llm.generateObject({ ...input, area: "tailor", schema, schemaName: "x" }).catch(() => {});
    expect(calls.map((c) => c.temperature)).toEqual([0.9, 0, 0]);
  });
});

describe("LlmService reasoning effort", () => {
  const input = { system: "Sys.", body: "Body.", input: "Go.", maxOutputTokens: 50 };
  const json = JSON.stringify({ ok: true });
  const schema = TailorOutputSchema;

  it("sends nothing by default in any area", async () => {
    const { llm, calls } = await setup({ text: json });
    await read((await llm.stream(baseReq)).stream);
    await llm.generate({ ...input, area: "recruiter" });
    await llm.generateObject({ ...input, area: "tailor", schema, schemaName: "x" }).catch(() => {});
    expect(calls.map((c) => c.reasoningEffort)).toEqual([undefined, undefined, undefined]);
  });

  it("sends an override on stream, generate and generateObject, and none for an unset area", async () => {
    const { llm, calls } = await setup(
      { text: json },
      {
        "reasoning.public": "minimal",
        "reasoning.recruiter": "high",
      },
    );
    await read((await llm.stream(baseReq)).stream);
    await llm.generate({ ...input, area: "recruiter" });
    await llm.generateObject({ ...input, area: "tailor", schema, schemaName: "x" }).catch(() => {});
    expect(calls.map((c) => c.reasoningEffort)).toEqual(["minimal", "high", undefined]);
  });

  describe("in the logs", () => {
    const objectReq = {
      area: "tailor" as const,
      system: "Tailor the CV.",
      body: "## Experience\n### Engineer [c1]",
      input: "Today's date: 2026-11-23",
      maxOutputTokens: 600,
      schema: TailorOutputSchema,
      schemaName: "tailored_resume",
    };
    function emptyLengthService(overrides: Record<string, string>) {
      const config = resolvedConfig({ models: { tailor: "vendor/tailor" } });
      const logs: { level: string; message: string; data: unknown }[] = [];
      const llm = new LlmService(
        config,
        new SettingsService(new FakeSettingsRepo(overrides), config),
        new PersonalInfoService(new FakePersonalInfoRepo(), TEST_PII_KEY),
        (modelId) =>
          new MockLanguageModelV4({
            modelId,
            doGenerate: async () => ({
              content: [],
              finishReason: { unified: "length", raw: "length" },
              usage: {
                inputTokens: { total: 3, noCache: 3, cacheRead: undefined, cacheWrite: undefined },
                outputTokens: { total: 600, text: 0, reasoning: 600 },
              },
              warnings: [],
            }),
          }),
        {
          info: (message, data) => logs.push({ level: "info", message, data }),
          warn: () => {},
          error: (message, data) => logs.push({ level: "error", message, data }),
        },
      );
      return { llm, logs };
    }

    it("names the effort sent on a stopped structured call", async () => {
      const { llm, logs } = emptyLengthService({ "reasoning.tailor": "medium" });
      await llm.generateObject(objectReq).catch(() => {});
      expect(logs.find((l) => l.message === "llm call failed")?.data).toMatchObject({
        area: "tailor",
        finishReason: "length",
        reasoningEffort: "medium",
      });
    });

    it("refuses a complete reply that ran out of budget", async () => {
      const { llm } = await setup({
        text: JSON.stringify({ ok: true }),
        finishReason: "length",
      });
      const schema = z.object({ ok: z.boolean() });
      await expect(llm.generateObject({ ...objectReq, schema })).rejects.toBeInstanceOf(
        LlmOutputInvalidError,
      );
    });

    it("logs not-sent when no effort is sent", async () => {
      const { llm, logs } = emptyLengthService({});
      await llm.generateObject(objectReq).catch(() => {});
      expect(logs.find((l) => l.message === "llm call failed")?.data).toMatchObject({
        reasoningEffort: "not-sent",
      });
    });

    it("names the effort when a stream fails and on the usage log", async () => {
      const failing = await setup({ failBeforeFirstChunk: true }, { "reasoning.public": "high" });
      await failing.llm.stream(baseReq).catch(() => {});
      expect(failing.logs.find((l) => l.level === "error")?.data).toMatchObject({
        reasoningEffort: "high",
      });
      const ok = await setup({ text: "hi" }, { "reasoning.public": "minimal" });
      await read((await ok.llm.stream(baseReq)).stream);
      await vi.waitFor(() => expect(ok.logs.some((l) => l.message === "llm call")).toBe(true));
      expect(ok.logs.find((l) => l.message === "llm call")?.data).toMatchObject({
        reasoningEffort: "minimal",
      });
    });
  });
});
