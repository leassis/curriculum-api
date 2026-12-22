import { describe, expect, it } from "vitest";
import { decode, tags, voidTags } from "../../support/html";
import { resumeApp } from "../../support/resumes";

const JD = "Build backend APIs.";

describe("admin application timeline (S1)", () => {
  it("shows the Application section with active statuses, prefilled When and empty state (criterion 2)", async () => {
    const s = await resumeApp();
    await s.settingsRepo.set("admin.timezone", "Europe/Madrid");
    const offer = s.applicationRepo.statuses.find((st) => st.name === "Offer");
    if (!offer) throw new Error("missing Offer");
    offer.archivedAt = new Date("2026-12-01T00:00:00Z");
    const resume = await s.resumes.create({ title: "Backend at Acme", jobDescription: JD });

    const res = await s.get(`/admin/resumes/${resume.id}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('id="application-section"');
    expect(html).toContain(">Application<");
    const select = html.slice(html.indexOf('id="application-status"'), html.indexOf("</select>"));
    const optionNames = tags(select, "option").map((o) => o.text);
    expect(optionNames).toEqual([
      "Applied",
      "Interview scheduled",
      "Technical interview",
      "Rejected",
      "Withdrawn",
    ]);
    const when = voidTags(html, "input").find((i) => i.attrs.id === "application-when");
    expect(when?.attrs.type).toBe("datetime-local");
    expect(when?.attrs.value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(html).toContain('name="comment"');
    expect(html).toContain("Add update");
    expect(html).toContain("No application updates yet.");
  });

  it("creates an update, formats time in timezone, keeps line breaks and updates list Status column (criteria 3, 8)", async () => {
    const s = await resumeApp();
    await s.settingsRepo.set("admin.timezone", "Europe/Madrid");
    const withUpdate = await s.resumes.create({ title: "With status", jobDescription: JD });
    await s.resumes.create({ title: "No status", jobDescription: JD });
    const applied = s.applicationRepo.statuses.find((st) => st.name === "Applied");
    if (!applied) throw new Error("missing Applied");

    const post = await s.post(`/admin/resumes/${withUpdate.id}/application`, {
      statusId: applied.id,
      occurredAt: "2026-12-23T00:30",
      comment: "Sent CV\nAsked about remote",
    });
    expect(post.status).toBe(200);
    const fragment = await post.text();
    expect(fragment).toContain("Applied");
    expect(fragment).toContain("2026-12-23 00:30");
    expect(decode(fragment)).toContain("Sent CV\nAsked about remote");
    expect(fragment).toContain("white-space: pre-wrap");
    expect(fragment).not.toContain("No application updates yet.");
    expect(fragment.indexOf('class="application-timeline"')).toBeLessThan(
      fragment.indexOf("<form"),
    );

    const listHtml = await (await s.get("/admin/resumes")).text();
    const headers = tags(tags(listHtml, "thead")[0]?.html ?? "", "th").map((th) => th.text);
    expect(headers).toContain("Status");
    const statusIdx = headers.indexOf("Status");
    const bodyRows = tags(tags(listHtml, "tbody")[0]?.html ?? "", "tr");
    const rowFor = (title: string) => {
      const row = bodyRows.find((r) => r.text.includes(title));
      return tags(row?.html ?? "", "td")[statusIdx]?.text ?? "";
    };
    expect(rowFor("With status")).toContain("Applied");
    expect(rowFor("With status")).toContain("2026-12-23");
    expect(rowFor("No status")).toContain("—");
  });

  it("answers 400 naming the invalid field and keeps entered values (criteria 4, 5, 6)", async () => {
    const s = await resumeApp();
    const resume = await s.resumes.create({ title: "Backend", jobDescription: JD });
    const res = await s.post(`/admin/resumes/${resume.id}/application`, {
      statusId: "missing",
      occurredAt: "2027-02-30T10:00",
      comment: "Keep me",
    });
    expect(res.status).toBe(400);
    const html = await res.text();
    expect(html).toContain("statusId");
    expect(html).toContain("Keep me");
    expect(html).toContain('value="2027-02-30T10:00"');
    expect(s.applicationRepo.updates).toHaveLength(0);
  });
});

describe("admin application timeline (S2)", () => {
  it("loads edit form with archived own status, saves, cancels, and asks confirm on delete (criteria 11-13)", async () => {
    const s = await resumeApp();
    await s.settingsRepo.set("admin.timezone", "Europe/Madrid");
    const resume = await s.resumes.create({ title: "Backend", jobDescription: JD });
    const applied = s.applicationRepo.statuses.find((st) => st.name === "Applied");
    const offer = s.applicationRepo.statuses.find((st) => st.name === "Offer");
    const rejected = s.applicationRepo.statuses.find((st) => st.name === "Rejected");
    if (!applied || !offer || !rejected) throw new Error("missing statuses");

    const [created] = await s.applications.add(resume.id, {
      statusId: offer.id,
      occurredAt: "2026-12-23T00:30",
      comment: "Initial note",
    });
    if (!created) throw new Error("missing entry");
    offer.archivedAt = new Date("2026-12-24T00:00:00Z");
    rejected.archivedAt = new Date("2026-12-24T00:00:00Z");

    const sectionHtml = await (await s.get(`/admin/resumes/${resume.id}/application`)).text();
    expect(sectionHtml).toContain('hx-confirm="Delete this update?"');
    expect(sectionHtml).toContain("Offer");
    expect(sectionHtml).not.toContain("Offer (archived)");

    const editRes = await s.get(`/admin/resumes/${resume.id}/application/${created.id}/edit`);
    expect(editRes.status).toBe(200);
    const editHtml = await editRes.text();
    expect(editHtml).toContain("Offer (archived)");
    expect(editHtml).not.toContain("Rejected (archived)");
    expect(editHtml).toContain('value="2026-12-23T00:30"');
    expect(editHtml).toContain("Initial note");
    expect(editHtml).toContain("Save");
    expect(editHtml).toContain("Cancel");

    const badPut = await s.put(`/admin/resumes/${resume.id}/application/${created.id}`, {
      statusId: rejected.id,
      occurredAt: "2026-12-23T00:30",
      comment: "Bad status",
    });
    expect(badPut.status).toBe(400);
    const badHtml = await badPut.text();
    expect(badHtml).toContain("statusId");
    expect(badHtml).toContain("Offer (archived)");

    const okPut = await s.put(`/admin/resumes/${resume.id}/application/${created.id}`, {
      statusId: applied.id,
      occurredAt: "2026-12-24T09:15",
      comment: "Changed note",
    });
    expect(okPut.status).toBe(200);
    const updatedHtml = await okPut.text();
    expect(updatedHtml).toContain("Applied");
    expect(updatedHtml).toContain("2026-12-24 09:15");
    expect(updatedHtml).toContain("Changed note");

    const delRes = await s.del(`/admin/resumes/${resume.id}/application/${created.id}`);
    expect(delRes.status).toBe(200);
    expect(await delRes.text()).toContain("No application updates yet.");
  });

  it("answers 404 for edit, save and delete on an update belonging to another resume (criterion 14)", async () => {
    const s = await resumeApp();
    const r1 = await s.resumes.create({ title: "One", jobDescription: JD });
    const r2 = await s.resumes.create({ title: "Two", jobDescription: JD });
    const applied = s.applicationRepo.statuses.find((st) => st.name === "Applied");
    if (!applied) throw new Error("missing Applied");
    const [entry] = await s.applications.add(r1.id, {
      statusId: applied.id,
      occurredAt: "2026-12-23T00:30",
    });
    if (!entry) throw new Error("missing entry");

    expect((await s.get(`/admin/resumes/${r2.id}/application/${entry.id}/edit`)).status).toBe(404);
    expect(
      (
        await s.put(`/admin/resumes/${r2.id}/application/${entry.id}`, {
          statusId: applied.id,
          occurredAt: "2026-12-24T00:30",
        })
      ).status,
    ).toBe(404);
    expect((await s.del(`/admin/resumes/${r2.id}/application/${entry.id}`)).status).toBe(404);
    expect(s.applicationRepo.updates).toHaveLength(1);
  });

  it("shows a link to Settings and no Add update button when no status is active (criterion 21)", async () => {
    const s = await resumeApp();
    for (const status of s.applicationRepo.statuses) {
      status.archivedAt = new Date("2026-12-01T00:00:00Z");
    }
    const resume = await s.resumes.create({ title: "Backend", jobDescription: JD });
    const html = await (await s.get(`/admin/resumes/${resume.id}`)).text();
    expect(html).toContain("No active statuses. Add one in ");
    expect(html).toContain('href="/admin/settings"');
    expect(html).not.toContain("Add update");
  });
});
