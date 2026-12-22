import { signSession } from "../../src/security/session";
import { resolvedConfig } from "./config";
import { createTestApp } from "./test-app";

export interface ToolResult {
  isError?: boolean;
  content: { type: string; text: string }[];
  structuredContent?: Record<string, unknown>;
}

/** The test app, a fresh MCP token and JSON-RPC helpers that send it as the bearer. */
export async function mcpApp(opts: Parameters<typeof createTestApp>[0] = {}) {
  const built = createTestApp(opts);
  const { app, services } = built;
  const created = await services.mcpToken.create("Test agent");
  const token = created.token;
  const tokenId = created.record.id;
  let nextId = 1;

  const post = (
    body: unknown,
    headers: Record<string, string> = { authorization: `Bearer ${token}` },
  ) =>
    app.request("/mcp", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...headers,
      },
    });

  const rpc = async (
    method: string,
    params?: unknown,
    headers?: Record<string, string>,
  ): Promise<{ status: number; json: any }> => {
    const res = await post({ jsonrpc: "2.0", id: nextId++, method, params }, headers);
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : undefined };
  };

  /** Calls a tool; the JSON-RPC result is the tool result. */
  const call = async (
    name: string,
    args: Record<string, unknown> = {},
    headers?: Record<string, string>,
  ): Promise<ToolResult> => {
    const { json } = await rpc("tools/call", { name, arguments: args }, headers);
    return json.result as ToolResult;
  };

  const adminCookie = async () =>
    `curr_admin=${await signSession({ scope: "admin" }, resolvedConfig(opts.config).sessionSecret, 60)}`;

  return { ...built, token, tokenId, post, rpc, call, adminCookie };
}

/** The JSON a tool returned as text. */
export function resultJson(result: ToolResult): any {
  return JSON.parse(result.content[0]?.text ?? "null");
}
