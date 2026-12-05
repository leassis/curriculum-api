import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { DomainError } from "../services/errors.js";

/** The log line of a tool call: name, outcome and duration only, never arguments or results. */
export interface McpLogger {
  info(message: string, data?: unknown): void;
  error(message: string, data?: unknown): void;
}

function ok(result: Record<string, unknown>): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
}

function failure(message: string): CallToolResult {
  return { isError: true, content: [{ type: "text", text: message }] };
}

/**
 * Runs one tool. A `DomainError` becomes a tool error with its message; anything else is logged
 * (without the arguments) and becomes "Something went wrong".
 */
export async function runTool(
  logger: McpLogger,
  tool: string,
  fn: () => Promise<Record<string, unknown>>,
): Promise<CallToolResult> {
  const started = Date.now();
  const done = (outcome: string) =>
    logger.info("mcp tool", { tool, outcome, durationMs: Date.now() - started });
  try {
    const result = ok(await fn());
    done("ok");
    return result;
  } catch (error) {
    if (error instanceof DomainError && error.status < 500) {
      done("error");
      return failure(error.message);
    }
    logger.error("mcp tool failed", {
      tool,
      durationMs: Date.now() - started,
      error: error instanceof Error ? error.name : "unknown",
    });
    return failure("Something went wrong");
  }
}
