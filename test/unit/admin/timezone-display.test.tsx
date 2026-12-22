import { describe, expect, it } from "vitest";
import { MessagesPage } from "../../../src/admin/chats/messages/view";
import { ChatsPage } from "../../../src/admin/chats/view";
import { McpPage } from "../../../src/admin/mcp/view";
import { EditorPage, ResumesPage } from "../../../src/admin/resumes/view";
import { AdminAuthService } from "../../../src/security/admin-auth";
import { McpTokenService } from "../../../src/security/mcp-token";
import { signSession } from "../../../src/security/session";
import { ApplicationService } from "../../../src/services/application.service";
import { SettingsService } from "../../../src/services/settings.service";
import { FakeApplicationRepo } from "../../support/application.fake";
import { resolvedConfig } from "../../support/config";
import { FakeSettingsRepo } from "../../support/fakes/settings.fake";
import { FakeMcpTokenRepo } from "../../support/mcp-token.fake";
import { recruiterApp } from "../../support/recruiter-chat";
import { resumeApp } from "../../support/resumes";
import { createTestApp } from "../../support/test-app";
import { fakeTransactionRunner } from "../../support/transaction.fake";

const INSTANT = new Date("2026-12-22T23:30:00Z");

describe("admin timezone formatting (S4)", () => {
  it("formats every admin date in the configured timezone and falls back to UTC on invalid zone (criteria 24, 25)", () => {
    const resume = {
      id: "00000000-0000-4000-8000-000000000001",
      title: "Backend",
      company: "Acme",
      model: "vendor/m",
      updatedAt: INSTANT,
      jobDescription: "JD",
      jobDescriptionShort: null,
      customInstructions: "",
      jobLink: "",
      recruiterName: "",
      notes: "",
      headerFields: null,
      document: { headline: "H", summary: "S" },
      invalid: false,
      score: 80,
      currentStatus: { name: "Applied", occurredAt: INSTANT },
    };

    const resumesMadrid = String(
      <ResumesPage basePath="" resumes={[resume]} options={[]} timezone="Europe/Madrid" />,
    );
    expect(resumesMadrid).toContain("2026-12-23");
    expect(resumesMadrid).not.toContain("2026-12-22");

    const editorMadrid = String(
      <EditorPage
        basePath=""
        resume={resume}
        options={[]}
        fullName="Ada"
        cards={[]}
        assessment={null}
        analysis={null}
        questions={null}
        coverage={null}
        timezone="Europe/Madrid"
        application={{
          url: `/admin/resumes/${resume.id}`,
          statuses: [],
          timeline: [
            {
              id: "u1",
              statusId: "s1",
              statusName: "Applied",
              statusArchived: false,
              occurredAt: INSTANT,
              comment: "",
            },
          ],
          timezone: "Europe/Madrid",
          defaultWhen: "2026-12-23T00:30",
        }}
      />,
    );
    expect(editorMadrid).toContain("Updated 2026-12-23");
    expect(editorMadrid).toContain("2026-12-23 00:30");

    const chatsMadrid = String(
      <ChatsPage
        basePath=""
        origin="http://localhost"
        chats={[
          {
            id: "c1",
            token: "tok",
            recruiterName: "Jane",
            company: null,
            maxQuestions: 5,
            used: 0,
            status: "active",
            expiresAt: INSTANT,
            lastUsedAt: INSTANT,
          },
        ]}
        resumes={[]}
        defaultMax={10}
        counts={{ activeChats: 1, publicQuestionsToday: 0 }}
        timezone="Europe/Madrid"
      />,
    );
    expect(chatsMadrid.match(/2026-12-23 00:30/g)).toHaveLength(2);

    const messagesMadrid = String(
      <MessagesPage
        basePath=""
        transcript={{
          chat: { recruiterName: "Jane" },
          messages: [{ role: "user", content: "Hi", createdAt: INSTANT }],
        }}
        timezone="Europe/Madrid"
      />,
    );
    expect(messagesMadrid).toContain("2026-12-23 00:30");

    const mcpMadrid = String(
      <McpPage
        basePath=""
        active={[
          {
            id: "00000000-0000-4000-8000-000000000001",
            label: "Laptop",
            tokenPrefix: "cmcp_abcd",
            createdAt: INSTANT,
            lastUsedAt: INSTANT,
            useCount: 3,
            revokedAt: null,
          },
        ]}
        timezone="Europe/Madrid"
      />,
    );
    expect(mcpMadrid.match(/2026-12-23 00:30/g)).toHaveLength(2);

    const mcpBad = String(
      <McpPage
        basePath=""
        active={[
          {
            id: "00000000-0000-4000-8000-000000000001",
            label: "Laptop",
            tokenPrefix: "cmcp_abcd",
            createdAt: INSTANT,
            lastUsedAt: INSTANT,
            useCount: 3,
            revokedAt: null,
          },
        ]}
        timezone="Mars/Olympus"
      />,
    );
    expect(mcpBad.match(/2026-12-22 23:30/g)).toHaveLength(2);
  });

  it("answers 200 and formats in UTC when a bad timezone is stored in settings (criterion 24)", async () => {
    const s = await resumeApp();
    await s.settingsRepo.set("admin.timezone", "Mars/Olympus");
    const resume = await s.resumes.create({ title: "Backend", jobDescription: "JD" });
    expect((await s.get("/admin/resumes")).status).toBe(200);
    expect((await s.get(`/admin/resumes/${resume.id}`)).status).toBe(200);

    const config = resolvedConfig();
    const settings = new SettingsService(
      new FakeSettingsRepo({ "admin.timezone": "Mars/Olympus" }),
      config,
    );
    const appRepo = new FakeApplicationRepo(() => false);
    const applications = new ApplicationService(
      appRepo,
      settings,
      fakeTransactionRunner({ applications: appRepo }),
    );
    const mcpTokenRepo = new FakeMcpTokenRepo();
    const { app } = createTestApp({
      services: {
        settings,
        applications,
        mcpToken: new McpTokenService(
          mcpTokenRepo,
          fakeTransactionRunner({ mcpTokens: mcpTokenRepo }),
        ),
      },
    });
    const cookie = `curr_admin=${await signSession({ scope: "admin" }, config.sessionSecret, 60)}`;
    expect((await app.request("/admin/settings", { headers: { cookie } })).status).toBe(200);
    expect((await app.request("/admin/mcp", { headers: { cookie } })).status).toBe(200);
    const chats = await recruiterApp();
    const chat = await chats.newChat();
    const badChatsApp = createTestApp({
      services: {
        settings,
        recruiterChat: chats.recruiterChat,
        adminAuth: new AdminAuthService(chats.loginAttempts, config),
      },
    }).app;
    expect((await badChatsApp.request("/admin/chats", { headers: { cookie } })).status).toBe(200);
    expect(
      (await badChatsApp.request(`/admin/chats/${chat.id}/messages`, { headers: { cookie } }))
        .status,
    ).toBe(200);
    expect(await settings.timezone()).toBe("UTC");
  });
});
