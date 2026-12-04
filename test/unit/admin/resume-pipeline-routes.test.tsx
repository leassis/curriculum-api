import { describe, expect, it } from "vitest";
import { REANALYZE_CONFIRM } from "../../../src/admin/resumes/view";
import { analysisReply, requirementOut, storedAnalysis } from "../../support/analysis";
import { sampleReplyV2 } from "../../support/career";
import { button, decode, type Gesture, gesture, tags } from "../../support/html";
import { failingFactory, JD, resumeApp } from "../../support/resumes";

const newResume = { title: "Backend at Acme", company: "Acme", jobDescription: JD };
const reply = (overrides?: Parameters<typeof analysisReply>[0]) =>
  JSON.stringify(analysisReply(overrides));
const status = (html: string) =>
  html.match(/<p[^>]*id="editor-status"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? null;
const text = (html: string) =>
  decode(
    html
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );

/** Sends the request an HTMX control would send. */
async function send(s: Awaited<ReturnType<typeof resumeApp>>, { method, path, fields }: Gesture) {
  if (method === "GET") return s.get(path);
  if (method === "DELETE") return s.del(path);
  if (method === "PUT") return s.put(path, fields);
  return s.post(path, fields);
}

describe("resume pipeline routes", () => {
  it("create redirects to the editor with the analysis and questions", async () => {
    const s = await resumeApp({
      mock: { replies: [reply()] },
      config: { models: { tailor: "vendor/tailor", analyze: "vendor/analyze" } },
    });
    const res = await s.post("/admin/resumes", newResume);
    expect(res.status).toBe(303);
    const id = s.repo.rows[0]?.id;
    expect(res.headers.get("location")).toBe(`/admin/resumes/${id}`);
    expect(s.calls.map((c) => c.modelId)).toEqual(["vendor/analyze"]);
    expect(s.repo.rows[0]).toMatchObject({ structured: null, model: null });

    const html = await (await s.get(res.headers.get("location") ?? "")).text();
    const body = text(html);
    expect(body).toContain("Senior Backend Engineer");
    expect(body).toContain("Staff Engineer at Globex");
    expect(html).not.toMatch(/\bc\d+\b/);
    for (const item of (await s.career.library()).items) expect(html).not.toContain(item.id);
    expect(body).toContain("How many engineers did you lead?");
    expect(tags(html, "textarea").map((t) => t.attrs.name)).toContain("answer.q1");
    expect(button(html, "Generate resume")).toBeDefined();
    expect(button(html, "Skip questions")).toBeDefined();
    expect(status(html)).toBe("");
  });

  it("create shows analysis failed with an analyze action", async () => {
    const s = await resumeApp({ mock: { replies: ["{}", "{}"] } });
    const res = await s.post("/admin/resumes", newResume);
    expect(res.status).toBe(303);
    const id = s.repo.rows[0]?.id;
    expect(res.headers.get("location")).toBe(`/admin/resumes/${id}?error=analyze`);
    expect(s.calls).toHaveLength(2);
    expect(s.repo.rows[0]?.jobAnalysis).toBeNull();

    const html = await (await s.get(res.headers.get("location") ?? "")).text();
    expect(status(html)).toBe('<span class="text-danger">Analysis failed, try again</span>');
    expect(gesture(button(html, "Analyze"))).toEqual({
      method: "POST",
      path: `/admin/resumes/${id}/analyze`,
      fields: {},
    });
  });

  it("create with a failing provider shows analysis failed", async () => {
    const s = await resumeApp({ factory: failingFactory });
    const res = await s.post("/admin/resumes", newResume);
    expect(res.status).toBe(303);
    const id = s.repo.rows[0]?.id;
    expect(s.repo.rows).toHaveLength(1);
    expect(res.headers.get("location")).toBe(`/admin/resumes/${id}?error=analyze`);

    const html = await (await s.get(res.headers.get("location") ?? "")).text();
    expect(status(html)).toBe('<span class="text-danger">Analysis failed, try again</span>');
    expect(button(html, "Analyze")).toBeDefined();
  });

  it("analyze shows the analysis and questions", async () => {
    const s = await resumeApp({ mock: { replies: [reply()] } });
    const { id } = await s.resumes.create(newResume);
    const before = await (await s.get(`/admin/resumes/${id}`)).text();
    expect(text(before)).not.toContain("How many engineers did you lead?");

    const res = await send(s, gesture(button(before, "Analyze")));
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html.startsWith('<div id="editor"')).toBe(true);
    expect(text(html)).toContain("Senior Backend Engineer");
    expect(text(html)).toContain("How many engineers did you lead?");
    expect(button(html, "Generate resume")).toBeDefined();
    expect(button(html, "Re-analyze")).toBeDefined();
    expect(s.repo.rows[0]?.jobAnalysis).toMatchObject({ version: 1 });
  });

  it("an invalid stored analysis offers analyze", async () => {
    const s = await resumeApp({ analysed: true });
    const { id } = await s.resumes.create(newResume);
    expect(text(await (await s.get(`/admin/resumes/${id}`)).text())).toContain(
      "Senior Backend Engineer",
    );
    const row = s.repo.rows[0];
    if (row) row.jobAnalysis = { version: 1, analysis: "broken" };
    const html = await (await s.get(`/admin/resumes/${id}`)).text();
    expect(button(html, "Analyze")).toBeDefined();
    expect(tags(html, "button").map((b) => b.text)).not.toContain("Re-analyze");
    expect(text(html)).not.toContain("Senior Backend Engineer");
  });

  it("card edits refresh keyword coverage", async () => {
    const s = await resumeApp({ analysed: true });
    s.repo.defaultJobAnalysis = storedAnalysis({
      requirements: [
        requirementOut({ requirement: "Run on-call", keywords: ["on-call"] }),
        requirementOut({ requirement: "Write Rust tools", keywords: ["Rust"] }),
      ],
    });
    const { id } = await s.resumes.create(newResume);
    await s.resumes.generate(id);
    const page = await (await s.get(`/admin/resumes/${id}`)).text();
    expect(text(page)).toContain("Keyword coverage: 2 of 2 must-haves (100%)");

    const res = await send(s, gesture(button(page, "Delete Open source CLI")));
    expect(res.status).toBe(200);
    const body = text(await res.text());
    expect(body).toContain("Keyword coverage: 1 of 2 must-haves (50%)");
    expect(body).toContain("Write Rust tools Keywords: Rust");
  });

  it("re-analyze asks for confirmation", async () => {
    const s = await resumeApp({ analysed: true });
    const { id } = await s.resumes.create(newResume);
    const html = await (await s.get(`/admin/resumes/${id}`)).text();
    const control = button(html, "Re-analyze");
    expect(control.attrs["hx-confirm"]).toBe(
      "Re-analyze this job? Your answers to the current questions will be cleared.",
    );
    expect(REANALYZE_CONFIRM).toBe(control.attrs["hx-confirm"]);
    expect(gesture(control).path).toBe(`/admin/resumes/${id}/analyze`);
  });

  it("re-analyze shows new questions and keeps the cards", async () => {
    const s = await resumeApp({
      analysed: true,
      mock: {
        replies: [
          JSON.stringify(sampleReplyV2()),
          reply({
            questions: [
              { text: "Which cloud did you use?", requirement: "Cloud", kind: "evidence" },
            ],
          }),
        ],
      },
    });
    s.repo.defaultJobAnalysis = storedAnalysis({}, [
      { questionId: "q1", question: "How many engineers did you lead?", answer: "Six engineers" },
    ]);
    const { id } = await s.resumes.create(newResume);
    await s.resumes.generate(id);
    const page = await (await s.get(`/admin/resumes/${id}`)).text();
    expect(page).toContain("Six engineers");

    const res = await send(s, gesture(button(page, "Re-analyze")));
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(text(html)).toContain("Which cloud did you use?");
    expect(html).not.toContain("Six engineers");
    expect(text(html)).not.toContain("How many engineers did you lead?");
    expect(html).toContain("BSc Computer Science");
    expect(s.repo.rows[0]?.structured).toMatchObject({ version: 2 });
    expect((await s.resumes.get(id)).jobAnalysis?.facts).toEqual([]);
  });

  it("failed re-analyze shows analysis failed", async () => {
    const s = await resumeApp({ analysed: true, mock: { text: "{}" } });
    const { id } = await s.resumes.create(newResume);
    const before = s.repo.rows[0]?.jobAnalysis;
    const page = await (await s.get(`/admin/resumes/${id}`)).text();
    const res = await send(s, gesture(button(page, "Re-analyze")));
    expect(res.status).toBe(503);
    expect(text(await res.text())).toContain("Analysis failed, try again");
    expect(s.repo.rows[0]?.jobAnalysis).toEqual(before);
  });
});
