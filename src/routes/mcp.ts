import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { Handler } from "hono";
import type { Env } from "../env.js";
import { buildMcpServer } from "../mcp/server.js";

/** `POST /mcp`: bearer auth, then one stateless MCP server and transport per request. */
export const mcpHandler: Handler<Env> = async (c) => {
  if (c.req.method !== "POST") {
    return c.json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
  }
  const { services } = c.var;
  if (!(await services.mcpToken.verify(c.req.header("Authorization")))) {
    return c.json({ error: "unauthorized" }, 401, { "WWW-Authenticate": "Bearer" });
  }
  const server = buildMcpServer({
    services,
    logger: console,
    basePath: c.var.config.basePath,
    origin: new URL(c.req.url).origin,
    userAgent: c.req.header("User-Agent"),
  });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(c.req.raw);
};
