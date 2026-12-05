import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetDb, testDb } from "../../support/db";
import { mcpApp } from "../../support/mcp";

const adminLoads = vi.hoisted(() => ({ count: 0 }));

// The admin bundle is loaded by a dynamic `import()` in `app.ts`; the factory runs on that load.
vi.mock("../../../src/admin/index", () => {
  adminLoads.count += 1;
  return { adminRouter: () => new Hono().all("*", (c) => c.text("admin")) };
});

const db = testDb();

describe("mcp without the admin bundle", () => {
  beforeEach(async () => {
    await resetDb(db);
    adminLoads.count = 0;
  });

  it("serves /mcp and never loads the admin bundle", async () => {
    const { rpc, app } = await mcpApp();
    const { status, json } = await rpc("tools/list");
    expect(status).toBe(200);
    expect(json.result.tools).toHaveLength(6);
    expect(adminLoads.count).toBe(0);

    // The seam is live: a request to the admin does load it.
    const admin = await app.request("/admin");
    expect(await admin.text()).toBe("admin");
    expect(adminLoads.count).toBe(1);
  });
});
