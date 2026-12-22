import { beforeEach, describe, expect, it } from "vitest";
import { recruiterChats, tailoredResumes } from "../../../src/db/schema";
import { createTransactionRunner } from "../../../src/db/transaction";
import { PersonalInfoRepository } from "../../../src/repositories/personal-info.repository";
import { ProfileRepository } from "../../../src/repositories/profile.repository";
import { ResumeRepository } from "../../../src/repositories/resume.repository";
import { signSession } from "../../../src/security/session";
import { LlmService } from "../../../src/services/llm.service";
import { PersonalInfoService } from "../../../src/services/personal-info.service";
import { ProfileService } from "../../../src/services/profile.service";
import { ResumeService } from "../../../src/services/resume.service";
import { TailorService } from "../../../src/services/tailor.service";
import { analysisReply } from "../../support/analysis";
import { sampleReplyV2 } from "../../support/career";
import { resolvedConfig } from "../../support/config";
import { resetDb, testDb } from "../../support/db";
import { button, decode, formFields, gesture, sections, tags } from "../../support/html";
import { createRecordingModel } from "../../support/mock-llm";
import { createTestApp } from "../../support/test-app";

const db = testDb();
const options = { models: { tailor: "cfg/tailor" } };
const EMAIL = "ada.private@example.com";
const PHONE = "+44 20 7946 0958";
const JD = "Senior backend engineer, Postgres.";

const EXPERIENCE = {
  title: "Staff Engineer",
  organisation: "Globex",
  startYear: "2020",
  current: "on",
  details: "Led the platform team.\n- Cut p99 latency by 40%",
  stack: "TypeScript, Postgres",
};

async function setup() {
  const config = resolvedConfig(options);
  const base = createTestApp({ config: options });
  const { services } = base;
  await services.profile.update({
    fullName: "Ada Lovelace",
    headline: "Engineer",
    summary: "Backend engineer with ten years of experience.",
    publicSystemPrompt: "p",
    recruiterSystemPrompt: "r",
    tailorSystemPrompt: "Tailor it.",
  });
  await services.career.add("experience", EXPERIENCE);
  await services.career.add("experience", {
    title: "Engineer",
    organisation: "Initech",
    startYear: "2016",
    endYear: "2020",
  });
  await services.career.add("education", {
    title: "BSc Computer Science",
    organisation: "State University",
  });
  const library = (await services.career.library()).items;
  // Create analyses the job (the first reply); every later call is a writer call.
  const { factory, calls } = createRecordingModel({
    replies: [JSON.stringify(analysisReply()), JSON.stringify(sampleReplyV2(library))],
  });
  const llm = new LlmService(config, services.settings, services.personalInfo, factory, {
    info: () => {},
    warn: () => {},
    error: () => {},
  });
  const resumeRepo = new ResumeRepository(db);
  const profile = new ProfileService(new ProfileRepository(db));
  const personalInfo = new PersonalInfoService(
    new PersonalInfoRepository(db),
    config.piiEncryptionKey,
  );
  const resumes = new ResumeService(
    resumeRepo,
    profile,
    services.settings,
    personalInfo,
    llm,
    services.career,
    createTransactionRunner(db, (tx) => ({ resumes: new ResumeRepository(tx) })),
  );
  const tailor = new TailorService(
    resumeRepo,
    resumes,
    profile,
    services.settings,
    personalInfo,
    llm,
  );
  const { app } = createTestApp({ config: options, services: { llm, resumes, tailor } });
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
  const cookie = `curr_admin=${await signSession({ scope: "admin" }, config.sessionSecret, 60)}`;
  const form = (fields: Record<string, string | string[]>) => {
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(fields)) {
      for (const item of Array.isArray(v) ? v : [v]) body.append(k, item);
    }
    return {
      body: body.toString(),
      headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
    };
  };
  const send = (method: string, path: string, fields?: Record<string, string | string[]>) =>
    app.request(path, fields ? { method, ...form(fields) } : { method, headers: { cookie } });
  const create = async (extra: Record<string, string> = {}) => {
    const res = await send("POST", "/admin/resumes", {
      title: "Backend at Acme",
      company: "Acme",
      jobDescription: JD,
      ...extra,
    });
    expect(res.status).toBe(303);
    // Create now analyses once; these tests count the model calls of their own explicit generate.
    calls.length = 0;
    return (res.headers.get("location") ?? "").split("/").pop() as string;
  };
  return { send, create, calls, services, resumes };
}

describe("resumes with database", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  it("creates, generates, edits, prints, downloads and deletes on the real database", async () => {
    const { send, create, calls } = await setup();
    const id = await create();
    expect(await (await send("GET", "/admin/resumes")).text()).toContain("Backend at Acme");

    const generated = await send("POST", `/admin/resumes/${id}/generate`);
    expect(generated.status).toBe(200);
    expect(await generated.text()).toContain("Staff Engineer");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.maxOutputTokens).toBe(16000);
    for (const secret of [EMAIL, PHONE, "Ada Lovelace"]) {
      expect(calls[0]?.prompt).not.toContain(secret);
    }
    expect(calls[0]?.prompt).toContain(JD);
    expect(calls[0]?.prompt).toContain("Staff Engineer");

    const saved = await send("PUT", `/admin/resumes/${id}`, { headerFields: ["EMAIL"] });
    expect(await saved.text()).toBe("Saved");

    const print = await send("GET", `/admin/resumes/${id}/print`);
    expect(print.headers.get("cache-control")).toBe("no-store");
    const html = await print.text();
    expect(html).toContain("<h1>Ada Lovelace</h1>");
    expect(html).toContain(EMAIL);
    expect(html).not.toContain("Phone:");
    expect(html).toContain("<h2>Experience</h2>");
    expect(html).toContain("<h3>Staff Engineer</h3>");
    expect(calls).toHaveLength(1);

    const download = await send("GET", `/admin/resumes/${id}/download.md`);
    expect(download.headers.get("content-disposition")).toBe(
      'attachment; filename="backend-at-acme.md"',
    );
    const markdown = await download.text();
    expect(markdown.startsWith(`# Ada Lovelace\nEmail: ${EMAIL}\n\n`)).toBe(true);
    expect(markdown).toContain("### Staff Engineer");

    const profilePrint = await (await send("GET", "/admin/profile/print")).text();
    expect(profilePrint).toContain(PHONE);

    expect((await send("DELETE", `/admin/resumes/${id}`)).status).toBe(200);
    expect((await send("GET", `/admin/resumes/${id}`)).status).toBe(404);
    expect(await (await send("GET", "/admin/resumes")).text()).toContain("No tailored resumes yet");
  });

  it("keeps early career marks after the year setting changes", async () => {
    const { create, services, resumes } = await setup();
    await services.career.add("experience", {
      title: "Software Engineer",
      organisation: "Crefisa S/A",
      startYear: "2003",
      endYear: "2007",
    });
    await services.career.add("experience", {
      title: "Developer",
      organisation: "UOL",
      startYear: "2008",
      endYear: "2013",
    });
    const id = await create();
    await resumes.generate(id);
    const marked = async () => {
      const doc = (await resumes.get(id)).document;
      return doc?.items.filter((i) => i.earlyCareer === true).map((i) => i.organisation);
    };
    expect(await marked()).toEqual(["Crefisa S/A"]);
    await services.settings.set("resume.earlyCareerYear", "2013");
    expect(await marked()).toEqual(["Crefisa S/A"]);
    const doc = (await resumes.get(id)).document;
    expect(doc?.items.find((i) => i.organisation === "UOL")?.earlyCareer).toBeUndefined();
  });

  it("generates with custom instructions on the real database", async () => {
    const { send, create, calls } = await setup();
    const id = await create({ customInstructions: "Write in Portuguese" });
    const generated = await send("POST", `/admin/resumes/${id}/generate`, {
      customInstructions: "Write in Portuguese and keep it to one page",
    });
    expect(generated.status).toBe(200);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.prompt).toContain("Write in Portuguese and keep it to one page");
    expect(calls[0]?.prompt.indexOf("Write in Portuguese")).toBeLessThan(
      calls[0]?.prompt.indexOf("<<<JOB_DESCRIPTION_START>>>") ?? -1,
    );
    for (const secret of [EMAIL, PHONE, "Ada Lovelace"]) {
      expect(calls[0]?.prompt).not.toContain(secret);
    }
    const reloaded = await (await send("GET", `/admin/resumes/${id}`)).text();
    expect(reloaded).toContain("Write in Portuguese and keep it to one page</textarea>");
    const [row] = await db.select().from(tailoredResumes);
    expect(row?.customInstructions).toBe("Write in Portuguese and keep it to one page");
  });

  it("deletes a resume linked to a recruiter chat", async () => {
    const { send, create } = await setup();
    const id = await create();
    await db
      .insert(recruiterChats)
      .values({ token: "tok", recruiterName: "R", tailoredResumeId: id });
    expect((await send("DELETE", `/admin/resumes/${id}`)).status).toBe(200);
    const rows = await db.select().from(recruiterChats);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tailoredResumeId).toBeNull();
  });
});

describe("admin resumes career routes", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  it("edits the resume copy and leaves the library unchanged", async () => {
    const { send, create, services } = await setup();
    const id = await create();
    expect((await send("POST", `/admin/resumes/${id}/generate`)).status).toBe(200);
    const libraryBefore = await services.career.library();

    const page = await (await send("GET", `/admin/resumes/${id}`)).text();
    const edit = gesture(button(page, "Edit Staff Engineer"));
    const form = await (await send(edit.method, edit.path)).text();
    const itemForm = tags(form, "form").find((f) => f.attrs["hx-put"]?.includes("/items/"));
    expect(itemForm).toBeDefined();
    const put = gesture(itemForm as never);
    const saved = await send(put.method, put.path, {
      ...formFields((itemForm as { html: string }).html),
      title: "Principal Engineer",
    });
    expect(saved.status).toBe(200);
    expect(await saved.text()).toContain("Principal Engineer");

    const down = gesture(button(page, "Move Engineer up"));
    expect((await send(down.method, down.path, down.fields)).status).toBe(200);
    const removal = gesture(button(page, "Delete BSc Computer Science"));
    expect((await send(removal.method, removal.path)).status).toBe(200);

    const add = gesture(button(page, /Add experience$/));
    const addForm = await (await send(add.method, add.path)).text();
    const newForm = tags(addForm, "form").find((f) => f.attrs["hx-post"]?.includes("/items"));
    expect(newForm).toBeDefined();
    const post = gesture(newForm as never);
    const added = await send(post.method, post.path, {
      ...formFields((newForm as { html: string }).html),
      title: "Side role",
      organisation: "Side Co",
      startYear: "2024",
    });
    expect(added.status).toBe(200);

    const [row] = await db.select().from(tailoredResumes);
    const doc = row?.structured as unknown as {
      items: { title: string; sourceId: string | null }[];
    };
    const items = doc.items;
    expect(items.map((i) => i.title)).toEqual(["Engineer", "Principal Engineer", "Side role"]);
    expect(items.at(-1)?.sourceId).toBeNull();
    expect(await services.career.library()).toEqual(libraryBefore);
  });

  it("saves the header on the resume only", async () => {
    const { send, create, services } = await setup();
    const id = await create();
    await send("POST", `/admin/resumes/${id}/generate`);
    const res = await send("PUT", `/admin/resumes/${id}/header`, {
      headline: "Platform engineer",
      summary: "Tailored summary.",
    });
    expect(res.status).toBe(200);
    const [row] = await db.select().from(tailoredResumes);
    expect(row?.structured).toMatchObject({
      headline: "Platform engineer",
      summary: "Tailored summary.",
    });
    expect((await services.profile.get()).headline).toBe("Engineer");
  });
});

describe("admin resumes left out routes", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  const text = (html: string) =>
    decode(
      html
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    );
  /** The rail's Left out card: left out items of every kind live there, not on the cards. */
  const leftOut = (html: string) => {
    const found = tags(html, "article").find((a) => a.attrs.id === "left-out");
    if (!found) throw new Error("no left out card");
    return found.html;
  };

  const generatedResume = async () => {
    const s = await setup();
    const id = await s.create();
    await s.send("POST", `/admin/resumes/${id}/generate`);
    const page = async () => (await s.send("GET", `/admin/resumes/${id}`)).text();
    const click = async (html: string, label: string | RegExp) => {
      const { method, path } = gesture(button(html, label));
      return s.send(method, path);
    };
    const stored = async () => {
      const [row] = await db.select().from(tailoredResumes);
      const doc = row?.structured as unknown as {
        items: { id: string; title: string; sourceId: string | null }[];
      };
      return doc.items;
    };
    return { ...s, id, page, click, stored };
  };

  it("lists a deleted item under left out", async () => {
    const { page, click, stored } = await generatedResume();
    const empty = leftOut(await page());
    expect(text(empty)).toContain("Every career item is in this resume.");
    expect(tags(empty, "li")).toHaveLength(0);
    const deleted = await click(await page(), "Delete Staff Engineer");
    expect(deleted.status).toBe(200);
    expect((await stored()).map((i) => i.title)).not.toContain("Staff Engineer");
    const html = await page();
    const left = leftOut(html);
    expect(text(left)).toContain("Left out 1 item");
    expect(tags(left, "li").some((li) => li.text.includes("Staff Engineer"))).toBe(true);
  });

  it("lists each left out item on its own kind's card", async () => {
    const { page, click } = await generatedResume();
    for (const label of [
      "Delete Staff Engineer",
      "Delete Engineer",
      "Delete BSc Computer Science",
    ]) {
      await click(await page(), label);
    }
    const html = await page();
    const left = leftOut(html);
    expect(text(left)).toContain("Left out 3 items");
    const rows = tags(left, "li").map((li) => li.text.replace(/\s+/g, " "));
    expect(rows).toHaveLength(3);
    const experience = rows.filter((r) => r.includes("Experience"));
    expect(experience).toHaveLength(2);
    expect(experience.some((r) => r.includes("Staff Engineer"))).toBe(true);
    expect(experience.some((r) => r.includes("Initech"))).toBe(true);
    expect(experience.some((r) => r.includes("BSc Computer Science"))).toBe(false);
    const education = rows.filter((r) => r.includes("Education"));
    expect(education).toHaveLength(1);
    expect(education[0]).toContain("BSc Computer Science");
    expect(education[0]).not.toContain("Staff Engineer");
    for (const other of sections(html)) {
      expect(tags(other.html, "details"), other.title).toHaveLength(0);
    }
  });

  it("adds back a left out item and leaves the library unchanged", async () => {
    const { page, click, stored, services } = await generatedResume();
    const libraryBefore = await services.career.library();
    const globex = libraryBefore.items.find((i) => i.title === "Staff Engineer");
    const { id: libraryId, ...libraryFields } = globex as NonNullable<typeof globex>;
    const experienceCount = async () =>
      sections(await page())
        .find((c) => /^Experience/.test(c.title))
        ?.title.replace(/^Experience/, "");
    expect(await experienceCount()).toBe("2");
    await click(await page(), "Delete Staff Engineer");
    expect(await experienceCount()).toBe("1");
    const html = await page();
    const added = await click(leftOut(html), /^Add back/);
    expect(added.status).toBe(200);
    expect(text(leftOut(await added.text()))).toContain("Every career item is in this resume.");
    expect(await experienceCount()).toBe("2");
    const items = await stored();
    const copy = items.at(-1);
    expect(copy).toMatchObject({ ...libraryFields, sourceId: libraryId });
    expect(copy?.id).not.toBe(libraryId);
    expect(copy?.id).toEqual(expect.any(String));
    expect(await services.career.library()).toEqual(libraryBefore);
  });

  it("keeps every item when several different items are added back at the same time", async () => {
    const { id, page, click, stored, send, services } = await generatedResume();
    await click(await page(), "Delete Staff Engineer");
    await click(await page(), "Delete Engineer");
    for (const n of [1, 2, 3, 4]) {
      await services.career.add("experience", {
        title: `Extra ${n}`,
        organisation: `Org ${n}`,
        startYear: "2010",
        endYear: "2012",
      });
    }
    const before = (await stored()).length;
    const library = (await services.career.library()).items;
    const ids = ["Staff Engineer", "Engineer", "Extra 1", "Extra 2", "Extra 3", "Extra 4"].map(
      (t) => library.find((i) => i.title === t)?.id as string,
    );
    const results = await Promise.all(
      ids.map((libraryId) => send("POST", `/admin/resumes/${id}/left-out/${libraryId}`)),
    );
    expect(results.map((r) => r.status)).toEqual(ids.map(() => 200));
    const items = await stored();
    expect(items).toHaveLength(before + ids.length);
    expect(
      items
        .filter((i) => ids.includes(i.sourceId as string))
        .map((i) => i.sourceId)
        .sort(),
    ).toEqual([...ids].sort());
  });

  it("keeps both items when two different items are added back at the same time", async () => {
    const { id, page, click, stored, send, services } = await generatedResume();
    await click(await page(), "Delete Staff Engineer");
    await click(await page(), "Delete Engineer");
    const before = (await stored()).length;
    const library = (await services.career.library()).items;
    const ids = ["Staff Engineer", "Engineer"].map(
      (t) => library.find((i) => i.title === t)?.id as string,
    );
    const results = await Promise.all(
      ids.map((libraryId) => send("POST", `/admin/resumes/${id}/left-out/${libraryId}`)),
    );
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    const items = await stored();
    expect(items).toHaveLength(before + 2);
    expect(
      items
        .filter((i) => ids.includes(i.sourceId as string))
        .map((i) => i.sourceId)
        .sort(),
    ).toEqual([...ids].sort());
  });

  it("answers every one of more simultaneous changes than the pool holds without a pool timeout", async () => {
    const { id, resumes } = await generatedResume();
    const headlines = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `Headline ${n}`);
    const started = Date.now();
    const results = await Promise.allSettled(
      headlines.map((headline) => resumes.editHeader(id, { headline, summary: "A summary." })),
    );
    expect(Date.now() - started).toBeLessThan(5000);
    expect(results.map((r) => r.status)).toEqual(headlines.map(() => "fulfilled"));
    const [row] = await db.select().from(tailoredResumes);
    const document = row?.structured as unknown as { headline: string; summary: string };
    expect(headlines).toContain(document.headline);
    expect(document.summary).toBe("A summary.");
  });

  it("stores one copy and answers 400 to the second of two simultaneous add backs of one item", async () => {
    const { id, page, click, stored, send, services } = await generatedResume();
    await click(await page(), "Delete Staff Engineer");
    const before = (await stored()).length;
    const library = (await services.career.library()).items;
    const globex = library.find((i) => i.title === "Staff Engineer")?.id as string;
    const results = await Promise.all([
      send("POST", `/admin/resumes/${id}/left-out/${globex}`),
      send("POST", `/admin/resumes/${id}/left-out/${globex}`),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    const failed = results.find((r) => r.status === 400);
    expect(await failed?.text()).toContain("That item is not left out");
    const items = await stored();
    expect(items).toHaveLength(before + 1);
    expect(items.filter((i) => i.sourceId === globex)).toHaveLength(1);
  });
});
