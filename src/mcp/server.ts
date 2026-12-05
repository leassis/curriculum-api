import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Services } from "../container.js";
import type { McpLogger } from "./result.js";
import { registerLibraryTools } from "./tools/library.js";

/** What the tools need from the request. */
export interface McpContext {
  services: Services;
  logger: McpLogger;
}

/** One server per request: the transport is stateless, so no state outlives the call. */
export function buildMcpServer(ctx: McpContext): McpServer {
  const server = new McpServer({ name: "curriculum-api", version: "1.0.0" });
  registerLibraryTools(server, ctx);
  return server;
}
