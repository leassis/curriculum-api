import { Hono } from "hono";
import type { Env } from "../../env.js";
import { ValidationError } from "../../services/errors.js";
import { type IssuedTokenView, McpPage, McpPanel } from "./view.js";

/** Mounted at `/admin`. */
export const mcpRouter = new Hono<Env>();

type Ctx = {
  var: Env["Variables"];
  req: { url: string; header(name: string): string | undefined };
};

interface RenderOptions {
  issued?: IssuedTokenView;
  error?: string;
  labelInput?: string;
}

/** The page for a full request, the panel alone for an htmx one. */
async function render(c: Ctx, opts: RenderOptions = {}) {
  const { config, services } = c.var;
  const all = await services.mcpToken.list();
  const active = all.filter((t) => t.revokedAt === null);
  const revoked = all
    .filter((t) => t.revokedAt !== null)
    .sort((a, b) => {
      const revokedDiff = (b.revokedAt?.getTime() ?? 0) - (a.revokedAt?.getTime() ?? 0);
      return revokedDiff !== 0 ? revokedDiff : b.createdAt.getTime() - a.createdAt.getTime();
    });

  // The snippets show while at least one active token exists; only Create knows the real token.
  let snippets: Parameters<typeof McpPanel>[0]["snippets"];
  if (active.length > 0) {
    const url = `${new URL(c.req.url).origin}${config.basePath}/mcp`;
    const header = `Bearer ${opts.issued?.token ?? "<your token>"}`;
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
    active,
    revoked,
    issued: opts.issued,
    snippets,
    error: opts.error,
    labelInput: opts.labelInput,
    timezone: await services.settings.timezone(),
  };
  return c.req.header("HX-Request") === "true"
    ? McpPanel(props)
    : McpPage({ ...props, faviconUrl: config.faviconUrl });
}

mcpRouter.get("/mcp", async (c) => c.html(await render(c)));

mcpRouter.post("/mcp/tokens", async (c) => {
  const body = await c.req.parseBody();
  const rawLabel = typeof body.label === "string" ? body.label : "";
  try {
    const { token, record } = await c.var.services.mcpToken.create(rawLabel);
    c.header("Cache-Control", "no-store");
    return c.html(await render(c, { issued: { token, label: record.label } }));
  } catch (err) {
    if (err instanceof ValidationError) {
      return c.html(await render(c, { error: err.message, labelInput: rawLabel }), 400);
    }
    throw err;
  }
});

mcpRouter.post("/mcp/tokens/:id/revoke", async (c) => {
  await c.var.services.mcpToken.revoke(c.req.param("id"));
  return c.html(await render(c));
});
