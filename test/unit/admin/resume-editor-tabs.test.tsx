import { describe, expect, it } from "vitest";
import { NOT_GENERATED } from "../../../src/admin/resumes/view";
import { analysisReply, storedAnalysis } from "../../support/analysis";
import { button, decode, gesture, tags } from "../../support/html";
import { resumeApp } from "../../support/resumes";

const newResume = { title: "Backend at Acme", company: "Acme", jobDescription: "Build things" };
const TABS = ["resume", "fit", "analysis", "questions", "details", "application"];
const text = (html: string) =>
  decode(
    html
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );

const tabLinks = (html: string) => tags(html, "a").filter((a) => a.attrs.role === "tab");
/** The tab panels, by id, with whether each is hidden. */
const panels = (html: string) =>
  [...html.matchAll(/<div class="tab-panel" role="tabpanel" id="panel-(\w+)"([^>]*)>/g)].map(
    (m) => ({ id: m[1], hidden: / hidden/.test(m[2] ?? "") }),
  );
const panel = (html: string, id: string) => {
  const start = html.indexOf(`id="panel-${id}"`);
  const next = html.indexOf('role="tabpanel"', start + 1);
  return html.slice(start, next === -1 ? undefined : next);
};

async function generated(opts: Parameters<typeof resumeApp>[0] = {}) {
  const s = await resumeApp({ analysed: true, ...opts });
  const { id } = await s.resumes.create({ ...newResume, ...{} });
  await s.tailor.generate(id, {});
  const page = async (query = "") => (await s.get(`/admin/resumes/${id}${query}`)).text();
  return { ...s, id, url: `/admin/resumes/${id}`, page };
}

describe("resume editor tabs", () => {
  it("renders six tabs in order with tab ARIA, Resume open by default", async () => {
    const { page, url } = await generated();
    const html = await page();
    const tabs = tabLinks(html);
    expect(tabs.map((t) => t.attrs["data-tab"])).toEqual(TABS);
    expect(tabs.map((t) => t.text.replace(/\s+/g, " "))).toEqual([
      "Resume",
      "Fit & gaps",
      "Job analysis",
      expect.stringMatching(/^Questions\d+\/\d+ answered$/),
      "Job details",
      "Application",
    ]);
    for (const tab of tabs) {
      expect(tab.attrs.href).toBe(`${url}?tab=${tab.attrs["data-tab"]}`);
      expect(tab.attrs["aria-controls"]).toBe(`panel-${tab.attrs["data-tab"]}`);
    }
    expect(tabs.map((t) => t.attrs["aria-selected"])).toEqual([
      "true",
      "false",
      "false",
      "false",
      "false",
      "false",
    ]);
    expect(tabs.map((t) => t.attrs.tabindex)).toEqual(["0", "-1", "-1", "-1", "-1", "-1"]);
    expect(html).toMatch(/role="tablist" aria-label="Resume sections"/);
    expect(panels(html)).toEqual(TABS.map((id) => ({ id, hidden: id !== "resume" })));
    expect(html).toMatch(/id="panel-fit" aria-labelledby="tab-fit"/);
  });

  it("opens the tab named by ?tab= server-side and falls back to Resume", async () => {
    const { page } = await generated();
    for (const id of TABS) {
      const html = await page(`?tab=${id}`);
      const selected = tabLinks(html).filter((t) => t.attrs["aria-selected"] === "true");
      expect(selected.map((t) => t.attrs["data-tab"])).toEqual([id]);
      expect(panels(html).filter((p) => !p.hidden)).toEqual([{ id, hidden: false }]);
      expect(html).toContain(`data-tab="${id}"`);
    }
    const unknown = await page("?tab=nope");
    expect(
      panels(unknown)
        .filter((p) => !p.hidden)
        .map((p) => p.id),
    ).toEqual(["resume"]);
  });

  it("filters the requirements server-side with ?req=", async () => {
    const { page } = await generated();
    const html = await page("?tab=analysis&req=must");
    const rows = tags(panel(html, "analysis"), "tr").slice(1);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect("hidden" in row.attrs).toBe(row.attrs["data-priority"] !== "must");
    }
  });

  it("shows the answered count on the Questions tab in the warning colour while any is open", async () => {
    const s = await resumeApp({ analysed: true });
    const plain = storedAnalysis();
    const [first] = plain.analysis.questions;
    if (!first) throw new Error("fixture has no question");
    const stored = storedAnalysis({}, [
      { questionId: first.id, question: first.text, answer: "Six" },
    ]);
    s.repo.defaultJobAnalysis = stored;
    const { id } = await s.resumes.create(newResume);
    const html = await (await s.get(`/admin/resumes/${id}`)).text();
    const total = stored.analysis.questions.length;
    const chip = tags(html, "span").find((t) => "data-questions-chip" in t.attrs);
    expect(chip?.text.replace(/\s+/g, " ")).toBe(`1/${total} answered`);
    expect(chip?.attrs.class).toBe(total > 1 ? "badge badge-warning" : "badge");
  });
});

describe("resume editor header", () => {
  it("names the resume, company, recruiter and job posting, with the score ring linking to Fit", async () => {
    const s = await resumeApp({ analysed: true });
    const { id } = await s.resumes.create({
      ...newResume,
      recruiterName: "Grace Hopper",
      jobLink: "https://jobs.example.com/42",
    });
    await s.tailor.generate(id, {});
    const html = await (await s.get(`/admin/resumes/${id}`)).text();
    const header = tags(html, "header").find((h) => h.attrs.class === "resume-head");
    if (!header) throw new Error("no header");
    expect(tags(header.html, "h1")[0]?.text).toBe("Backend at Acme");
    const body = text(header.html);
    expect(body).toContain("Tailored resume");
    expect(body).toContain("Acme Recruiter: Grace Hopper Job posting ↗");
    const posting = tags(header.html, "a").find((a) => a.text === "Job posting ↗");
    expect(posting?.attrs).toMatchObject({
      href: "https://jobs.example.com/42",
      target: "_blank",
      rel: "noopener noreferrer",
    });
    const ring = tags(header.html, "a").find((a) => a.attrs.class?.startsWith("score-ring"));
    expect(ring?.attrs.href).toBe(`/admin/resumes/${id}?tab=fit`);
    expect(ring?.attrs["data-tab-link"]).toBe("fit");
    expect(ring?.attrs["aria-label"]).toMatch(/^Fit Score \d+, .+\. Open fit and gaps$/);
    expect(body).toMatch(/Updated \d{4}-\d{2}-\d{2} · vendor\/tailor/);
    const actions = tags(header.html, "button").map((b) => b.text);
    expect(actions).toEqual(["Regenerate"]);
    expect(tags(header.html, "a").map((a) => a.text)).toEqual(
      expect.arrayContaining(["Print", "Download .md"]),
    );
  });

  it("offers Generate and no print or job posting link before the first generation", async () => {
    const s = await resumeApp();
    const { id } = await s.resumes.create(newResume);
    const html = await (await s.get(`/admin/resumes/${id}`)).text();
    const header = tags(html, "header").find((h) => h.attrs.class === "resume-head");
    const body = text(header?.html ?? "");
    expect(body).not.toContain("Job posting");
    expect(body).not.toContain("Print");
    expect(body).toContain("Not generated yet");
    expect(tags(header?.html ?? "", "button").map((b) => b.text)).toEqual(["Generate"]);
    const ring = tags(header?.html ?? "", "a").find((a) => a.attrs.class === "score-ring");
    expect(ring?.attrs["aria-label"]).toBe("Not assessed yet. Open fit and gaps");
  });

  it("asks before regenerating, naming what the model will use", async () => {
    const { page } = await generated();
    const question = button(await page(), "Regenerate").attrs["hx-confirm"] ?? "";
    expect(question.split("\n")).toEqual([
      "Regenerate this resume? The current resume, your edits included, is replaced.",
      "",
      "The model will use:",
      "• the Job Description and its Job Analysis",
      expect.stringMatching(/^• 0 of \d+ answers to the Clarifying Questions$/),
      "• no custom instructions",
    ]);
  });
});

describe("resume editor states", () => {
  it("shows the Generate action up front in the Resume tab without a document", async () => {
    const s = await resumeApp({ analysed: true });
    const { id } = await s.resumes.create(newResume);
    const html = await (await s.get(`/admin/resumes/${id}`)).text();
    const resume = panel(html, "resume");
    expect(text(resume)).toContain(NOT_GENERATED);
    expect(gesture(button(resume, "Generate"))).toEqual({
      method: "POST",
      path: `/admin/resumes/${id}/generate`,
      fields: {},
    });
    const answer = tags(resume, "a").find((a) => a.text === "Answer questions");
    expect(answer?.attrs["data-tab-link"]).toBe("questions");
    expect(html).not.toContain('id="resume-rail"');
  });

  it("offers Analyze in the Job analysis and Questions tabs without an analysis", async () => {
    const s = await resumeApp();
    const { id } = await s.resumes.create(newResume);
    const html = await (await s.get(`/admin/resumes/${id}`)).text();
    for (const tab of ["analysis", "questions"]) {
      expect(gesture(button(panel(html, tab), "Analyze")).path).toBe(
        `/admin/resumes/${id}/analyze`,
      );
    }
    expect(text(panel(html, "fit"))).toContain("Not assessed yet");
    expect(tabLinks(html).find((t) => t.attrs["data-tab"] === "questions")?.text).toBe("Questions");
  });

  it("a first generate without an analysis opens the Questions tab", async () => {
    const s = await resumeApp({ mock: { text: JSON.stringify(analysisReply()) } });
    const { id } = await s.resumes.create(newResume);
    const html = await (await s.post(`/admin/resumes/${id}/generate`)).text();
    expect(html).toContain('data-tab="questions"');
    expect(
      panels(html)
        .filter((p) => !p.hidden)
        .map((p) => p.id),
    ).toEqual(["questions"]);
  });

  it("analyze keeps the tab the page had open", async () => {
    const s = await resumeApp({ mock: { text: JSON.stringify(analysisReply()) } });
    const { id } = await s.resumes.create(newResume);
    const from = (current?: string) =>
      s.post(`/admin/resumes/${id}/analyze`, {}, current ? { "HX-Current-URL": current } : {});
    const onQuestions = await (await from(`http://x/admin/resumes/${id}?tab=questions`)).text();
    expect(onQuestions).toContain('data-tab="questions"');
    const plain = await (await from()).text();
    expect(plain).toContain('data-tab="analysis"');
  });

  it("refreshes the rail out of band with every card change", async () => {
    const s = await generated();
    const del = tags(await s.page(), "button").find((b) =>
      b.attrs["hx-delete"]?.includes("/items/"),
    );
    const res = await s.del(del?.attrs["hx-delete"] ?? "");
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body.startsWith('<div id="career-library"')).toBe(true);
    expect(body).toMatch(/<aside[^>]*id="resume-rail"[^>]*hx-swap-oob="true"/);
  });
});
