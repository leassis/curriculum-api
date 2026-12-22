import { Hono } from "hono";
import type { Env } from "../../env.js";
import { McpPage, McpPanel } from "./view.js";

/** Mounted at `/admin`. */
export const mcpRouter = new Hono<Env>();

type Ctx = {
  var: Env["Variables"];
  req: { url: string; header(name: string): string | undefined };
};

/** The page for a full request, the panel alone for an htmx one. */
async function render(c: Ctx, issued?: { token: string }) {
  const { config, services } = c.var;
  const status = await services.mcpToken.status();
  // The snippets show on every visit while a token exists; only Generate knows the real token.
  let snippets: Parameters<typeof McpPanel>[0]["snippets"];
  if (status) {
    const url = `${new URL(c.req.url).origin}${config.basePath}/mcp`;
    const header = `Bearer ${issued?.token ?? "<your token>"}`;
    snippets = {
      command: `claude mcp add --transport http curriculum ${url} --header "Authorization: ${header}"`,
      gemini: JSON.stringify(
        { mcpServers: { curriculum: { httpUrl: url, headers: { Authorization: header } } } },
        null,
        2,
      ),
    };
  }
  const props = {
    basePath: config.basePath,
    status,
    issued,
    snippets,
    timezone: await services.settings.timezone(),
  };
  return c.req.header("HX-Request") === "true"
    ? McpPanel(props)
    : McpPage({ ...props, faviconUrl: config.faviconUrl });
}

mcpRouter.get("/mcp", async (c) => c.html(await render(c)));

// Generating replaces any existing token, so the old one stops working at once.
mcpRouter.post("/mcp/token", async (c) => {
  const token = await c.var.services.mcpToken.generate();
  c.header("Cache-Control", "no-store");
  return c.html(await render(c, { token }));
});

mcpRouter.post("/mcp/token/revoke", async (c) => {
  await c.var.services.mcpToken.revoke();
  return c.html(await render(c));
});
