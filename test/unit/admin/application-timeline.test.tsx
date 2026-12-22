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
