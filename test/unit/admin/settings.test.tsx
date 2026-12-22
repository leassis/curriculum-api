import { describe, expect, it } from "vitest";
import { signSession } from "../../../src/security/session";
import { ApplicationService } from "../../../src/services/application.service";
import { SettingsService } from "../../../src/services/settings.service";
import { FakeApplicationRepo } from "../../support/application.fake";
import { careerSetup } from "../../support/career-service";
import { resolvedConfig } from "../../support/config";
import { FakeSettingsRepo } from "../../support/fakes/settings.fake";
import { createTestApp } from "../../support/test-app";
import { fakeTransactionRunner } from "../../support/transaction.fake";

const KEYS = [
  "model.public",
  "model.tailor",
  "model.recruiter",
  "model.import",
  "limits.publicQuestionsPerIpPerDay",
  "limits.recruiterQuestionsDefault",
  "limits.publicMaxOutputTokens",
  "limits.recruiterMaxOutputTokens",
  "limits.tailorMaxOutputTokens",
  "limits.analyzeMaxOutputTokens",
  "limits.importMaxOutputTokens",
  "limits.maxQuestionChars",
  "limits.maxHistoryMessages",
  "limits.sessionTtlMinutes",
  "temperature.public",
  "temperature.tailor",
  "temperature.recruiter",
  "temperature.import",
  "reasoning.public",
  "reasoning.tailor",
  "reasoning.recruiter",
  "reasoning.import",
  "print.pageSize",
  "resume.earlyCareerYear",
  "resume.olderRoleBullets",
  "admin.timezone",
];

function setup(rows: Record<string, string> = {}) {
  const config = resolvedConfig({
    models: { public: "cfg/public" },
    temperatures: { public: 0.4 },
  });
  const repo = new FakeSettingsRepo(rows);
  const settings = new SettingsService(repo, config);
  const applicationRepo = new FakeApplicationRepo(() => false);
  const applications = new ApplicationService(
    applicationRepo,
    settings,
    fakeTransactionRunner({ applications: applicationRepo }),
  );
  const { app } = createTestApp({
    config: { models: { public: "cfg/public" }, temperatures: { public: 0.4 } },
    services: { settings, applications },
  });
  const cookie = signSession({ scope: "admin" }, config.sessionSecret, 60).then(
    (t) => `curr_admin=${t}`,
  );
  const post = async (fields: Record<string, string>) =>
    app.request("/admin/settings", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", cookie: await cookie },
      body: new URLSearchParams(fields).toString(),
    });
  const get = async (query = "") =>
    app.request(`/admin/settings${query}`, { headers: { cookie: await cookie } });
  const send = async (method: string, path: string, fields: Record<string, string> = {}) =>
    app.request(path, {
      method,
      headers: { "content-type": "application/x-www-form-urlencoded", cookie: await cookie },
      body: new URLSearchParams(fields).toString(),
    });
  return { repo, applicationRepo, applications, post, get, send };
}

describe("admin settings", () => {
  it("renders every key with override or fallback", async () => {
    const { get } = setup({ "model.tailor": "ovr/tailor", "limits.maxQuestionChars": "250" });
    const html = await (await get()).text();
    for (const key of KEYS) expect(html).toContain(`name="${key}"`);
    expect(html).toContain('value="ovr/tailor"');
    expect(html).toContain('value="250"');
    expect(html).toContain('placeholder="cfg/public"');
    expect(html).toContain('placeholder="5"');
    expect(html).toContain('placeholder="0.4"');
    expect(html).toContain('placeholder="not sent"');
    expect(html).toContain('<option value="A4"');
    expect(html).toContain('<option value="Letter"');
  });

  it("groups each area's model with its temperature under three sections", async () => {
    const { get } = setup();
    const html = await (await get()).text();
    for (const title of ["AI models", "Limits", "Print"]) {
      expect(html).toMatch(new RegExp(`<h2 class="section-title">${title}</h2>`));
    }
    const groups = html.split('data-area="').slice(1);
    expect(groups.map((g) => g.slice(0, g.indexOf('"')))).toEqual([
      "public",
      "tailor",
      "analyze",
      "recruiter",
      "import",
    ]);
    for (const g of groups) {
      const area = g.slice(0, g.indexOf('"'));
      const group = g.slice(0, g.indexOf("</fieldset>"));
      expect(group).toContain(`name="model.${area}"`);
      expect(group).toContain(`name="temperature.${area}"`);
      expect(group).toContain(">Model<");
      expect(group).toContain(">Temperature<");
      expect(group).toContain(`name="reasoning.${area}"`);
      expect(group).toContain(">Reasoning effort<");
      expect(group).toContain("Default (not sent)");
    }
    for (const label of [
      "Public questions per IP per day",
      "Recruiter questions (default)",
      "Public max output tokens",
      "Recruiter max output tokens",
      "Tailor max output tokens",
      "Job analysis max output tokens",
      "Import max output tokens",
      "Max question characters",
      "Max history messages",
      "Session TTL (minutes)",
    ]) {
      expect(html).toContain(label);
    }
    expect(html).toContain('<p class="field-help mono">limits.sessionTtlMinutes</p>');
    expect(html).toMatch(/for="print\.pageSize"[^>]*>\s*Page size/);
  });

  it("shows the early career year as off", async () => {
    const { get } = setup({ "resume.earlyCareerYear": "off" });
    const html = await (await get()).text();
    expect(html).toMatch(/for="resume\.earlyCareerYear"[^>]*>\s*Early Career up to year/);
    expect(html).toContain('name="resume.earlyCareerYear"');
    expect(html).toContain('value="off"');
    expect(html).toContain("Currently: Off");
  });

  it("shows the early career year default and a saved year", async () => {
    const unset = await (await setup().get()).text();
    expect(unset).toContain("Currently: 2007");
    expect(unset).toContain('placeholder="2007"');
    const set = await (await setup({ "resume.earlyCareerYear": "2013" }).get()).text();
    expect(set).toContain("Currently: 2013");
    expect(set).toContain('value="2013"');
  });

  it("shows older role bullets as no limit", async () => {
    const html = await (await setup().get()).text();
    expect(html).toMatch(/for="resume\.olderRoleBullets"[^>]*>\s*Max bullets for older roles/);
    expect(html).toContain('placeholder="No limit"');
    const set = await (await setup({ "resume.olderRoleBullets": "2" }).get()).text();
    expect(set).toContain('value="2"');
  });

  it("saves the resume settings and shows the service error for a bad one", async () => {
    const { post, repo } = setup();
    const ok = await post({ "resume.earlyCareerYear": "off", "resume.olderRoleBullets": "3" });
    expect(ok.status).toBe(303);
    expect(repo.rows).toEqual({ "resume.earlyCareerYear": "off", "resume.olderRoleBullets": "3" });
    const bad = await post({ "resume.earlyCareerYear": "1949" });
    expect(bad.status).toBe(400);
    expect(await bad.text()).toContain("Early Career up to year");
    const bad2 = await post({ "resume.olderRoleBullets": "11" });
    expect(bad2.status).toBe(400);
    expect(await bad2.text()).toContain("Max bullets for older roles");
    expect(repo.rows["resume.earlyCareerYear"]).toBe("off");
    expect(repo.rows["resume.olderRoleBullets"]).toBe("3");
  });

  it("saves each key and shows Saved", async () => {
    const { post, get, repo } = setup({ "model.tailor": "old/tailor" });
    const res = await post({
      "model.public": "x/y",
      "model.tailor": "",
      "limits.maxHistoryMessages": "7",
      "print.pageSize": "Letter",
    });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/settings?saved=1");
    const page = await (await get("?saved=1")).text();
    expect(page).toContain("Saved");
    expect(page).toContain('data-toast="success"');
    expect(await (await get()).text()).not.toContain('data-toast="success"');
    expect(repo.rows).toEqual({
      "model.public": "x/y",
      "limits.maxHistoryMessages": "7",
      "print.pageSize": "Letter",
    });
  });

  it("rejects an invalid limit and saves nothing", async () => {
    const { post, repo } = setup();
    for (const bad of ["0", "-3", "1.5", "abc"]) {
      const res = await post({ "model.public": "x/y", "limits.maxQuestionChars": bad });
      expect(res.status).toBe(400);
      expect(await res.text()).toContain("limits.maxQuestionChars");
    }
    expect(repo.rows).toEqual({});
  });

  const OUTPUT_LIMITS = [
    ["limits.tailorMaxOutputTokens", "Tailor max output tokens", "16000"],
    ["limits.analyzeMaxOutputTokens", "Job analysis max output tokens", "12000"],
    ["limits.importMaxOutputTokens", "Import max output tokens", "16000"],
  ] as const;

  it("offers the three output budgets with label, key and deployment value", async () => {
    const html = await (await setup().get()).text();
    for (const [key, label, fallback] of OUTPUT_LIMITS) {
      expect(html).toMatch(new RegExp(`for="${key}"[^>]*>\\s*${label}`));
      expect(html).toContain(`<p class="field-help mono">${key}</p>`);
      expect(html).toMatch(new RegExp(`name="${key}"[^>]*placeholder="${fallback}"`));
    }
  });

  it("rejects an invalid output budget and saves nothing", async () => {
    const { post, repo } = setup();
    for (const [key] of OUTPUT_LIMITS) {
      for (const bad of ["0", "-1", "1.5", "abc"]) {
        const res = await post({ "model.public": "x/y", [key]: bad });
        expect(res.status).toBe(400);
        expect(await res.text()).toContain(`${key} must be a positive integer`);
      }
    }
    expect(repo.rows).toEqual({});
  });

  it("deletes the override when an output budget is cleared", async () => {
    for (const [key, , fallback] of OUTPUT_LIMITS) {
      const { post, repo, get } = setup({ [key]: "24000" });
      expect((await post({ [key]: "" })).status).toBe(303);
      expect(repo.rows).toEqual({});
      const html = await (await get()).text();
      expect(html).not.toContain('value="24000"');
      expect(html).toMatch(new RegExp(`name="${key}"[^>]*placeholder="${fallback}"`));
    }
  });

  it("saves a temperature and rejects an out-of-range one", async () => {
    const { post, repo } = setup();
    for (const bad of ["2.5", "-1", "hot", "default"]) {
      const res = await post({ "model.public": "x/y", "temperature.public": bad });
      expect(res.status).toBe(400);
      expect(await res.text()).toContain("temperature.public");
    }
    expect(repo.rows).toEqual({});
    const res = await post({ "temperature.public": "0.7", "temperature.tailor": "0" });
    expect(res.status).toBe(303);
    expect(repo.rows).toEqual({ "temperature.public": "0.7", "temperature.tailor": "0" });
  });
  it("saves a reasoning effort and rejects an unknown one", async () => {
    const { post, repo, get } = setup({ "reasoning.tailor": "none" });
    expect(await (await get()).text()).toMatch(/<option value="none" selected[^>]*>\s*none/);
    for (const bad of ["turbo", "default", "2000"]) {
      const res = await post({ "model.public": "x/y", "reasoning.public": bad });
      expect(res.status).toBe(400);
      expect(await res.text()).toContain("reasoning.public");
    }
    expect(repo.rows).toEqual({ "reasoning.tailor": "none" });
    const res = await post({ "reasoning.public": "high", "reasoning.tailor": "low" });
    expect(res.status).toBe(303);
    expect(repo.rows).toEqual({ "reasoning.public": "high", "reasoning.tailor": "low" });
  });
});

describe("settings page", () => {
  it("shows the job analysis model row", async () => {
    const { get } = setup({ "model.analyze": "ovr/analyze" });
    const html = await (await get()).text();
    const group = html.slice(html.indexOf('data-area="analyze"'));
    const fieldset = group.slice(0, group.indexOf("</fieldset>"));
    expect(fieldset).toContain("Job analysis");
    expect(fieldset).toContain('name="model.analyze"');
    expect(fieldset).toContain('value="ovr/analyze"');
    expect(fieldset).toContain('name="temperature.analyze"');
    expect(fieldset).toContain('name="reasoning.analyze"');
  });
});

describe("admin settings import model", () => {
  it("import model is shown and used by the next convert", async () => {
    const s = careerSetup({ mock: { text: "## Experience" } });
    const { app } = createTestApp({
      config: s.config,
      services: {
        settings: s.settings,
        applications: (() => {
          const r = new FakeApplicationRepo(() => false);
          return new ApplicationService(r, s.settings, fakeTransactionRunner({ applications: r }));
        })(),
        career: s.career,
        profile: s.profile,
        personalInfo: s.personalInfo,
        llm: s.llm,
      },
    });
    const cookie = `curr_admin=${await signSession({ scope: "admin" }, s.config.sessionSecret, 60)}`;
    const send = (path: string, fields?: Record<string, string>) =>
      app.request(
        path,
        fields
          ? {
              method: "POST",
              headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
              body: new URLSearchParams(fields).toString(),
            }
          : { headers: { cookie } },
      );

    const page = await (await send("/admin/settings")).text();
    expect(page).toMatch(/data-area="import"[\s\S]*?Import[\s\S]*?for="model\.import"/);
    expect(page).toContain('placeholder="vendor/import"');

    await send("/admin/profile/import", { text: "Worked at Acme" });
    expect(s.calls.at(-1)?.modelId).toBe("vendor/import");

    const saved = await send("/admin/settings", { "model.import": "ovr/import" });
    expect(saved.status).toBe(303);
    expect(await (await send("/admin/settings")).text()).toContain('value="ovr/import"');

    await send("/admin/profile/import", { text: "Worked at Acme" });
    expect(s.calls.at(-1)?.modelId).toBe("ovr/import");
  });
});

describe("admin settings application statuses (S3)", () => {
  it("renders active statuses with reorder/rename/archive controls, omitting ↑ on first and ↓ on last (criteria 15, 18, 20)", async () => {
    const { get, applicationRepo } = setup();
    const html = await (await get()).text();
    const section = html.slice(html.indexOf('id="application-statuses"'));
    expect(section).toContain("Application statuses");
    expect(section).toContain("Add status");
    expect(section).not.toMatch(/Delete/i);

    const first = applicationRepo.statuses[0];
    const last = applicationRepo.statuses.at(-1);
    if (!first || !last) throw new Error("missing seeded statuses");
    const firstItem = section.slice(
      section.indexOf(`id="status-${first.id}"`),
      section.indexOf("</li>", section.indexOf(`id="status-${first.id}"`)),
    );
    const lastItem = section.slice(
      section.indexOf(`id="status-${last.id}"`),
      section.indexOf("</li>", section.indexOf(`id="status-${last.id}"`)),
    );
    expect(firstItem).not.toContain('aria-label="Move Applied up"');
    expect(firstItem).toContain('aria-label="Move Applied down"');
    expect(lastItem).toContain('aria-label="Move Withdrawn up"');
    expect(lastItem).not.toContain('aria-label="Move Withdrawn down"');
  });

  it("adds, validates duplicates/length, renames, moves, archives and unarchives (criteria 16-19)", async () => {
    const { send, applicationRepo } = setup();
    const dup = await send("POST", "/admin/settings/statuses", { name: "  offer  " });
    expect(dup.status).toBe(400);
    expect(await dup.text()).toContain("name");

    const add = await send("POST", "/admin/settings/statuses", { name: "Offer call" });
    expect(add.status).toBe(200);
    expect(await add.text()).toContain("Offer call");

    const offer = applicationRepo.statuses.find((s) => s.name === "Offer");
    const applied = applicationRepo.statuses.find((s) => s.name === "Applied");
    if (!offer || !applied) throw new Error("missing statuses");

    expect(
      (await send("PUT", `/admin/settings/statuses/${offer.id}`, { name: "offer" })).status,
    ).toBe(200);
    expect(
      (await send("POST", `/admin/settings/statuses/${applied.id}/move`, { direction: "down" }))
        .status,
    ).toBe(200);
    expect((await send("POST", `/admin/settings/statuses/${offer.id}/archive`)).status).toBe(200);
    const archivedHtml = await (
      await send("POST", `/admin/settings/statuses/${offer.id}/unarchive`)
    ).text();
    expect(archivedHtml).toContain("offer");
    expect((await send("DELETE", `/admin/settings/statuses/${offer.id}`)).status).toBe(404);
  });
});

describe("admin settings timezone (S4)", () => {
  it("lists UTC first, includes Intl zones, preserves stored alias and keeps it on model save (criterion 22)", async () => {
    const { get, post, repo } = setup({ "admin.timezone": "Asia/Kolkata" });
    const html = await (await get()).text();
    const start = html.indexOf('id="admin.timezone"');
    const select = html.slice(start, html.indexOf("</select>", start));
    const options = [...select.matchAll(/<option value="([^"]+)"([^>]*)>/g)].map((m) => ({
      value: m[1] ?? "",
      selected: /\bselected\b/.test(m[2] ?? ""),
    }));
    expect(options[0]?.value).toBe("UTC");
    expect(options.some((o) => o.value === "Europe/Madrid")).toBe(true);
    expect(options.find((o) => o.value === "Asia/Kolkata")?.selected).toBe(true);

    const res = await post({
      "model.public": "vendor/new",
      "admin.timezone": "Asia/Kolkata",
    });
    expect(res.status).toBe(303);
    expect(repo.rows).toEqual({
      "model.public": "vendor/new",
      "admin.timezone": "Asia/Kolkata",
    });
  });

  it("saves a valid zone and rejects an invalid one without saving other keys (criterion 23)", async () => {
    const { post, repo } = setup();
    expect((await post({ "admin.timezone": "Europe/Madrid" })).status).toBe(303);
    expect(repo.rows["admin.timezone"]).toBe("Europe/Madrid");

    const bad = await post({
      "model.public": "should/not-save",
      "admin.timezone": "Mars/Olympus",
    });
    expect(bad.status).toBe(400);
    expect(await bad.text()).toContain("admin.timezone");
    expect(repo.rows).toEqual({ "admin.timezone": "Europe/Madrid" });
  });
});
