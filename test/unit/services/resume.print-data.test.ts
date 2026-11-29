import { describe, expect, it } from "vitest";
import type { PrintItem } from "../../../src/print/template";
import type { CareerItem } from "../../../src/services/career/item";
import { item, sampleDocumentV2, sampleLibrary } from "../../support/career";
import { FULL_NAME, resumeSetup } from "../../support/resumes";

const draft = { title: "Backend / Acme", jobDescription: "jd" };

const withoutIds = (
  items: (CareerItem & { sourceId?: string | null; earlyCareer?: boolean })[],
): PrintItem[] =>
  items.map(({ id: _id, sourceId: _sourceId, earlyCareer, ...rest }) => ({
    ...rest,
    earlyCareer: earlyCareer === true,
  }));

async function stored(structured: unknown) {
  const setup = await resumeSetup();
  const { id } = await setup.resumes.create(draft);
  await setup.repo.update(id, { structured });
  return { ...setup, id };
}

describe("resume print data", () => {
  it("returns the resume document in stored order without ids", async () => {
    const doc = sampleDocumentV2();
    const { resumes, id } = await stored(doc);
    const data = await resumes.printData(id);
    expect(data.headline).toBe(doc.headline);
    expect(data.summary).toBe(doc.summary);
    expect(data.items).toStrictEqual(withoutIds(doc.items));
    expect(data.items.map((i) => i.title)).toEqual(doc.items.map((i) => i.title));
    for (const printed of data.items) {
      expect(printed).not.toHaveProperty("id");
      expect(printed).not.toHaveProperty("sourceId");
    }
    expect(data.pageSize).toBe("A4");
    expect(data.fullName).toBe(FULL_NAME);
  });

  it("tells a resume from the profile and marks early career items", async () => {
    const doc = sampleDocumentV2();
    const [first, second] = doc.items;
    if (!first || !second) throw new Error("sample changed");
    first.earlyCareer = true;
    const { resumes, id } = await stored(doc);
    const data = await resumes.printData(id);
    expect(data.document).toBe("resume");
    expect(data.items.map((i) => i.earlyCareer)).toEqual(doc.items.map((i) => i === first));
    // the existing fields are all still there
    expect(data.items[1]).toStrictEqual(withoutIds([second])[0]);
    const profile = await resumes.profilePrintData();
    expect(profile.document).toBe("profile");
    expect(profile.items.length).toBeGreaterThan(0);
    expect(profile.items.every((i) => i.earlyCareer === false)).toBe(true);
    for (const key of [
      "fullName",
      "header",
      "headline",
      "summary",
      "pageSize",
      "empty",
      "warnings",
    ]) {
      expect(profile).toHaveProperty(key);
      expect(data).toHaveProperty(key);
    }
  });

  it("keeps courses as kind course", async () => {
    const { resumes, id } = await stored(sampleDocumentV2());
    const data = await resumes.printData(id);
    expect(data.items.filter((i) => i.kind === "course").map((i) => i.title)).toEqual([
      "Distributed Systems",
    ]);
  });

  it("returns the profile headline, summary and library items", async () => {
    const { resumes, profile } = await resumeSetup();
    const data = await resumes.profilePrintData();
    const { headline, summary } = await profile.get();
    expect(data.headline).toBe(headline);
    expect(data.summary).toBe(summary);
    expect(data.headline).not.toBe("");
    expect(data.items).toStrictEqual(withoutIds(sampleLibrary().items));
    expect(data.empty).toBe(false);
    expect(data.fullName).toBe(FULL_NAME);
  });

  it("marks a resume with no content as empty", async () => {
    const blank = { version: 2, headline: "", summary: "", items: [] };
    for (const structured of [null, blank]) {
      const { resumes, id } = await stored(structured);
      const data = await resumes.printData(id);
      expect(data.empty).toBe(true);
      expect(data.headline).toBe("");
      expect(data.summary).toBe("");
      expect(data.items).toEqual([]);
    }
    const { resumes, id } = await stored({ ...blank, headline: "Engineer" });
    expect((await resumes.printData(id)).empty).toBe(false);
    const withItem = await stored({ ...blank, items: [{ ...item("honour"), sourceId: null }] });
    expect((await withItem.resumes.printData(withItem.id)).empty).toBe(false);
  });

  it("carries no body html or markdown", async () => {
    const { resumes, id } = await stored(sampleDocumentV2());
    for (const data of [await resumes.printData(id), await resumes.profilePrintData()]) {
      expect(data).not.toHaveProperty("bodyHtml");
      expect(data).not.toHaveProperty("body");
      const json = JSON.stringify(data);
      expect(json).not.toContain("<h2>");
      expect(json).not.toContain("<p>");
      expect(json).not.toContain("## Experience");
      expect(json).not.toContain("### Staff Engineer");
    }
  });

  it("builds the header with key, label and value from the print fields", async () => {
    const { resumes, repo, addField, id } = await stored(sampleDocumentV2());
    expect(repo.rows).toHaveLength(1);
    await addField("PHONE", "Phone", "+44 20 7946 0958", 2);
    await addField("EMAIL", "Email", "ada@example.com", 1);
    await addField("CITY", "City", "London", 3);
    expect((await resumes.printData(id)).header).toStrictEqual([
      { key: "EMAIL", label: "Email", value: "ada@example.com" },
      { key: "PHONE", label: "Phone", value: "+44 20 7946 0958" },
      { key: "CITY", label: "City", value: "London" },
    ]);
    await resumes.updateOptions(id, ["CITY", "EMAIL"]);
    expect((await resumes.printData(id)).header).toStrictEqual([
      { key: "EMAIL", label: "Email", value: "ada@example.com" },
      { key: "CITY", label: "City", value: "London" },
    ]);
    expect((await resumes.profilePrintData()).header.map((h) => h.key)).toEqual([
      "EMAIL",
      "PHONE",
      "CITY",
    ]);
  });

  it("warns about a personal info value in any printed field", async () => {
    const { printed, doc, experience } = await warnings();
    expect(await printed(doc({ headline: "Mail ada@example.com" }))).toEqual(["Email"]);
    expect(await printed(doc({ summary: "Call +44 20 7946 0958 now" }))).toEqual(["Phone"]);
    expect(await printed(doc({ items: [experience({ text: "Based in London" })] }))).toEqual([
      "City",
    ]);
    expect(
      await printed(doc({ items: [experience({ bullets: ["See ada.example.org"] })] })),
    ).toEqual(["Website"]);
    expect(await printed(doc({ headline: "Clean", summary: "Clean too" }))).toEqual([]);
  });

  it("warns about a personal info value in item meta and skills", async () => {
    const { printed, doc, experience } = await warnings();
    expect(await printed(doc({ items: [experience({ title: "ada@example.com" })] }))).toEqual([
      "Email",
    ]);
    expect(
      await printed(doc({ items: [experience({ organisation: "Call +44 20 7946 0958" })] })),
    ).toEqual(["Phone"]);
    expect(await printed(doc({ items: [experience({ location: "London" })] }))).toEqual(["City"]);
    const language = { ...item("language", { level: "ada.example.org" }), sourceId: null };
    expect(await printed(doc({ items: [language] }))).toEqual(["Website"]);
    expect(await printed(doc({ items: [experience({ skills: ["ada@example.com"] })] }))).toEqual([
      "Email",
    ]);
  });
});

async function warnings() {
  const setup = await resumeSetup();
  const { id } = await setup.resumes.create(draft);
  await setup.addField("EMAIL", "Email", "ada@example.com", 1);
  await setup.addField("PHONE", "Phone", "+44 20 7946 0958", 2);
  await setup.addField("CITY", "City", "London", 3);
  await setup.addField("SITE", "Website", "ada.example.org", 4);
  const base = { version: 2, headline: "", summary: "", items: [] as unknown[] };
  const doc = (overrides: Record<string, unknown>) => ({ ...base, ...overrides });
  const printed = async (structured: unknown) => {
    await setup.repo.update(id, { structured });
    return (await setup.resumes.printData(id)).warnings;
  };
  const experience = (over: Partial<CareerItem>) => ({
    ...item("experience", over),
    sourceId: null,
  });
  return { printed, doc, experience };
}
