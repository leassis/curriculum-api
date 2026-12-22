import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { applicationStatuses, applicationUpdates } from "../../../src/db/schema";
import { createTransactionRunner } from "../../../src/db/transaction";
import { ApplicationRepository } from "../../../src/repositories/application.repository";
import { PersonalInfoRepository } from "../../../src/repositories/personal-info.repository";
import { ProfileRepository } from "../../../src/repositories/profile.repository";
import { PublicUsageRepository } from "../../../src/repositories/public-usage.repository";
import { RecruiterChatRepository } from "../../../src/repositories/recruiter-chat.repository";
import { ResumeRepository } from "../../../src/repositories/resume.repository";
import { signSession } from "../../../src/security/session";
import { ApplicationService } from "../../../src/services/application.service";
import { LlmService } from "../../../src/services/llm.service";
import { PersonalInfoService } from "../../../src/services/personal-info.service";
import { ProfileService } from "../../../src/services/profile.service";
import { PublicChatService } from "../../../src/services/public-chat.service";
import { RecruiterChatService } from "../../../src/services/recruiter-chat.service";
import { ResumeService } from "../../../src/services/resume.service";
import { TailorService } from "../../../src/services/tailor.service";
import { analysisReply } from "../../support/analysis";
import { sampleReplyV2 } from "../../support/career";
import { resolvedConfig } from "../../support/config";
import { resetDb, testDb } from "../../support/db";
import { tags } from "../../support/html";
import { mcpApp } from "../../support/mcp";
import { createRecordingModel } from "../../support/mock-llm";

const db = testDb();
const STATUS_MARKER = "ZZ-STATUS-MARKER";
const COMMENT_MARKER = "ZZ-COMMENT-MARKER";

async function setup() {
  const options = {
    models: {
      public: "cfg/public",
      recruiter: "cfg/recruiter",
      tailor: "cfg/tailor",
      analyze: "cfg/analyze",
    },
  };
  const config = resolvedConfig(options);
  const base = await mcpApp({ config: options });
  const { services } = base;
  await services.profile.update({
    fullName: "Ada Lovelace",
    headline: "Engineer",
    summary: "Backend engineer.",
    publicSystemPrompt: "Answer publicly.",
    recruiterSystemPrompt: "Answer recruiter.",
    tailorSystemPrompt: "Tailor it.",
  });
  await services.career.add("experience", {
    title: "Staff Engineer",
    organisation: "Globex",
    startYear: "2020",
    current: "on",
    details: "Built distributed APIs.",
    stack: "TypeScript, Postgres",
  });
  const library = (await services.career.library()).items;
  const { factory, calls } = createRecordingModel({
    replies: [JSON.stringify(analysisReply()), JSON.stringify(sampleReplyV2(library))],
    text: "Clean answer.",
  });
  const llm = new LlmService(config, services.settings, services.personalInfo, factory, {
    info: () => {},
    warn: () => {},
    error: () => {},
  });
  const resumeRepo = new ResumeRepository(db);
  const appRepo = new ApplicationRepository(db);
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
  const applications = new ApplicationService(
    appRepo,
    services.settings,
    createTransactionRunner(db, (tx) => ({ applications: new ApplicationRepository(tx) })),
  );
  const tailor = new TailorService(
    resumeRepo,
    resumes,
    profile,
    services.settings,
    personalInfo,
    llm,
  );
  const publicChat = new PublicChatService(
    new PublicUsageRepository(db),
    profile,
    services.settings,
    llm,
    services.career,
  );
  const recruiterChat = new RecruiterChatService(
    new RecruiterChatRepository(db),
    profile,
    services.settings,
    personalInfo,
    llm,
    services.career,
  );
  const rebuilt = await mcpApp({
    config: options,
    services: { llm, resumes, applications, tailor, publicChat, recruiterChat },
  });
  const cookie = `curr_admin=${await signSession({ scope: "admin" }, config.sessionSecret, 60)}`;
  const form = (path: string, fields: Record<string, string>) =>
    rebuilt.app.request(path, {
      method: "POST",
      headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    });
  const get = (path: string) => rebuilt.app.request(path, { headers: { cookie } });
  const put = (path: string, fields: Record<string, string>) =>
    rebuilt.app.request(path, {
      method: "PUT",
      headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    });
  const del = (path: string) =>
    rebuilt.app.request(path, { method: "DELETE", headers: { cookie } });
  return {
    ...rebuilt,
    calls,
    resumes,
    applications,
    tailor,
    publicChat,
    recruiterChat,
    form,
    get,
    put,
    del,
  };
}

describe("application timeline integration (S1)", () => {
  beforeEach(async () => {
    await resetDb(db);
  });

  it("orders timeline by occurred_at desc then created_at desc and shows current status on list (criteria 3, 7, 8)", async () => {
    const s = await setup();
    const resume = await s.resumes.create({ title: "Backend at Acme", jobDescription: "Postgres" });
    const other = await s.resumes.create({ title: "Empty Resume", jobDescription: "Go" });
    const statuses = await s.applications.activeStatuses();
    const applied = statuses.find((st) => st.name === "Applied");
    const interview = statuses.find((st) => st.name === "Interview scheduled");
    const tech = statuses.find((st) => st.name === "Technical interview");
    if (!applied || !interview || !tech) throw new Error("missing seeded statuses");

    expect(
      (
        await s.form(`/admin/resumes/${resume.id}/application`, {
          statusId: interview.id,
          occurredAt: "2027-01-10T14:00",
          comment: "First created\nSecond line",
        })
      ).status,
    ).toBe(200);
    await s.form(`/admin/resumes/${resume.id}/application`, {
      statusId: applied.id,
      occurredAt: "2026-12-15T09:00",
      comment: "Older event created later",
    });
    await s.form(`/admin/resumes/${resume.id}/application`, {
      statusId: tech.id,
      occurredAt: "2027-01-10T14:00",
      comment: "Tie created later",
    });

    const timeline = await s.applications.timeline(resume.id);
    expect(timeline.map((e) => e.statusName)).toEqual([
      "Technical interview",
      "Interview scheduled",
      "Applied",
    ]);

    const listHtml = await (await s.get("/admin/resumes")).text();
    const headers = tags(tags(listHtml, "thead")[0]?.html ?? "", "th").map((th) => th.text);
    const statusIdx = headers.indexOf("Status");
    const bodyRows = tags(tags(listHtml, "tbody")[0]?.html ?? "", "tr");
    const cellFor = (title: string) =>
      tags(bodyRows.find((r) => r.text.includes(title))?.html ?? "", "td")[statusIdx]?.text ?? "";
    expect(cellFor("Backend at Acme")).toContain("Technical interview");
    expect(cellFor("Backend at Acme")).toContain("2027-01-10");
    expect(cellFor(other.title)).toContain("—");
  });

  it("deletes application updates when the resume is deleted (criterion 9)", async () => {
    const s = await setup();
    const resume = await s.resumes.create({ title: "Temp", jobDescription: "JD" });
    const [applied] = await s.applications.activeStatuses();
    if (!applied) throw new Error("missing status");
    await s.applications.add(resume.id, {
      statusId: applied.id,
      occurredAt: "2027-01-10T14:00",
      comment: "To be deleted",
    });
    expect(await db.select().from(applicationUpdates)).toHaveLength(1);

    const res = await s.del(`/admin/resumes/${resume.id}`);
    expect(res.status).toBe(200);
    expect(await db.select().from(applicationUpdates)).toEqual([]);
  });

  it("never leaks status names or update comments to prompts, recruiter chat, print, download or MCP (criterion 10)", async () => {
    const s = await setup();
    const [markerStatus] = await db
      .insert(applicationStatuses)
      .values({ name: STATUS_MARKER, sortOrder: 99 })
      .returning();
    if (!markerStatus) throw new Error("failed to insert marker status");

    const resume = await s.resumes.create({ title: "Secret Role", jobDescription: "Postgres API" });
    await s.applications.add(resume.id, {
      statusId: markerStatus.id,
      occurredAt: "2027-01-10T14:00",
      comment: COMMENT_MARKER,
    });

    await s.tailor.analyze(resume.id);
    await s.tailor.generate(resume.id, { skip: true });

    const chat = await s.recruiterChat.create({
      recruiterName: "Alice",
      tailoredResumeId: resume.id,
    });
    const chatAnswer = await s.recruiterChat.ask(chat, [
      { role: "user", content: "What is the candidate's status?" },
    ]);
    const recruiterText = await new Response(
      chatAnswer.stream.pipeThrough(new TextEncoderStream()),
    ).text();
    const publicStream = await s.publicChat.ask("ip-hash-1", [
      { role: "user", content: "Tell me about the candidate." },
    ]);
    const publicText = await new Response(
      publicStream.stream.pipeThrough(new TextEncoderStream()),
    ).text();

    const printHtml = await (await s.get(`/admin/resumes/${resume.id}/print`)).text();
    const downloadMd = await (await s.get(`/admin/resumes/${resume.id}/download.md`)).text();
    const mcpList = JSON.stringify(await s.call("list_resumes"));
    const mcpGet = JSON.stringify(await s.call("get_resume", { id: resume.id }));

    const allOutputs = [
      JSON.stringify(s.calls),
      recruiterText,
      publicText,
      printHtml,
      downloadMd,
      mcpList,
      mcpGet,
    ];
    for (const output of allOutputs) {
      expect(output).not.toContain(STATUS_MARKER);
      expect(output).not.toContain(COMMENT_MARKER);
    }

    // Sanity check that the marker actually exists in the timeline DB row.
    const stored = await db
      .select()
      .from(applicationUpdates)
      .where(eq(applicationUpdates.resumeId, resume.id));
    expect(stored[0]?.comment).toBe(COMMENT_MARKER);
  });

  it("edits, re-orders, deletes updates, falls back on list Status and enforces cross-resume 404 (criteria 11, 13, 14)", async () => {
    const s = await setup();
    const r1 = await s.resumes.create({ title: "Target Role", jobDescription: "JD" });
    const r2 = await s.resumes.create({ title: "Other Role", jobDescription: "JD" });
    const statuses = await s.applications.activeStatuses();
    const applied = statuses.find((st) => st.name === "Applied");
    const offer = statuses.find((st) => st.name === "Offer");
    if (!applied || !offer) throw new Error("missing statuses");

    const [older] = await s.applications.add(r1.id, {
      statusId: applied.id,
      occurredAt: "2026-12-10T09:00",
      comment: "Applied",
    });
    const [newer] = await s.applications.add(r1.id, {
      statusId: offer.id,
      occurredAt: "2026-12-15T10:00",
      comment: "Offer",
    });
    if (!older || !newer) throw new Error("missing updates");

    expect((await s.get(`/admin/resumes/${r2.id}/application/${newer.id}/edit`)).status).toBe(404);
    expect(
      (
        await s.put(`/admin/resumes/${r2.id}/application/${newer.id}`, {
          statusId: applied.id,
          occurredAt: "2026-12-20T10:00",
        })
      ).status,
    ).toBe(404);
    expect((await s.del(`/admin/resumes/${r2.id}/application/${newer.id}`)).status).toBe(404);

    expect((await s.del(`/admin/resumes/${r1.id}/application/${newer.id}`)).status).toBe(200);
    const list1 = await (await s.get("/admin/resumes")).text();
    expect(list1).toContain("Applied");
    expect(list1).not.toContain("Offer");

    expect((await s.del(`/admin/resumes/${r1.id}/application/${older.id}`)).status).toBe(200);
    const list2 = await (await s.get("/admin/resumes")).text();
    const row = tags(tags(list2, "tbody")[0]?.html ?? "", "tr").find((tr) =>
      tr.text.includes("Target Role"),
    );
    expect(row?.text).toContain("—");
  });
});
