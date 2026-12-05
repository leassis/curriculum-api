import { beforeEach, describe, expect, it } from "vitest";
import { signSession } from "../../../src/security/session";
import { resolvedConfig } from "../../support/config";
import { resetDb, testDb } from "../../support/db";
import { decode, gesture, tags } from "../../support/html";
import { createTestApp } from "../../support/test-app";

const db = testDb();

async function setup(options: { basePath?: string } = {}) {
  const config = resolvedConfig(options);
  const { app, services } = createTestApp({ config: options });
  const cookie = `curr_admin=${await signSession({ scope: "admin" }, config.sessionSecret, 60)}`;
  const base = options.basePath ?? "";
  const get = (path = "/admin/mcp") => app.request(`${base}${path}`, { headers: { cookie } });
  /** What the browser sends when the control is clicked (htmx adds `HX-Request`). */
  const click = (control: { attrs: Record<string, string> }) => {
    const { method, path } = gesture(control as never);
    return app.request(path, { method, headers: { cookie, "hx-request": "true" } });
  };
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
  const forms = (html: string) => tags(html, "form").filter((f) => f.attrs["hx-post"]);
  const control = (html: string, path: string) => {
    const found = forms(html).find((f) => f.attrs["hx-post"]?.endsWith(path));
    if (!found) throw new Error(`no control for ${path}`);
    return found;
  };
  const block = (html: string, id: string) => {
    const found = tags(html, "pre").find((p) => p.attrs.id === id);
    if (!found) throw new Error(`no block ${id}`);
    return found.text;
  };
  return { app, services, cookie, get, click, mcp, control, forms, block };
}

describe("admin mcp page", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  it("generate shows the token once with Claude Code and Gemini snippets", async () => {
    const { get, click, control, block, services, mcp } = await setup();
    const empty = await (await get()).text();
    expect(empty).toContain("No token yet");
    const generate = control(empty, "/admin/mcp/token");
    expect(generate.attrs["hx-confirm"]).toBeUndefined();
    expect(tags(generate.html, "button")[0]?.text).toBe("Generate token");

    const res = await click(generate);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const html = await res.text();
    const token = block(html, "mcp-token");
    expect(token).toMatch(/^cmcp_[\w-]{43}$/);
    expect(await services.mcpToken.verify(`Bearer ${token}`)).toBe(true);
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

    // Shown once: a later visit never holds it.
    const later = await (await get()).text();
    expect(decode(later)).not.toContain(token);
    expect(later).not.toContain('id="mcp-token"');
  });

  it("shows the setup snippets with a token placeholder on every visit", async () => {
    const { get, click, control, block, forms } = await setup();
    const empty = await (await get()).text();
    expect(empty).not.toContain('id="claude-command"');
    expect(empty).not.toContain('id="gemini-config"');

    const token = block(
      await (await click(control(empty, "/admin/mcp/token"))).text(),
      "mcp-token",
    );
    const placeholderCommand =
      'claude mcp add --transport http curriculum http://localhost/mcp --header "Authorization: Bearer <your token>"';
    for (const visit of [await get(), await get()]) {
      const html = await visit.text();
      expect(decode(html)).not.toContain(token);
      expect(html).not.toContain('id="mcp-token"');
      expect(block(html, "claude-command")).toBe(placeholderCommand);
      expect(JSON.parse(block(html, "gemini-config"))).toEqual({
        mcpServers: {
          curriculum: {
            httpUrl: "http://localhost/mcp",
            headers: { Authorization: "Bearer <your token>" },
          },
        },
      });
    }

    // Revoking brings the no-token state back, without snippets.
    const page = await (await get()).text();
    const revoked = await (await click(control(page, "/admin/mcp/token/revoke"))).text();
    expect(forms(revoked).map((f) => f.attrs["hx-post"])).toEqual(["/admin/mcp/token"]);
    expect(revoked).not.toContain('id="claude-command"');
    expect(await (await get()).text()).not.toContain('id="gemini-config"');
  });

  it("builds the snippets under the base path", async () => {
    const { get, click, control, block } = await setup({ basePath: "/cv" });
    const page = await (await get("/admin/mcp")).text();
    expect(control(page, "/cv/admin/mcp/token").attrs["hx-post"]).toBe("/cv/admin/mcp/token");
    const html = await (await click(control(page, "/admin/mcp/token"))).text();
    expect(block(html, "claude-command")).toContain(" http://localhost/cv/mcp ");
  });

  it("regenerate asks to confirm and the old token gets 401", async () => {
    const { get, click, control, block, mcp } = await setup();
    const first = block(
      await (await click(control(await (await get()).text(), "/admin/mcp/token"))).text(),
      "mcp-token",
    );
    expect((await mcp(first)).status).toBe(200);

    const page = await (await get()).text();
    const regenerate = control(page, "/admin/mcp/token");
    expect(regenerate.attrs["hx-confirm"]).toMatch(/old token stops working/i);
    expect(tags(regenerate.html, "button")[0]?.text).toBe("Regenerate token");

    const second = block(await (await click(regenerate)).text(), "mcp-token");
    expect(second).not.toBe(first);
    const old = await mcp(first);
    expect(old.status).toBe(401);
    expect(old.headers.get("www-authenticate")).toBe("Bearer");
    expect((await mcp(second)).status).toBe(200);
  });

  it("revoke shows the no-token state", async () => {
    const { get, click, control, block, forms, mcp, services } = await setup();
    const token = block(
      await (await click(control(await (await get()).text(), "/admin/mcp/token"))).text(),
      "mcp-token",
    );

    const page = await (await get()).text();
    const revoke = control(page, "/admin/mcp/token/revoke");
    expect(revoke.attrs["hx-confirm"]).toBeTruthy();

    const html = await (await click(revoke)).text();
    expect(html).toContain("No token yet");
    expect(forms(html).map((f) => f.attrs["hx-post"])).toEqual(["/admin/mcp/token"]);
    expect(await services.mcpToken.status()).toBeNull();
    expect((await mcp(token)).status).toBe(401);
    expect(await (await get()).text()).toContain("No token yet");
  });

  it("shows created and last used and never the token", async () => {
    const { get, click, control, block, mcp } = await setup();
    const token = block(
      await (await click(control(await (await get()).text(), "/admin/mcp/token"))).text(),
      "mcp-token",
    );

    const unused = await (await get()).text();
    expect(tags(unused, "dd").map((d) => d.text)).toEqual([
      expect.stringMatching(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/),
      "Never",
    ]);
    expect(unused).not.toContain(token);

    await mcp(token);
    const used = tags(await (await get()).text(), "dd").map((d) => d.text);
    expect(used[1]).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  });

  it("answers a plain form post with the whole page", async () => {
    const { app, cookie } = await setup();
    const res = await app.request("/admin/mcp/token", { method: "POST", headers: { cookie } });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("<title>MCP access</title>");
    expect(html).toContain('id="mcp-token"');
  });

  it("links from the admin nav and needs the admin session", async () => {
    const { get, app } = await setup();
    expect(await (await get("/admin/settings")).text()).toContain('href="/admin/mcp"');
    const anon = await app.request("/admin/mcp");
    expect(anon.status).not.toBe(200);
    const anonPost = await app.request("/admin/mcp/token", { method: "POST" });
    expect(anonPost.status).not.toBe(200);
  });
});
