import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Services } from "../container.js";
import { redactPii } from "../llm/pii-guard.js";
import { DomainError, NotFoundError } from "../services/errors.js";
import { redactFullName } from "../services/tailor/redact.js";

/** The log line of a tool call: name, outcome and duration only, never arguments or results. */
export interface McpLogger {
  info(message: string, data?: unknown): void;
  error(message: string, data?: unknown): void;
}

/** What a tool run needs: the logger and the services that know the personal data. */
export interface ToolContext {
  logger: McpLogger;
  services: Pick<Services, "personalInfo" | "profile">;
}

/** The results `runTool` returned, so a result that is not in here came from the SDK itself. */
const fromTool = new WeakSet<object>();

/** True when `runTool` produced `result`, so the tool ran and logged itself. */
export function ranTool(result: object): boolean {
  return fromTool.has(result);
}

function ok(result: Record<string, unknown>): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
}

/**
 * A text filter for everything a tool returns: Personal Info Field values become `[redacted]` and
 * the Owner's full name becomes "the Candidate", whatever the stored text holds (the admin's
 * writes do not guard every field, and a field can be added after the text was saved).
 */
async function redactor({ services }: ToolContext): Promise<(text: string) => string> {
  const fields = await services.personalInfo.allValues();
  const fullName = await services.profile
    .get()
    .then((p) => p.fullName)
    .catch((error: unknown) => {
      if (error instanceof NotFoundError) return "";
      throw error;
    });
  return (text) => redactFullName(redactPii(text, fields), fullName);
}

function redactDeep(value: unknown, redact: (text: string) => string): unknown {
  if (typeof value === "string") return redact(value);
  if (Array.isArray(value)) return value.map((v) => redactDeep(v, redact));
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [redact(k), redactDeep(v, redact)]),
    );
  }
  return value;
}

function mark(result: CallToolResult): CallToolResult {
  fromTool.add(result);
  return result;
}

function failure(message: string): CallToolResult {
  return mark({ isError: true, content: [{ type: "text", text: message }] });
}

/**
 * Runs one tool. A `DomainError` becomes a tool error with its message; anything else is logged
 * (without the arguments) and becomes "Something went wrong".
 */
export async function runTool(
  ctx: ToolContext,
  tool: string,
  fn: () => Promise<Record<string, unknown>>,
): Promise<CallToolResult> {
  const { logger } = ctx;
  const started = Date.now();
  const done = (outcome: string) =>
    logger.info("mcp tool", { tool, outcome, durationMs: Date.now() - started });
  try {
    const redact = await redactor(ctx);
    const result = mark(ok(redactDeep(await fn(), redact) as Record<string, unknown>));
    done("ok");
    return result;
  } catch (error) {
    if (error instanceof DomainError && error.status < 500) {
      done("error");
      return failure(
        await redactor(ctx).then(
          (redact) => redact(error.message),
          () => "Something went wrong",
        ),
      );
    }
    logger.error("mcp tool failed", {
      tool,
      durationMs: Date.now() - started,
      error: error instanceof Error ? error.name : "unknown",
    });
    return failure("Something went wrong");
  }
}
