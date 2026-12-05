import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Services } from "../container.js";
import { type McpLogger, ranTool } from "./result.js";
import { registerLibraryTools } from "./tools/library.js";
import { registerResumeTools } from "./tools/resumes.js";

/** What the tools need from the request. */
export interface McpRequest {
  services: Services;
  logger: McpLogger;
  /** The app's base path, for the editor URL. */
  basePath: string;
  /** The request origin, for the editor URL. */
  origin: string;
  /** The `User-Agent` header, which names the client. */
  userAgent?: string;
}

export interface McpContext extends McpRequest {
  /** The MCP client's name for the `model` of a resume; `unknown` when it sent none. */
  clientName: string;
}

/**
 * The client's name, from the `User-Agent` product (`claude-code/2.0` gives `claude-code`). The
 * server is stateless, so the `clientInfo` of `initialize` never reaches a later `tools/call`.
 * Only letters, digits, dots, dashes and underscores are kept, at most 40.
 */
function clientNameOf(userAgent: string | undefined): string {
  const product = userAgent
    ?.split(/[\s/]/)[0]
    ?.replace(/[^\w.-]+/g, "")
    .slice(0, 40);
  return product || "unknown";
}

type Handler = (
  request: { method: string; params?: { name?: unknown } },
  extra: unknown,
) => Promise<unknown>;

/**
 * The SDK answers a call it rejects itself (bad arguments, unknown tool) before any tool callback
 * runs, so `runTool` never logs it. This wraps the `tools/call` handler the SDK registers and logs
 * such a call as `rejected`: tool name and duration, never the arguments.
 */
function logRejectedCalls(server: McpServer, logger: McpLogger): void {
  const lowLevel = server.server;
  const set = lowLevel.setRequestHandler.bind(lowLevel) as (
    schema: unknown,
    handler: Handler,
  ) => void;
  (lowLevel as { setRequestHandler: unknown }).setRequestHandler = (
    schema: unknown,
    handler: Handler,
  ) =>
    set(schema, async (request, extra) => {
      if (request.method !== "tools/call") return handler(request, extra);
      const started = Date.now();
      const result = await handler(request, extra);
      if (typeof result === "object" && result !== null && !ranTool(result)) {
        const tool = String(request.params?.name ?? "").slice(0, 100);
        logger.info("mcp tool", { tool, outcome: "rejected", durationMs: Date.now() - started });
      }
      return result;
    });
}

/** One server per request: the transport is stateless, so no state outlives the call. */
export function buildMcpServer(request: McpRequest): McpServer {
  const server = new McpServer({ name: "curriculum-api", version: "1.0.0" });
  const ctx: McpContext = { ...request, clientName: clientNameOf(request.userAgent) };
  logRejectedCalls(server, ctx.logger);
  registerLibraryTools(server, ctx);
  registerResumeTools(server, ctx);
  return server;
}
