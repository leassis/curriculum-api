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
    // Workstation (1 request + Revoke cell), then Laptop (2 requests + Revoke cell)
    expect(cells.slice(0, 5)).toEqual([
      "Workstation",
      `${second.slice(0, 9)}…`,
      expect.stringMatching(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/),
      expect.stringMatching(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/),
      "1",
    ]);
    expect(cells.slice(6, 11)).toEqual([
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
    expect(
      (
        await app.request("/admin/mcp/tokens/00000000-0000-4000-8000-000000000000/revoke", {
          method: "POST",
        })
      ).status,
    ).not.toBe(200);
  });

  it("revokes one token with hx-confirm, keeps others active, and moves it to Revoked section (S2, criteria 13, 15, 16)", async () => {
    const { app, cookie, get, createPost, block, mcp, services } = await setup();
    const tokenA = block(await (await createPost("Claude Laptop")).text(), "mcp-token");
    const tokenB = block(await (await createPost("Gemini Desktop")).text(), "mcp-token");
    await mcp(tokenA);
    await mcp(tokenA);

    const all = await services.mcpToken.list();
    const idA = all.find((t) => t.label === "Claude Laptop")?.id as string;
    const idB = all.find((t) => t.label === "Gemini Desktop")?.id as string;

    const beforeHtml = await (await get()).text();
    const formA = tags(beforeHtml, "form").find(
      (f) => f.attrs["hx-post"] === `/admin/mcp/tokens/${idA}/revoke`,
    );
    expect(formA).toBeTruthy();
    expect(formA?.attrs["hx-confirm"]).toContain("Claude Laptop");

    const revokeRes = await app.request(`/admin/mcp/tokens/${idA}/revoke`, {
      method: "POST",
      headers: { cookie, "hx-request": "true" },
    });
    expect(revokeRes.status).toBe(200);
    const afterHtml = await revokeRes.text();
    expect(afterHtml).toContain('id="revoked-tokens-title"');
    expect(afterHtml.indexOf("revoked-tokens-title")).toBeGreaterThan(
      afterHtml.indexOf("active-tokens-title"),
    );
    // Revoked token A stops working; active token B still works.
    const denied = await mcp(tokenA);
    expect(denied.status).toBe(401);
    expect(denied.headers.get("www-authenticate")).toBe("Bearer");
    expect((await mcp(tokenB)).status).toBe(200);

    // Revoking B leaves empty active state, hides snippets, keeps Revoked section visible.
    const revokeB = await app.request(`/admin/mcp/tokens/${idB}/revoke`, {
      method: "POST",
      headers: { cookie },
    });
    expect(revokeB.status).toBe(200);
    const finalHtml = await revokeB.text();
    expect(finalHtml).toContain("<title>MCP access</title>");
    expect(finalHtml).toContain("No active tokens yet");
    expect(finalHtml).not.toContain('id="claude-command"');
    expect(finalHtml).not.toContain('id="gemini-config"');
    expect(finalHtml).toContain('id="revoked-tokens-title"');
    expect(finalHtml.indexOf("Gemini Desktop")).toBeLessThan(finalHtml.indexOf("Claude Laptop"));
  });

  it("returns 404 for unknown UUID or non-UUID on revoke (S2, criterion 14)", async () => {
    const { app, cookie } = await setup();
    for (const badId of ["not-a-uuid", "00000000-0000-4000-8000-000000000000"]) {
      const res = await app.request(`/admin/mcp/tokens/${badId}/revoke`, {
        method: "POST",
        headers: { cookie, "hx-request": "true" },
      });
      expect(res.status).toBe(404);
    }
  });
});
