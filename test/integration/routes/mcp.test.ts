import { beforeEach, describe, expect, it, vi } from "vitest";
import { analysisReply, requirementOut } from "../../support/analysis";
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

type Setup = Awaited<ReturnType<typeof setup>>;

/** A `create_resume` argument set naming the two library items, with text the agent wrote. */
async function resumeArgs({ services }: Setup, extra: Record<string, unknown> = {}) {
  const [work, school] = (await services.career.library()).items;
  return {
    title: "Backend at Acme",
    company: "Acme",
    job_description: "Senior backend engineer, TypeScript and Postgres.",
    tailored: {
      headline: "Backend engineer",
      summary: "Ten years building payment systems.",
      items: [
        {
          source_id: work?.id,
          text: "Led the platform team.",
          bullets: ["Cut p99 latency by 40%"],
          skills: ["TypeScript"],
        },
        { source_id: school?.id, text: "", bullets: [], skills: [] },
      ],
      skill_groups: [],
    },
    ...extra,
  };
}

/** The agent's Job Analysis of `resumeArgs`, with library ids as evidence. */
async function jobAnalysisArgs({ services }: Setup) {
  const work = (await services.career.library()).items[0]?.id as string;
  return analysisReply({
    requirements: [
      requirementOut({ evidence_ids: [work] }),
      requirementOut({
        requirement: "Run Postgres in production",
        keywords: ["Postgres"],
        evidence_ids: [work],
      }),
    ],
  });
}

describe("mcp route", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  describe("auth", () => {
    it("handles a valid token and records last use and useCount", async () => {
      const { rpc, services, tokenId } = await setup();
      const before = (await services.mcpToken.list()).find((t) => t.id === tokenId);
      expect(before?.lastUsedAt).toBeNull();
      expect(before?.useCount).toBe(0);
      const { status, json } = await rpc("tools/list");
      expect(status).toBe(200);
      expect(json.result.tools.length).toBeGreaterThan(0);
      const after = (await services.mcpToken.list()).find((t) => t.id === tokenId);
      expect(after?.lastUsedAt).toBeInstanceOf(Date);
      expect(after?.useCount).toBe(1);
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

    it("answers 401 after the token is revoked", async () => {
      const { post, services, token, tokenId } = await setup();
      await services.mcpToken.revoke(tokenId);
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

  describe("tools", () => {
    it("lists the six tools with descriptions and input schemas", async () => {
      const { rpc } = await setup();
      const init = await rpc("initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test-client", version: "1.0.0" },
      });
      expect(init.json.result.serverInfo.name).toBeTruthy();
      const { json } = await rpc("tools/list");
      const tools = json.result.tools as {
        name: string;
        description: string;
        inputSchema: { type: string };
      }[];
      expect(tools.map((t) => t.name).sort()).toEqual([
        "create_resume",
        "get_career_library",
        "get_resume",
        "list_resumes",
        "save_career_library",
        "update_resume",
      ]);
      for (const tool of tools) {
        expect(tool.description.length).toBeGreaterThan(20);
        expect(tool.inputSchema.type).toBe("object");
      }
    });

    it("answers a tool failure that is not a domain error with a generic message and logs no arguments", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const { call, services } = await setup();
      vi.spyOn(services.resumes, "list").mockRejectedValue(new Error("db secret details"));
      const result = await call("list_resumes");
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toBe("Something went wrong");
      expect(JSON.stringify(error.mock.calls)).not.toContain("db secret details");
      error.mockRestore();
    });

    it("logs the tool name, outcome and duration only", async () => {
      const info = vi.spyOn(console, "info").mockImplementation(() => {});
      const ctx = await setup();
      await ctx.call("save_career_library", { markdown: "### Orphan\nno section" });
      const [message, data] = info.mock.calls.at(-1) ?? [];
      expect(message).toBe("mcp tool");
      expect(Object.keys(data as object).sort()).toEqual(["durationMs", "outcome", "tool"]);
      expect(data).toMatchObject({ tool: "save_career_library", outcome: "error" });
      info.mockRestore();
    });

    it("logs a call the SDK rejects as rejected, with the tool name and no argument value", async () => {
      const info = vi.spyOn(console, "info").mockImplementation(() => {});
      const { call } = await setup();
      const badArguments = await call("save_career_library", { markdown: { secret: "hunter2" } });
      expect(badArguments.isError).toBe(true);
      const unknownTool = await call("no_such_tool", { secret: "hunter2" });
      expect(unknownTool.isError).toBe(true);
      expect(info.mock.calls).toHaveLength(2);
      const [bad, unknown] = info.mock.calls as [string, Record<string, unknown>][];
      expect(bad?.[0]).toBe("mcp tool");
      expect(Object.keys(bad?.[1] ?? {}).sort()).toEqual(["durationMs", "outcome", "tool"]);
      expect(bad?.[1]).toMatchObject({ tool: "save_career_library", outcome: "rejected" });
      expect(bad?.[1]?.durationMs).toEqual(expect.any(Number));
      expect(unknown?.[1]).toMatchObject({ tool: "no_such_tool", outcome: "rejected" });
      expect(JSON.stringify(info.mock.calls)).not.toContain("hunter2");
      info.mockRestore();
    });
  });

  describe("create_resume", () => {
    it("stores the resume and returns its id and editor URL", async () => {
      const ctx = await setup();
      const args = await resumeArgs(ctx, {
        job_link: "https://acme.example/jobs/1",
        assessment: {
          score: 80,
          score_rationale: "Covers the core requirements.",
          missing_skills: [],
          omissions: [],
        },
        job_description_short: "- Backend engineer",
      });
      const result = await ctx.call("create_resume", args);
      expect(result.isError).toBeUndefined();
      const { id, editorUrl } = resultJson(result);
      expect(editorUrl).toBe(`http://localhost/admin/resumes/${id}`);
      const stored = await ctx.services.resumes.get(id);
      const library = (await ctx.services.career.library()).items;
      expect(stored.title).toBe("Backend at Acme");
      expect(stored.company).toBe("Acme");
      expect(stored.jobLink).toBe("https://acme.example/jobs/1");
      expect(stored.jobDescriptionShort).toBe("- Backend engineer");
      expect(stored.assessment?.score).toBe(80);
      expect(stored.document?.headline).toBe("Backend engineer");
      expect(stored.document?.items.map((i) => i.sourceId)).toEqual(library.map((i) => i.id));
      expect(stored.document?.items[0]).toMatchObject({
        title: "Staff Engineer",
        organisation: "Globex",
        startYear: 2020,
        text: "Led the platform team.",
        skills: ["TypeScript", "Postgres"],
      });
    });

    it("stores the model as mcp and the client name", async () => {
      const ctx = await setup();
      const args = await resumeArgs(ctx);
      const modelOf = async (result: Awaited<ReturnType<typeof ctx.call>>) =>
        (await ctx.services.resumes.get(resultJson(result).id)).model;

      // The `User-Agent` product names the client (a stateless call carries no `initialize`).
      const agent = await ctx.call("create_resume", args, {
        authorization: `Bearer ${ctx.token}`,
        "user-agent": "claude-code/2.1.0 (cli)",
      });
      expect(await modelOf(agent)).toBe("mcp:claude-code");

      // With neither, it is unknown.
      expect(await modelOf(await ctx.call("create_resume", args))).toBe("mcp:unknown");
    });

    it("keeps only letters, digits, dots, dashes and underscores of the client name, at most 40", async () => {
      const ctx = await setup();
      const args = await resumeArgs(ctx);
      const modelFor = async (userAgent: string) => {
        const result = await ctx.call("create_resume", args, {
          authorization: `Bearer ${ctx.token}`,
          "user-agent": userAgent,
        });
        return (await ctx.services.resumes.get(resultJson(result).id)).model;
      };
      expect(await modelFor("a<b>c;d/1")).toBe("mcp:abcd");
      expect(await modelFor("@scope/pkg 1.0")).toBe("mcp:scope");
      expect(await modelFor("my_client-2.x/1")).toBe("mcp:my_client-2.x");
      expect(await modelFor("<>;/1")).toBe("mcp:unknown");
      expect(await modelFor(`${"x".repeat(60)}/1`)).toBe(`mcp:${"x".repeat(40)}`);
    });

    it("rejects an unknown library id and a failed check, storing nothing", async () => {
      const ctx = await setup();
      const args = await resumeArgs(ctx);
      args.tailored.items[0] = {
        ...(args.tailored.items[0] as object),
        source_id: "00000000-0000-4000-8000-000000000000",
      } as never;
      const unknown = await ctx.call("create_resume", args);
      expect(unknown.isError).toBe(true);
      expect(unknown.content[0]?.text).toContain("not a Career Item");
      const empty = await ctx.call("create_resume", { ...(await resumeArgs(ctx)), title: " " });
      expect(empty.isError).toBe(true);
      expect(empty.content[0]?.text).toBe("Title is required");
      expect(await ctx.services.resumes.list()).toEqual([]);
    });

    it("with a job analysis the editor shows questions, facts and coverage", async () => {
      const ctx = await setup();
      const args = await resumeArgs(ctx, {
        job_analysis: await jobAnalysisArgs(ctx),
        answers: { q1: "I led six engineers." },
      });
      const result = await ctx.call("create_resume", args);
      expect(result.isError).toBeUndefined();
      const { id, editorUrl } = resultJson(result);

      const cookie = await ctx.adminCookie();
      const path = new URL(editorUrl).pathname;
      const page = async (query: string) =>
        (await ctx.app.request(`${path}${query}`, { headers: { cookie } })).text();
      const questions = await page("?tab=questions");
      expect(questions).toContain("How many engineers did you lead?");
      expect(questions).toContain("I led six engineers.");
      expect(await page("")).toContain("2 of 2 must-haves (100%)");

      const got = resultJson(await ctx.call("get_resume", { id }));
      expect(got.confirmedFacts).toEqual([
        {
          questionId: "q1",
          question: "How many engineers did you lead?",
          answer: "I led six engineers.",
        },
      ]);
      expect(got.jobAnalysis.analysis.questions[0].text).toBe("How many engineers did you lead?");
      expect(got.jobAnalysis.model).toBe("mcp:unknown");
      expect(got.keywordCoverage).toMatchObject({ evidenced: 2, covered: 2, percent: 100 });
    });
  });

  describe("list_resumes", () => {
    it("returns the resumes newest first", async () => {
      const ctx = await setup();
      const first = resultJson(
        await ctx.call(
          "create_resume",
          await resumeArgs(ctx, {
            title: "First",
            assessment: { score: 70, score_rationale: "Fits.", missing_skills: [], omissions: [] },
          }),
        ),
      );
      const second = resultJson(
        await ctx.call(
          "create_resume",
          await resumeArgs(ctx, { title: "Second", company: "Beta" }),
        ),
      );
      const { resumes } = resultJson(await ctx.call("list_resumes"));
      expect(resumes.map((r: { id: string }) => r.id)).toEqual([second.id, first.id]);
      expect(resumes[1]).toMatchObject({
        id: first.id,
        title: "First",
        company: "Acme",
        fitScore: 70,
        model: "mcp:unknown",
      });
      expect(resumes[0]).toMatchObject({ company: "Beta", fitScore: null });
      expect(new Date(resumes[0].updatedAt).getTime()).not.toBeNaN();
    });
  });

  describe("get_resume", () => {
    it("returns the resume with its document and library ids", async () => {
      const ctx = await setup();
      const args = await resumeArgs(ctx, {
        notes: "Spoke to Sam.",
        recruiter_name: "Sam",
        job_description_short: "- Backend engineer",
      });
      const { id } = resultJson(await ctx.call("create_resume", args));
      const got = resultJson(await ctx.call("get_resume", { id }));
      const library = (await ctx.services.career.library()).items;
      expect(got).toMatchObject({
        id,
        title: "Backend at Acme",
        company: "Acme",
        jobDescription: "Senior backend engineer, TypeScript and Postgres.",
        jobDescriptionShort: "- Backend engineer",
        jobLink: "",
        recruiterName: "Sam",
        notes: "Spoke to Sam.",
        assessment: null,
        model: "mcp:unknown",
        jobAnalysis: null,
        confirmedFacts: [],
        keywordCoverage: null,
        editorUrl: `http://localhost/admin/resumes/${id}`,
      });
      expect(got.document.items.map((i: { sourceId: string }) => i.sourceId)).toEqual(
        library.map((i) => i.id),
      );
      expect(got.document.headline).toBe("Backend engineer");
    });
  });

  describe("resumes", () => {
    it("unknown id returns Resume not found", async () => {
      const ctx = await setup();
      const missing = "00000000-0000-4000-8000-000000000000";
      for (const [tool, args] of [
        ["get_resume", { id: missing }],
        ["get_resume", { id: "nope" }],
        ["update_resume", { id: missing, title: "New" }],
      ] as const) {
        const result = await ctx.call(tool, args);
        expect(result.isError).toBe(true);
        expect(result.content[0]?.text).toBe("Resume not found");
      }
    });
  });

  describe("update_resume", () => {
    it("replaces only the fields given and sets the model with a document", async () => {
      const ctx = await setup();
      const { id } = resultJson(await ctx.call("create_resume", await resumeArgs(ctx)));
      const before = await ctx.services.resumes.get(id);

      const renamed = await ctx.call("update_resume", { id, title: "Platform at Acme" });
      expect(renamed.isError).toBeUndefined();
      const after = await ctx.services.resumes.get(id);
      expect(after).toEqual({ ...before, title: "Platform at Acme", updatedAt: after.updatedAt });

      const args = await resumeArgs(ctx);
      const rewritten = await ctx.call(
        "update_resume",
        { id, tailored: { ...args.tailored, headline: "Platform engineer" } },
        { authorization: `Bearer ${ctx.token}`, "user-agent": "gemini-cli/1.0" },
      );
      expect(resultJson(rewritten).editorUrl).toBe(`http://localhost/admin/resumes/${id}`);
      const final = await ctx.services.resumes.get(id);
      expect(final.document?.headline).toBe("Platform engineer");
      expect(final.model).toBe("mcp:gemini-cli");
      expect(final.title).toBe("Platform at Acme");
    });

    it("leaves the resume unchanged when one field is invalid", async () => {
      const ctx = await setup();
      const { id } = resultJson(await ctx.call("create_resume", await resumeArgs(ctx)));
      const before = await ctx.services.resumes.get(id);
      const result = await ctx.call("update_resume", {
        id,
        title: "Changed",
        job_link: "ftp://nope",
      });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toBe("Job link must start with http:// or https://");
      expect(await ctx.services.resumes.get(id)).toEqual(before);
    });
  });

  describe("personal data", () => {
    it("no tool result holds a personal info value or the full name", async () => {
      const ctx = await setup();
      const { call, services } = ctx;
      const created = await call("create_resume", await resumeArgs(ctx));
      const { id } = resultJson(created);
      const results = [
        created,
        await call("list_resumes"),
        await call("get_resume", { id }),
        await call("update_resume", { id, notes: `Call ${PHONE}` }),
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

    it("no read tool returns personal data that was stored outside the MCP write guards", async () => {
      const { call, services } = await setup();
      const ADDRESS = "12 Analytical Engine Road";
      // Saved before its Personal Info Field existed, so no guard saw it.
      await services.career.add("experience", {
        title: "Consultant",
        organisation: "Babbage Ltd",
        startYear: "2017",
        endYear: "2019",
        details: `Worked from ${ADDRESS}.`,
      });
      await services.personalInfo.create({
        key: "ADDRESS",
        label: "Address",
        value: ADDRESS,
        visibility: "print",
        sortOrder: 3,
      });
      // The admin's create path does not guard these fields.
      const created = await services.resumes.create({
        title: `For ${FULL_NAME}`,
        company: `${FULL_NAME} Ltd`,
        jobDescription: `Dear ${FULL_NAME}, reply to ${EMAIL} or ${PHONE} today.`,
        recruiterName: FULL_NAME,
        notes: `Mail ${EMAIL}, ${FULL_NAME.toUpperCase()}`,
      });
      const results = [
        await call("get_career_library"),
        await call("list_resumes"),
        await call("get_resume", { id: created.id }),
        await call("update_resume", { id: created.id, company: "Acme" }),
      ];
      for (const result of results) {
        expect(result.isError).toBeUndefined();
        const text = JSON.stringify(result);
        for (const secret of [
          FULL_NAME,
          FULL_NAME.toUpperCase(),
          "Lovelace",
          EMAIL,
          PHONE,
          ADDRESS,
        ]) {
          expect(text).not.toContain(secret);
        }
      }
      // The text is still there, with the value replaced.
      const got = resultJson(results[2] as Awaited<ReturnType<typeof call>>);
      expect(got.title).toBe("For the Candidate");
      expect(got.jobDescription).toBe(
        "Dear the Candidate, reply to [redacted] or [redacted] today.",
      );
      expect(resultJson(results[0] as Awaited<ReturnType<typeof call>>).markdown).toContain(
        "Worked from [redacted].",
      );
    });
  });
});
