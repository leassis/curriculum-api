import { describe, expect, it } from "vitest";
import { REANALYZE_CONFIRM } from "../../../src/admin/resumes/view";
import { analysisReply, requirementOut, storedAnalysis } from "../../support/analysis";
import { sampleReplyV2 } from "../../support/career";
import { button, decode, formFields, type Gesture, gesture, tags } from "../../support/html";
import { FULL_NAME, failingFactory, JD, resumeApp } from "../../support/resumes";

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

  it("the editor names evidence by title and organisation", async () => {
    const s = await resumeApp({ mock: { replies: [reply()] } });
    const res = await s.post("/admin/resumes", newResume);
    const html = await (await s.get(res.headers.get("location") ?? "")).text();
    expect(text(html)).toContain("Staff Engineer at Globex");
    expect(html).not.toMatch(/\bc\d+\b/);
    for (const item of (await s.career.library()).items) expect(html).not.toContain(item.id);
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
    expect(text(page)).toContain("2 of 2 must-haves (100%) appear in the resume.");

    const res = await send(s, gesture(button(page, "Delete Open source CLI")));
    expect(res.status).toBe(200);
    const body = text(await res.text());
    expect(body).toContain("1 of 2 must-haves (50%) appear in the resume.");
    expect(body).toContain("Not covered Write Rust tools Rust");
  });

  it("a stored analysis that cites call ids shows the items by title and organisation", async () => {
    const s = await resumeApp({ analysed: true });
    const stored = storedAnalysis();
    const [first, ...rest] = stored.analysis.requirements;
    if (!first) throw new Error("fixture has no requirement");
    stored.analysis.requirements = [
      { ...first, evidence: "Seen in c1 and c10, and in c2's work" },
      ...rest,
    ];
    const [question] = stored.analysis.questions;
    if (!question) throw new Error("fixture has no question");
    stored.analysis.questions = [{ ...question, text: "How big was the team at c1?" }];
    s.repo.defaultJobAnalysis = stored;
    const { id } = await s.resumes.create(newResume);
    const html = await (await s.get(`/admin/resumes/${id}`)).text();
    const page = text(html);
    expect(page).toContain(
      "Seen in Staff Engineer at Globex and English, and in Engineer at Initech's work",
    );
    expect(page).toContain("How big was the team at Staff Engineer at Globex?");
    expect(page).not.toMatch(/\bc\d+\b/);
  });

  it("card edits and moves refresh keyword coverage", async () => {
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
    expect(text(page)).toContain("2 of 2 must-haves (100%) appear in the resume.");

    const moved = await send(s, gesture(button(page, "Move Open source CLI up")));
    expect(moved.status).toBe(200);
    expect(text(await moved.text())).toContain("2 of 2 must-haves (100%) appear in the resume.");

    const form = await (await send(s, gesture(button(page, "Edit Open source CLI")))).text();
    const edit = tags(form, "form").find((f) => f.attrs["hx-put"]?.includes("/items/"))?.attrs[
      "hx-put"
    ];
    const edited = await s.put(edit ?? "", { ...formFields(form), stack: "Go" });
    expect(edited.status).toBe(200);
    expect(text(await edited.text())).toContain("1 of 2 must-haves (50%) appear in the resume.");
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

  const FACT = {
    questionId: "q1",
    question: "How many engineers did you lead?",
    answer: "Six engineers",
  };

  /** An analysed resume with no document, its questions form, and the click on one of its actions. */
  async function questionsStep(opts: Parameters<typeof resumeApp>[0] = {}) {
    const s = await resumeApp({ analysed: true, ...opts });
    const { id } = await s.resumes.create(newResume);
    const html = await (await s.get(`/admin/resumes/${id}`)).text();
    const form = tags(html, "form").find((f) => f.attrs.id === "questions-form");
    if (!form) throw new Error("no questions form");
    const click = (label: string, answers: Record<string, string>) => {
      const { method, path, fields } = gesture(button(html, label));
      return send(s, { method, path, fields: { ...formFields(form.html), ...answers, ...fields } });
    };
    return { ...s, id, click };
  }

  it("generate resume stores answers and shows the cards", async () => {
    const s = await questionsStep();
    const res = await s.click("Generate resume", { "answer.q1": FACT.answer });
    expect(res.status).toBe(200);
    expect((await s.resumes.get(s.id)).jobAnalysis?.facts).toEqual([FACT]);
    expect(s.calls).toHaveLength(1);
    expect(s.calls[0]?.prompt).toContain("CONFIRMED_FACTS");
    expect(s.calls[0]?.prompt).toContain(FACT.answer);
    const html = await res.text();
    expect(html.startsWith('<div id="editor"')).toBe(true);
    expect(html).toContain("BSc Computer Science");
    expect(s.repo.rows[0]?.structured).toMatchObject({ version: 2 });
    expect(html).toContain(FACT.answer);
    expect(html).toMatch(/<span data-toast="success">Resume generated<\/span>/);
  });

  it("skip questions generates with no facts", async () => {
    const s = await questionsStep();
    const res = await s.click("Skip questions", { "answer.q1": FACT.answer });
    expect(res.status).toBe(200);
    expect((await s.resumes.get(s.id)).jobAnalysis?.facts).toEqual([]);
    expect(s.calls).toHaveLength(1);
    expect(s.calls[0]?.prompt).not.toContain("CONFIRMED_FACTS");
    expect(s.calls[0]?.prompt).not.toContain(FACT.answer);
    expect(await res.text()).toContain("BSc Computer Science");
  });

  /** A rejected answer: 400 with the message, the stored facts as they were, no model call. */
  async function rejects(
    answer: string,
    message: string,
    prepare?: (s: Awaited<ReturnType<typeof questionsStep>>) => Promise<void>,
  ) {
    const s = await questionsStep();
    await s.repo.update(s.id, { jobAnalysis: storedAnalysis({}, [FACT]) });
    await prepare?.(s);
    const res = await s.click("Generate resume", { "answer.q1": answer });
    expect(res.status).toBe(400);
    expect(decode(await res.text())).toContain(message);
    expect((await s.resumes.get(s.id)).jobAnalysis?.facts).toEqual([FACT]);
    expect(s.calls).toHaveLength(0);
  }

  it("rejects a long answer with 400 and no model call", async () => {
    await rejects("a".repeat(501), "Answers must be at most 500 characters");
  });

  it("rejects an answer with personal info with 400 and no model call", async () => {
    await rejects(
      "Mail me at ada@example.com",
      "Your Email is in an answer — keep contact data in Personal info",
      async (s) => {
        await s.addField("EMAIL", "Email", "ada@example.com", 1);
      },
    );
  });

  it("rejects an answer with the full name with 400 and no model call", async () => {
    await rejects(`I am ${FULL_NAME}`, "Your full name is in an answer — it is added when printed");
  });

  it("generate on an unanalysed resume shows the questions step", async () => {
    const s = await resumeApp({ mock: { replies: [reply()] } });
    const { id } = await s.resumes.create(newResume);
    const res = await s.post(`/admin/resumes/${id}/generate`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(text(html)).toContain("How many engineers did you lead?");
    expect(button(html, "Generate resume")).toBeDefined();
    expect(s.repo.rows[0]).toMatchObject({ structured: null, model: null });
    expect(s.calls).toHaveLength(1);
    expect(html).not.toContain('data-toast="success"');
  });

  describe("generate failures answer with an error toast fragment", () => {
    const failure = async (opts: Parameters<typeof resumeApp>[0]) => {
      const s = await resumeApp({ analysed: true, ...opts });
      const { id } = await s.resumes.create(newResume);
      const res = await s.post(`/admin/resumes/${id}/generate`, { skip: "1" });
      return { res, html: await res.text(), s };
    };

    it("provider down", async () => {
      const { res, html, s } = await failure({ factory: failingFactory });
      expect(res.status).toBe(503);
      expect(html).toMatch(/role="alert"[^>]*data-toast="error"/);
      expect(text(html)).toBe("Generation failed, try again");
      expect(s.repo.rows[0]?.structured ?? null).toBeNull();
    });

    it("invalid model output", async () => {
      const { res, html } = await failure({ mock: { text: "not json" } });
      expect(res.status).toBe(503);
      expect(html).toMatch(/role="alert"[^>]*data-toast="error"/);
      expect(text(html)).toBe("Generation failed, try again");
    });
  });
});
