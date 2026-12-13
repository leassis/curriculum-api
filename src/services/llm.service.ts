import {
  APICallError,
  generateText,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
  RetryError,
  streamText,
} from "ai";
import type { z } from "zod";
import type { ResolvedConfig } from "../config.js";
import { firstChunk } from "../llm/first-chunk.js";
import type { ModelFactory } from "../llm/openrouter.js";
import { findPii, type PiiField, redactPii } from "../llm/pii-guard.js";
import type { ReasoningEffort } from "../llm/reasoning.js";
import { LlmOutputInvalidError, LlmUnavailableError, PiiLeakError } from "./errors.js";
import type { PersonalInfoService } from "./personal-info.service.js";
import type { SettingsService } from "./settings.service.js";
import type { ModelArea } from "./settings-keys.js";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface StreamRequest {
  area: ModelArea;
  system: string;
  body: string;
  messages: ChatMessage[];
  maxOutputTokens: number;
}

export interface GenerateRequest {
  area: ModelArea;
  system: string;
  body: string;
  input: string;
  maxOutputTokens: number;
}

export interface GenerateObjectRequest<T> extends GenerateRequest {
  schema: z.ZodType<T>;
  /** Name of the output, sent with the JSON Schema. */
  schemaName: string;
}

export interface LlmLogger {
  info(message: string, data?: unknown): void;
  warn(message: string, data?: unknown): void;
  error(message: string, data?: unknown): void;
}

/** Provider responses are capped so a large HTML error page does not flood the log. */
const MAX_RESPONSE_BODY = 1000;

/** Logged as the effort when none was sent. */
const NOT_SENT = "not-sent";

/**
 * The fields worth logging from a failed model call. Only error metadata: never the prompt,
 * the Career Body or the request, so nothing from the call itself reaches the log.
 */
export function describeLlmError(error: unknown): Record<string, unknown> {
  const last = RetryError.isInstance(error) ? error.lastError : error;
  const info: Record<string, unknown> = {};
  if (last instanceof Error) {
    info.name = last.name;
    info.message = last.message;
  } else {
    info.message = String(last);
  }
  if (RetryError.isInstance(error)) {
    info.reason = error.reason;
    info.attempts = error.errors.length;
  }
  if (APICallError.isInstance(last)) {
    info.statusCode = last.statusCode;
    info.url = last.url;
    info.isRetryable = last.isRetryable;
    if (last.responseBody) info.responseBody = last.responseBody.slice(0, MAX_RESPONSE_BODY);
  }
  if (NoObjectGeneratedError.isInstance(last)) {
    info.finishReason = last.finishReason;
    if (last.cause instanceof Error) info.cause = last.cause.message;
  }
  return info;
}

/** The only caller of the LLM provider. Every call passes the PII guard first. */
export class LlmService {
  constructor(
    readonly config: ResolvedConfig,
    private readonly settings: SettingsService,
    private readonly personalInfo: PersonalInfoService,
    private readonly modelFactory: ModelFactory,
    private readonly logger: LlmLogger = console,
  ) {}

  async stream(req: StreamRequest): Promise<{ stream: ReadableStream<string>; model: string }> {
    const { fields, instructions, model, sampling, reasoningEffort } = await this.prepare(req);
    const started = Date.now();
    const result = streamText({
      model: this.modelFactory(model, { reasoningEffort }),
      instructions,
      messages: req.messages.map((m) => ({ ...m, content: redactPii(m.content, fields) })),
      maxOutputTokens: req.maxOutputTokens,
      ...sampling,
      // The same error also arrives as an error part in fullStream; firstChunk logs it there.
      // A no-op here keeps the SDK from printing it a second time.
      onError: () => {},
    });
    const stream = await firstChunk(result.fullStream, {
      onDone: () => {
        void Promise.resolve(result.totalUsage).then(
          (usage) => this.logCall(model, usage, started, reasoningEffort),
          () => {},
        );
      },
      onError: (error) => this.logFailure(req.area, model, error, started, reasoningEffort),
    });
    return { stream, model };
  }

  async generate(
    req: GenerateRequest,
  ): Promise<{ text: string; model: string; truncated: boolean }> {
    const { fields, instructions, model, sampling, reasoningEffort } = await this.prepare(req);
    const started = Date.now();
    try {
      const result = await generateText({
        model: this.modelFactory(model, { reasoningEffort }),
        instructions,
        prompt: redactPii(req.input, fields),
        maxOutputTokens: req.maxOutputTokens,
        ...sampling,
      });
      this.logCall(model, result.totalUsage, started, reasoningEffort);
      return { text: result.text, model, truncated: result.finishReason === "length" };
    } catch (error) {
      this.logFailure(req.area, model, error, started, reasoningEffort);
      throw new LlmUnavailableError(undefined, { cause: error });
    }
  }

  /**
   * Structured call: the model receives the schema's JSON Schema and the reply is parsed against it.
   * A reply that does not parse throws `LlmOutputInvalidError`; anything else `LlmUnavailableError`.
   */
  async generateObject<T>(req: GenerateObjectRequest<T>): Promise<{ object: T; model: string }> {
    const { fields, instructions, model, sampling, reasoningEffort } = await this.prepare(req);
    const started = Date.now();
    try {
      const result = await generateText({
        model: this.modelFactory(model, {
          structured: true,
          reasoningEffort,
        }),
        instructions,
        prompt: redactPii(req.input, fields),
        maxOutputTokens: req.maxOutputTokens,
        ...sampling,
        output: Output.object({ schema: req.schema, name: req.schemaName }),
      });
      // `result.output` throws NoOutputGeneratedError when the model stopped without text (e.g. the
      // token budget went to reasoning). Log why it stopped, then retry it like invalid output.
      // A reply that ran out of budget is refused even when its JSON happens to be complete.
      let object: T;
      try {
        if (result.finishReason === "length") throw new NoOutputGeneratedError();
        object = result.output as T;
      } catch (error) {
        if (!NoOutputGeneratedError.isInstance(error)) throw error;
        this.logFailure(req.area, model, error, started, reasoningEffort, {
          finishReason: result.finishReason,
          rawFinishReason: result.rawFinishReason,
          outputTokens: result.totalUsage.outputTokens,
          reasoningTokens: result.totalUsage.outputTokenDetails?.reasoningTokens,
        });
        throw new LlmOutputInvalidError(undefined, { cause: error });
      }
      this.logCall(model, result.totalUsage, started, reasoningEffort);
      return { object, model };
    } catch (error) {
      if (error instanceof LlmOutputInvalidError) throw error;
      this.logFailure(req.area, model, error, started, reasoningEffort);
      if (NoObjectGeneratedError.isInstance(error)) {
        throw new LlmOutputInvalidError(undefined, { cause: error });
      }
      throw new LlmUnavailableError(undefined, { cause: error });
    }
  }

  /** Guard the system prompt and Career Body, resolve model and temperature, build the system prompt. */
  private async prepare(req: { area: ModelArea; system: string; body: string }) {
    const fields: PiiField[] = await this.personalInfo.allValues();
    const leaks = findPii(`${req.system}\n${req.body}`, fields);
    if (leaks.length > 0) {
      const key = (leaks[0] as { key: string }).key;
      this.logger.warn("pii guard blocked an llm call", { fieldKey: key });
      throw new PiiLeakError(key);
    }
    const model = await this.settings.model(req.area);
    // Omitted when no temperature is set: some models reject one. Structured calls use
    // `require_parameters: true`, so an endpoint without temperature support is skipped, and a
    // model with none fails to route; leave the temperature unset for such a model.
    const temperature = await this.settings.temperature(req.area);
    const sampling = temperature === undefined ? {} : { temperature };
    // Same caveat: undefined sends no effort; a structured call to a model without reasoning
    // support fails to route, so leave the effort unset for such a model.
    const reasoningEffort = await this.settings.reasoningEffort(req.area);
    // The CV block stays last and stable, ready for prompt caching.
    const instructions = `${req.system}\n\n<cv>\n${req.body}\n</cv>`;
    return { fields, instructions, model, sampling, reasoningEffort };
  }

  private logFailure(
    area: ModelArea,
    model: string,
    error: unknown,
    started: number,
    reasoningEffort: ReasoningEffort | undefined,
    extra: Record<string, unknown> = {},
  ): void {
    this.logger.error("llm call failed", {
      area,
      model,
      reasoningEffort: reasoningEffort ?? NOT_SENT,
      latencyMs: Date.now() - started,
      ...describeLlmError(error),
      ...extra,
    });
  }

  private logCall(
    model: string,
    usage: { inputTokens?: number; outputTokens?: number; totalTokens?: number },
    started: number,
    reasoningEffort: ReasoningEffort | undefined,
  ): void {
    this.logger.info("llm call", {
      model,
      reasoningEffort: reasoningEffort ?? NOT_SENT,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      totalTokens: usage.totalTokens,
      latencyMs: Date.now() - started,
    });
  }
}
