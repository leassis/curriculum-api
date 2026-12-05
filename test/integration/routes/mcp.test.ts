import { beforeEach, describe, expect, it } from "vitest";
import { resetDb, testDb } from "../../support/db";
import { mcpApp, resultJson } from "../../support/mcp";

const db = testDb();
const FULL_NAME = "Ada Lovelace";
const EMAIL = "ada.private@example.com";
const PHONE = "+44 20 7946 0958";

const EXPERIENCE = {
  title: "Staff Engineer",
  organisation: "Globex",
  startYear: "2020",
  current: "on",
  details: "Led the platform team.\n- Cut p99 latency by 40%",
  stack: "TypeScript, Postgres",
};

/** An app with a Profile, two Career Items, two Personal Info Fields and a fresh MCP token. */
async function setup() {
  const ctx = await mcpApp();
  const { services } = ctx;
  await services.profile.update({
    fullName: FULL_NAME,
    headline: "Backend engineer",
    summary: "Ten years building payment systems.",
    additionalInformation: "Open to relocation.",
    publicSystemPrompt: "p",
    recruiterSystemPrompt: "r",
    tailorSystemPrompt: "Tailor it.",
  });
  await services.career.add("experience", EXPERIENCE);
  await services.career.add("education", {
    title: "BSc Computer Science",
    organisation: "State University",
    startYear: "2012",
    endYear: "2016",
  });
  await services.personalInfo.create({
    key: "EMAIL",
    label: "Email",
    value: EMAIL,
    visibility: "print",
    sortOrder: 1,
  });
  await services.personalInfo.create({
    key: "PHONE",
    label: "Phone",
    value: PHONE,
    visibility: "print",
    sortOrder: 2,
  });
  return ctx;
}

describe("mcp route", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  describe("auth", () => {
    it("handles a valid token and records last use", async () => {
      const { rpc, services } = await setup();
      expect((await services.mcpToken.status())?.lastUsedAt).toBeNull();
      const { status, json } = await rpc("tools/list");
      expect(status).toBe(200);
      expect(json.result.tools.length).toBeGreaterThan(0);
      expect((await services.mcpToken.status())?.lastUsedAt).toBeInstanceOf(Date);
    });

    it("answers 401 with WWW-Authenticate for missing, non-Bearer and wrong tokens", async () => {
      const { post, call, services, token } = await setup();
      const before = await services.career.markdown();
      const body = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "save_career_library", arguments: { markdown: "## Experience\n" } },
      };
      const attempts: Record<string, string>[] = [
        {},
        { authorization: token },
        { authorization: `Basic ${token}` },
        { authorization: "Bearer cmcp_wrong" },
      ];
      for (const headers of attempts) {
        const res = await post(body, headers);
        expect(res.status).toBe(401);
        expect(res.headers.get("www-authenticate")).toBe("Bearer");
      }
      expect(await services.career.markdown()).toBe(before);
      expect((await call("get_career_library")).isError).toBeUndefined();
    });

    it("answers 401 while no token exists", async () => {
      const { post, services, token } = await setup();
      await services.mcpToken.revoke();
      const res = await post(
        { jsonrpc: "2.0", id: 1, method: "tools/list" },
        { authorization: `Bearer ${token}` },
      );
      expect(res.status).toBe(401);
      expect(res.headers.get("www-authenticate")).toBe("Bearer");
    });
  });

  describe("edge", () => {
    it("answers 405 to GET", async () => {
      const { app, token } = await setup();
      for (const method of ["GET", "DELETE"]) {
        const res = await app.request("/mcp", {
          method,
          headers: { authorization: `Bearer ${token}`, accept: "text/event-stream" },
        });
        expect(res.status).toBe(405);
        expect(res.headers.get("allow")).toBe("POST");
      }
    });

    it("answers a JSON-RPC error to an invalid body", async () => {
      const { post, services } = await setup();
      const before = await services.career.markdown();
      const notJson = await post("{ not json");
      expect((await notJson.json()).error.code).toBe(-32700);
      const notRpc = await post({ hello: "world" });
      expect([-32600, -32700]).toContain((await notRpc.json()).error.code);
      const noTool = await post({ jsonrpc: "2.0", id: 1, method: "tools/call", params: {} });
      const noToolBody = await noTool.json();
      expect(noToolBody.error ?? noToolBody.result?.isError).toBeTruthy();
      expect(await services.career.markdown()).toBe(before);
    });

    it("rejects invalid tool arguments and changes nothing", async () => {
      const { call, services } = await setup();
      const before = await services.career.markdown();
      const result = await call("save_career_library", { markdown: 42 });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("markdown");
      expect(await services.career.markdown()).toBe(before);
    });
  });

  describe("get_career_library", () => {
    it("returns profile text, markdown and items with ids", async () => {
      const { call, services } = await setup();
      const result = await call("get_career_library");
      expect(result.isError).toBeUndefined();
      const data = resultJson(result);
      const library = (await services.career.library()).items;
      expect(data.headline).toBe("Backend engineer");
      expect(data.summary).toBe("Ten years building payment systems.");
      expect(data.additionalInformation).toBe("Open to relocation.");
      expect(data.markdown).toBe(await services.career.markdown());
      expect(data.items).toEqual([
        {
          id: library[0]?.id,
          kind: "experience",
          title: "Staff Engineer",
          organisation: "Globex",
          startYear: 2020,
          startMonth: null,
          endYear: null,
          endMonth: null,
          current: true,
        },
        {
          id: library[1]?.id,
          kind: "education",
          title: "BSc Computer Science",
          organisation: "State University",
          startYear: 2012,
          startMonth: null,
          endYear: 2016,
          endMonth: null,
          current: false,
        },
      ]);
      expect(result.structuredContent).toEqual(data);
    });
  });

  describe("save_career_library", () => {
    it("replaces the items and keeps matched ids", async () => {
      const { call, services } = await setup();
      const before = (await services.career.library()).items;
      const markdown = (await services.career.markdown()).replace(
        "- Cut p99 latency by 40%",
        "- Cut p99 latency by 55%",
      );
      const result = await call("save_career_library", { markdown });
      expect(result.isError).toBeUndefined();
      const after = (await services.career.library()).items;
      expect(after.map((i) => i.id)).toEqual(before.map((i) => i.id));
      expect(after[0]?.bullets).toEqual(["Cut p99 latency by 55%"]);
      expect(await services.career.markdown()).toBe(markdown);
    });

    it("returns the parse error and leaves the library unchanged", async () => {
      const { call, services } = await setup();
      const before = await services.career.library();
      const result = await call("save_career_library", { markdown: "### Orphan\nno section" });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toMatch(/^line \d+: /);
      expect(await services.career.library()).toEqual(before);
    });

    it("rejects personal data and leaves the library unchanged", async () => {
      const { call, services } = await setup();
      const before = await services.career.library();
      const markdown = await services.career.markdown();
      const withName = await call("save_career_library", {
        markdown: markdown.replace("Led the platform team.", `${FULL_NAME} led the platform team.`),
      });
      expect(withName.isError).toBe(true);
      expect(withName.content[0]?.text).toBe(
        "Your full name is in the library — it is added when printed",
      );
      const withEmail = await call("save_career_library", {
        markdown: markdown.replace("Led the platform team.", `Write to ${EMAIL}.`),
      });
      expect(withEmail.isError).toBe(true);
      expect(withEmail.content[0]?.text).toBe(
        "Your Email is in the body — keep contact data in Personal info",
      );
      expect(await services.career.library()).toEqual(before);
    });

    it("leaves resumes that point at removed items unchanged", async () => {
      const { call, services } = await setup();
      const library = (await services.career.library()).items;
      const created = await services.resumes.createFromAgent(
        {
          title: "Backend at Acme",
          jobDescription: "Senior backend engineer.",
          tailored: {
            headline: "Backend engineer",
            summary: "Ten years.",
            items: [{ source_id: library[0]?.id as string, text: "", bullets: [], skills: [] }],
            skill_groups: [],
          },
        },
        "mcp:test",
      );
      const stored = await services.resumes.get(created.id);
      const kept = (await services.career.markdown()).split("## Education")[0] ?? "";
      const result = await call("save_career_library", { markdown: kept });
      expect(result.isError).toBeUndefined();
      expect((await services.career.library()).items.map((i) => i.kind)).toEqual(["experience"]);
      expect(await services.resumes.get(created.id)).toEqual(stored);
    });
  });

  describe("personal data", () => {
    it("no tool result holds a personal info value or the full name", async () => {
      const { call, services } = await setup();
      const results = [
        await call("get_career_library"),
        await call("save_career_library", { markdown: await services.career.markdown() }),
        await call("save_career_library", {
          markdown: (await services.career.markdown()).replace(
            "Led the platform team.",
            `Write to ${EMAIL}.`,
          ),
        }),
      ];
      for (const result of results) {
        const text = JSON.stringify(result);
        for (const secret of [FULL_NAME, EMAIL, PHONE, "Lovelace"]) {
          expect(text).not.toContain(secret);
        }
      }
    });
  });
});
