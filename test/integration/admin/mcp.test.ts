import { beforeEach, describe, expect, it } from "vitest";
import { signSession } from "../../../src/security/session";
import { resolvedConfig } from "../../support/config";
import { resetDb, testDb } from "../../support/db";
import { decode, tags } from "../../support/html";
import { createTestApp } from "../../support/test-app";

const db = testDb();

async function setup(options: { basePath?: string } = {}) {
  const config = resolvedConfig(options);
  const { app, services } = createTestApp({ config: options });
  const cookie = `curr_admin=${await signSession({ scope: "admin" }, config.sessionSecret, 60)}`;
  const base = options.basePath ?? "";
  const get = (path = "/admin/mcp") => app.request(`${base}${path}`, { headers: { cookie } });
  const createPost = (label: string, htmx = true) =>
    app.request(`${base}/admin/mcp/tokens`, {
      method: "POST",
      headers: {
        cookie,
        "content-type": "application/x-www-form-urlencoded",
        ...(htmx ? { "hx-request": "true" } : {}),
      },
      body: new URLSearchParams({ label }).toString(),
    });
  const mcp = (token: string) =>
    app.request(`${base}/mcp`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
  const block = (html: string, id: string) => {
    const found = tags(html, "pre").find((p) => p.attrs.id === id);
    if (!found) throw new Error(`no block ${id}`);
    return found.text;
  };
  return { app, services, cookie, get, createPost, mcp, block };
}

describe("admin mcp page (S1)", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  it("shows empty state and create form with no snippets when no active tokens exist (criterion 6)", async () => {
    const { get } = await setup();
    const empty = await (await get()).text();
    expect(empty).toContain("No active tokens yet");
    expect(empty).toContain('name="label"');
    expect(empty).toContain("Create token");
    expect(empty).not.toContain('id="claude-command"');
    expect(empty).not.toContain('id="gemini-config"');
    expect(empty).not.toContain('id="revoked-tokens-title"');
  });

  it("create shows the token once with label and snippets, then hides raw token on later visits (criterion 7)", async () => {
    const { get, createPost, block, mcp } = await setup();
    const res = await createPost("Claude Code");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const html = await res.text();
    const token = block(html, "mcp-token");
    expect(token).toMatch(/^cmcp_[\w-]{43}$/);
    expect(html).toContain("Your token for Claude Code");
    expect((await mcp(token)).status).toBe(200);

    expect(block(html, "claude-command")).toBe(
      `claude mcp add --transport http curriculum http://localhost/mcp --header "Authorization: Bearer ${token}"`,
    );
    expect(JSON.parse(block(html, "gemini-config"))).toEqual({
      mcpServers: {
        curriculum: {
          httpUrl: "http://localhost/mcp",
          headers: { Authorization: `Bearer ${token}` },
        },
      },
    });

    const later = await (await get()).text();
    expect(decode(later)).not.toContain(token);
    expect(later).not.toContain('id="mcp-token"');
    expect(block(later, "claude-command")).toBe(
      'claude mcp add --transport http curriculum http://localhost/mcp --header "Authorization: Bearer <your token>"',
    );
  });

  it("builds form action and snippets under basePath (criterion 7)", async () => {
    const { get, createPost, block } = await setup({ basePath: "/cv" });
    const page = await (await get("/admin/mcp")).text();
    expect(page).toContain('hx-post="/cv/admin/mcp/tokens"');
    const html = await (await createPost("Workstation")).text();
    expect(block(html, "claude-command")).toContain(" http://localhost/cv/mcp ");
  });

  it("rejects blank or >80 char label with 400 and preserves input (criterion 8)", async () => {
    const { createPost, services } = await setup();
    const blank = await createPost("   ");
    expect(blank.status).toBe(400);
    const blankHtml = await blank.text();
    expect(blankHtml).toContain('role="alert"');
    expect(blankHtml).toContain("Label is required");
    expect(blankHtml).toContain('value="   "');

    const tooLongLabel = "x".repeat(81);
    const tooLong = await createPost(tooLongLabel, false);
    expect(tooLong.status).toBe(400);
    const tooLongHtml = await tooLong.text();
    expect(tooLongHtml).toContain("<title>MCP access</title>");
    expect(tooLongHtml).toContain("Label must be at most 80 characters");
    expect(tooLongHtml).toContain(`value="${tooLongLabel}"`);
    expect(await services.mcpToken.list()).toEqual([]);
  });

  it("lists multiple active tokens newest first with prefix, timestamps, and useCount (criteria 2, 9)", async () => {
    const { get, createPost, block, mcp } = await setup();
    const first = block(await (await createPost("Laptop")).text(), "mcp-token");
    const second = block(await (await createPost("Workstation")).text(), "mcp-token");

    await mcp(first);
    await mcp(first);
    await mcp(second);

    const html = await (await get()).text();
    expect(html).not.toContain(first);
    expect(html).not.toContain(second);
    expect(html.indexOf("Workstation")).toBeLessThan(html.indexOf("Laptop"));
    expect(html).toContain(`${first.slice(0, 9)}…`);
    expect(html).toContain(`${second.slice(0, 9)}…`);

    const cells = tags(html, "td").map((d) => d.text);
    // Workstation (1 request), then Laptop (2 requests)
    expect(cells.slice(0, 5)).toEqual([
      "Workstation",
      `${second.slice(0, 9)}…`,
      expect.stringMatching(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/),
      expect.stringMatching(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/),
      "1",
    ]);
    expect(cells.slice(5, 10)).toEqual([
      "Laptop",
      `${first.slice(0, 9)}…`,
      expect.stringMatching(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/),
      expect.stringMatching(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/),
      "2",
    ]);
  });

  it("answers a plain form post with the whole page (criterion 7)", async () => {
    const { createPost } = await setup();
    const res = await createPost("Plain post", false);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("<title>MCP access</title>");
    expect(html).toContain('id="mcp-token"');
  });

  it("links from the admin nav and requires the admin session (criterion 10)", async () => {
    const { get, app } = await setup();
    expect(await (await get("/admin/settings")).text()).toContain('href="/admin/mcp"');
    expect((await app.request("/admin/mcp")).status).not.toBe(200);
    expect(
      (
        await app.request("/admin/mcp/tokens", {
          method: "POST",
          body: new URLSearchParams({ label: "Anon" }).toString(),
          headers: { "content-type": "application/x-www-form-urlencoded" },
        })
      ).status,
    ).not.toBe(200);
  });
});
