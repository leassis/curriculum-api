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
  earlyCareer: false,
  ...overrides,
});

const printData = (overrides: Partial<PrintData> = {}): PrintData => ({
  document: "profile",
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
    expect(html).toMatch(/\nheader \.headline \{[^}]*font-size: 12pt;[^}]*color: #1f3a5f/);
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
    expect(html).toMatch(/\nheader \.contact \{[^}]*font-size: 10pt;[^}]*color: #555555/);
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

  it("heads the summary with Professional Summary", async () => {
    const html = await render(printData());
    expect(html).toContain(
      "<h2>Professional Summary</h2><p>Ten years building payment systems.</p>",
    );
  });

  it("omits Professional Summary without a summary", async () => {
    const html = await render(printData({ summary: "" }));
    expect(html).not.toContain("Professional Summary");
  });

  it("groups items by kind in the section order", async () => {
    const html = await render(
      printData({
        items: [
          printItem({ kind: "education", title: "BSc" }),
          printItem({ title: "Staff Engineer" }),
          printItem({ kind: "skill_group", title: "Backend", skills: ["Go", "Rust"] }),
          printItem({ kind: "language", title: "English", level: "Fluent" }),
        ],
      }),
    );
    const order = ["Professional Summary", "Experience", "Education", "Skills", "Languages"].map(
      (s) => html.indexOf(`<h2>${s}</h2>`),
    );
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).not.toContain("<h2>Projects</h2>");
    expect(html).not.toContain("<h2>Honours</h2>");
  });

  it("shows title, meta line, text and bullets of an experience", async () => {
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
          }),
        ],
      }),
    );
    expect(html).toContain(
      '<h3>Staff Engineer</h3><p class="meta">Globex · Remote · Jan 2020 – Present</p>' +
        "<p>Led the team.</p><p>Shipped <strong>fast</strong>.</p>" +
        "<ul><li>Cut latency by 40%</li><li>Mentored <em>six</em> engineers</li></ul>",
    );
    expect(html).toContain('<h3>BSc</h3><p class="meta">State University · 2012 – 2016</p>');
  });

  it("shows a certification with meta line and text and a course with meta line only", async () => {
    const html = await render(
      printData({
        items: [
          printItem({
            kind: "certification",
            title: "AWS SAA",
            organisation: "Amazon",
            startYear: 2023,
            current: true,
            text: "Covers VPC design.",
            bullets: ["Scored 900"],
          }),
          printItem({
            kind: "course",
            title: "Rust 101",
            organisation: "Udemy",
            text: "Ownership and borrowing.",
          }),
        ],
      }),
    );
    expect(html).toContain(
      '<h3>AWS SAA</h3><p class="meta">Amazon · 2023 – No expiry</p><p>Covers VPC design.</p>',
    );
    expect(html).toContain('<h3>Rust 101</h3><p class="meta">Udemy</p>');
    expect(html).not.toContain("Ownership and borrowing.");
    expect(html).not.toContain("Scored 900");
    expect(html).not.toContain("<ul><li>");
  });

  it("renders bold inside bullets", async () => {
    const html = await render(
      printData({ items: [printItem({ title: "Eng", bullets: ["Cut **p99** latency"] })] }),
    );
    expect(html).toContain("<ul><li>Cut <strong>p99</strong> latency</li></ul>");
  });

  it("shows the stack line with a bold label", async () => {
    const html = await render(
      printData({
        items: [
          printItem({ title: "Eng", skills: ["TypeScript", "Postgres"] }),
          printItem({ kind: "project", title: "CLI", skills: ["Rust"] }),
          printItem({ title: "No stack" }),
        ],
      }),
    );
    expect(html).toContain('<p class="stack"><strong>Stack:</strong> TypeScript, Postgres</p>');
    expect(html).toMatch(/\np\.stack \{[^}]*color: #555555/);
    expect(html).toContain('<p class="stack"><strong>Stack:</strong> Rust</p>');
    expect(html.match(/class="stack"/g)).toHaveLength(2);
  });

  it("shows a skill group on one line", async () => {
    const html = await render(
      printData({
        items: [printItem({ kind: "skill_group", title: "Backend", skills: ["Go", "Rust"] })],
      }),
    );
    expect(html).toContain("<p><strong>Backend:</strong> Go, Rust</p>");
  });

  it("shows a language with its level", async () => {
    const html = await render(
      printData({
        items: [
          printItem({ kind: "language", title: "English", level: "C1" }),
          printItem({ kind: "language", title: "Portuguese", level: "Native" }),
        ],
      }),
    );
    expect(html).toContain("<p><strong>English:</strong> C1</p>");
    expect(html).toContain("<p><strong>Portuguese:</strong> Native</p>");
  });

  it("shows a language without a level", async () => {
    const html = await render(
      printData({ items: [printItem({ kind: "language", title: "Spanish", level: "" })] }),
    );
    expect(html).toContain("<p><strong>Spanish</strong></p>");
    expect(html).not.toContain("Spanish:");
  });

  describe("resume layout", () => {
    const resume = (items: PrintItem[]) => printData({ document: "resume", items });
    const crefisa = printItem({
      title: "Software Engineer",
      organisation: "Crefisa S/A",
      location: "São Paulo",
      startYear: 2003,
      endYear: 2007,
      bullets: ["Built **CrefisaNet**", "Second"],
      earlyCareer: true,
    });
    const uol = printItem({ title: "Tech Lead", organisation: "UOL", bullets: ["Led"] });

    it("leaves early career roles out of Experience on a resume", async () => {
      const html = await render(resume([uol, crefisa]));
      const experience = html.slice(
        html.indexOf("<h2>Experience</h2>"),
        html.indexOf("<h2>Early Career</h2>"),
      );
      expect(experience).toContain("<h3>Tech Lead</h3>");
      expect(experience).not.toContain("Software Engineer");
      const early = html.slice(html.indexOf("<h2>Early Career</h2>"));
      expect(early).toContain(
        "<ul><li><strong>Software Engineer</strong>, Crefisa S/A, São Paulo (2003 – 2007): Built <strong>CrefisaNet</strong></li></ul>",
      );
      expect(early).not.toContain("Second");
      expect(early).not.toContain("<h3>Software Engineer</h3>");
    });

    it("prints no Early Career heading without early career items", async () => {
      const html = await render(resume([uol]));
      expect(html).not.toContain("Early Career");
      expect(html).toContain("<h2>Experience</h2>");
    });

    it("prints Stack lines on a resume", async () => {
      const html = await render(
        resume([printItem({ title: "Eng", skills: ["TypeScript", "Go"] })]),
      );
      expect(html).toContain('<p class="stack"><strong>Stack:</strong> TypeScript, Go</p>');
    });

    it("prints education and certification as one section", async () => {
      const html = await render(
        resume([
          printItem({
            kind: "certification",
            title: "Sun Certified Java Programmer",
            organisation: "Sun Microsystems",
            startYear: 2008,
          }),
          printItem({
            kind: "education",
            title: "BSc",
            organisation: "Ibirapuera",
            startYear: 2001,
            endYear: 2004,
          }),
        ]),
      );
      expect(html).toContain(
        "<h2>Education &amp; Certification</h2><ul>" +
          "<li><strong>BSc</strong>, Ibirapuera (2001 – 2004)</li>" +
          "<li><strong>Sun Certified Java Programmer</strong>, Sun Microsystems (2008)</li></ul>",
      );
      expect(html).not.toContain("<h2>Education</h2>");
      expect(html).not.toContain("<h2>Certifications</h2>");
    });

    it("prints no Education & Certification heading without those items", async () => {
      const html = await render(resume([uol]));
      expect(html).not.toContain("Education");
      expect(html).not.toContain("Certification");
    });

    it("prints languages on one bulleted line", async () => {
      const html = await render(
        resume([
          printItem({ kind: "language", title: "English", level: "C1" }),
          printItem({ kind: "language", title: "Dutch" }),
        ]),
      );
      expect(html).toContain("<h2>Languages</h2><ul><li>English (C1) · Dutch</li></ul>");
    });

    it("prints courses in their own Courses section on a resume", async () => {
      const html = await render(
        resume([
          printItem({ kind: "education", title: "BSc", organisation: "Uni" }),
          printItem({ kind: "course", title: "Rust 101", organisation: "Udemy" }),
        ]),
      );
      const education = html.slice(
        html.indexOf("<h2>Education &amp; Certification</h2>"),
        html.indexOf("<h2>Courses</h2>"),
      );
      expect(education).toContain("BSc");
      expect(education).not.toContain("Rust 101");
      expect(html).toContain('<h2>Courses</h2><h3>Rust 101</h3><p class="meta">Udemy</p>');
    });
  });

  it("prints the profile sections as before", async () => {
    const html = await render(
      printData({
        document: "profile",
        items: [
          printItem({ title: "Old role", earlyCareer: true, bullets: ["B"] }),
          printItem({ kind: "education", title: "BSc", organisation: "Uni", startYear: 2001 }),
          printItem({ kind: "certification", title: "AWS", organisation: "Amazon" }),
          printItem({ kind: "course", title: "Rust 101", organisation: "Udemy" }),
          printItem({ kind: "language", title: "English", level: "C1" }),
        ],
      }),
    );
    for (const heading of ["Experience", "Education", "Certifications", "Courses", "Languages"]) {
      expect(html).toContain(`<h2>${heading}</h2>`);
    }
    expect(html).not.toContain("Early Career");
    expect(html).not.toContain("Education &amp; Certification");
    expect(html).toContain("<h3>Old role</h3>");
    expect(html).toContain('<h3>BSc</h3><p class="meta">Uni · 2001</p>');
    expect(html).toContain("<p><strong>English:</strong> C1</p>");
    expect(html).toContain('<h3>AWS</h3><p class="meta">Amazon</p>');
    expect(html).toContain('<h3>Rust 101</h3><p class="meta">Udemy</p>');
    expect(html).toContain("<h2>Certifications</h2><h3>AWS</h3>");
    expect(html).toContain("<h2>Courses</h2><h3>Rust 101</h3>");
  });
});
