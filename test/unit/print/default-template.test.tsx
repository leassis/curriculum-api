import { describe, expect, it } from "vitest";
import { defaultTemplate } from "../../../src/print/default-template";
import type { PrintData, PrintItem } from "../../../src/print/template";

const printItem = (overrides: Partial<PrintItem>): PrintItem => ({
  kind: "experience",
  title: "",
  organisation: "",
  location: "",
  startYear: null,
  startMonth: null,
  endYear: null,
  endMonth: null,
  current: false,
  text: "",
  bullets: [],
  skills: [],
  level: "",
  ...overrides,
});

const printData = (overrides: Partial<PrintData> = {}): PrintData => ({
  fullName: "Ada Lovelace",
  header: [
    { key: "EMAIL", label: "Email", value: "ada@example.com" },
    { key: "CITY", label: "City", value: "London" },
  ],
  headline: "Backend engineer",
  summary: "Ten years building payment systems.",
  items: [],
  pageSize: "A4",
  empty: false,
  warnings: [],
  ...overrides,
});

const chrome = <div id="chrome">Chrome</div>;

async function render(data: PrintData, faviconUrl?: string): Promise<string> {
  return String(await defaultTemplate(faviconUrl)({ data, chrome }));
}

describe("default print template", () => {
  it("keeps the stylesheet, favicon, header and chrome first", async () => {
    const a4 = await render(printData(), "/favicon.ico");
    expect(a4).toContain("@page { size: A4; margin: 18mm 20mm 20mm 20mm;");
    expect(a4).toMatch(/h1 \{ font-size: 22pt;/);
    expect(a4).toContain('<link rel="icon" href="/favicon.ico"/>');
    expect(a4).toContain("<h1>Ada Lovelace</h1>");
    expect(a4).toContain('<p class="contact">ada@example.com · London</p>');
    expect(a4).toMatch(/<body>\s*<div id="chrome">Chrome<\/div>\s*<header>/);
    const letter = await render(printData({ pageSize: "Letter" }));
    expect(letter).toContain("@page { size: Letter; margin: 18mm 20mm 20mm 20mm;");
    expect(letter).not.toContain('rel="icon"');
  });

  it("puts the headline under the name", async () => {
    const html = await render(printData());
    expect(html).toMatch(
      /<header><h1>Ada Lovelace<\/h1><p class="headline">Backend engineer<\/p><p class="contact">/,
    );
    expect(html).not.toMatch(/<main>[\s\S]*Backend engineer/);
  });

  it("omits the headline element when the headline is empty", async () => {
    const html = await render(printData({ headline: "" }));
    expect(html).not.toContain('class="headline"');
  });

  it("joins contact values without labels", async () => {
    const html = await render(
      printData({
        header: [
          { key: "CITY", label: "City", value: "London" },
          { key: "EMAIL", label: "Email", value: "ada@example.com" },
          { key: "PHONE", label: "Phone", value: "+44 20 7946 0958" },
        ],
      }),
    );
    expect(html).toContain('<p class="contact">London · ada@example.com · +44 20 7946 0958</p>');
    expect(html).not.toMatch(/Email:|City:|Phone:/);
  });

  it("omits the contact line without fields", async () => {
    const html = await render(printData({ header: [] }));
    expect(html).not.toContain('class="contact"');
    expect(html).toContain("<h1>Ada Lovelace</h1>");
  });

  it("loads nothing from the network", async () => {
    const html = await render(printData({ items: [printItem({ title: "Engineer" })] }));
    expect(html).not.toMatch(/(?:src|href)="https?:/);
    expect(html).not.toMatch(/url\(\s*["']?https?:/);
    expect(html).not.toMatch(/@import/);
  });

  it("shows This resume is empty", async () => {
    const html = await render(printData({ empty: true, headline: "", summary: "" }));
    expect(html).toContain("<p>This resume is empty</p>");
    expect(html).toContain("<h1>Ada Lovelace</h1>");
    expect(html).not.toContain("<h2>");
  });

  it("groups items by kind with dates and text", async () => {
    const html = await render(
      printData({
        items: [
          printItem({
            kind: "education",
            title: "BSc",
            organisation: "State University",
            startYear: 2012,
            endYear: 2016,
          }),
          printItem({
            title: "Staff Engineer",
            organisation: "Globex",
            location: "Remote",
            startYear: 2020,
            startMonth: 1,
            current: true,
            text: "Led the team.\n\nShipped **fast**.",
            bullets: ["Cut latency by 40%", "Mentored *six* engineers"],
            skills: ["TypeScript", "Postgres"],
          }),
          printItem({ kind: "skill_group", title: "Backend", skills: ["Go", "Rust"] }),
          printItem({ kind: "language", title: "English", level: "Fluent" }),
        ],
      }),
    );
    const order = ["Experience", "Education", "Skills", "Languages"].map((s) =>
      html.indexOf(`<h2>${s}</h2>`),
    );
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).not.toContain("<h2>Projects</h2>");
    expect(html).not.toContain("<h2>Honours</h2>");
    expect(html).toContain(
      "<h3>Staff Engineer</h3><p><em>Globex · Remote · Jan 2020 – Present</em></p>",
    );
    expect(html).toContain("<h3>BSc</h3><p><em>State University · 2012 – 2016</em></p>");
    expect(html).toContain("<p>Led the team.</p><p>Shipped <strong>fast</strong>.</p>");
    expect(html).toContain(
      "<ul><li>Cut latency by 40%</li><li>Mentored <em>six</em> engineers</li></ul>",
    );
    expect(html).toContain("<p>Stack: TypeScript, Postgres</p>");
    expect(html).toContain("<h3>Backend</h3><p>Go, Rust</p>");
    expect(html).toContain('<h3 class="line">English <span class="level">Fluent</span></h3>');
    expect(html.indexOf("Backend engineer")).toBeLessThan(html.indexOf("<h2>Experience</h2>"));
    expect(html.indexOf("Ten years building")).toBeLessThan(html.indexOf("<h2>Experience</h2>"));
  });

  it("shows a language and its level on one line", async () => {
    const html = await render(
      printData({
        items: [
          printItem({ kind: "language", title: "English", level: "C1" }),
          printItem({ kind: "language", title: "Portuguese", level: "Native" }),
          printItem({ kind: "language", title: "Spanish", level: "" }),
        ],
      }),
    );
    expect(html).toContain('<h3 class="line">English <span class="level">C1</span></h3>');
    expect(html).toContain('<h3 class="line">Portuguese <span class="level">Native</span></h3>');
    expect(html).toContain('<h3 class="line">Spanish</h3>');
    expect(html).not.toContain("<em>C1</em>");
    expect(html).not.toContain("<em>Native</em>");
  });

  it("shows a certification and a course with their meta on one line", async () => {
    const html = await render(
      printData({
        items: [
          printItem({
            kind: "certification",
            title: "AWS SAA",
            organisation: "Amazon",
            startYear: 2023,
            current: true,
          }),
          printItem({ kind: "course", title: "Rust 101", organisation: "Udemy" }),
        ],
      }),
    );
    expect(html).toContain(
      '<h3 class="line">AWS SAA <span class="level">Amazon · 2023 – No expiry</span></h3>',
    );
    expect(html).toContain('<h3 class="line">Rust 101 <span class="level">Udemy</span></h3>');
  });

  it("leaves the details and bullets of a certification and a course out", async () => {
    const html = await render(
      printData({
        items: [
          printItem({
            kind: "certification",
            title: "AWS SAA",
            organisation: "Amazon",
            text: "Covers VPC design.",
            bullets: ["Scored 900"],
          }),
          printItem({
            kind: "course",
            title: "Rust 101",
            organisation: "Udemy",
            text: "Ownership and borrowing.",
            bullets: ["Built a CLI"],
          }),
        ],
      }),
    );
    expect(html).toContain('<h3 class="line">AWS SAA <span class="level">Amazon</span></h3>');
    expect(html).toContain('<h3 class="line">Rust 101 <span class="level">Udemy</span></h3>');
    expect(html).not.toContain("Covers VPC design.");
    expect(html).not.toContain("Scored 900");
    expect(html).not.toContain("Ownership and borrowing.");
    expect(html).not.toContain("Built a CLI");
  });
});
