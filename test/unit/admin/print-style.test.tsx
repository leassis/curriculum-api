import { describe, expect, it } from "vitest";
import { printCss as buildCss } from "../../../src/print/style";
import { resumeApp } from "../../support/resumes";

async function printCss() {
  const { get } = await withResume();
  const html = await (await get("/admin/profile/print")).text();
  return { html, css: html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? "" };
}

async function withResume() {
  const setup = await resumeApp();
  const { id } = await setup.resumes.create({ title: "Backend", jobDescription: "jd" });
  return { ...setup, id };
}

/** The declarations of every top-level rule whose selector is exactly `selector`, joined. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?:^|\\n)${escaped} \\{([^}]*)\\}`, "g");
  return [...css.matchAll(re)].map((m) => m[1]).join(" ");
}

describe("admin print style", () => {
  it("declares Carlito from woff2 data URIs", async () => {
    const { css } = await printCss();
    const faces = css.match(/@font-face \{[^}]*\}/g) ?? [];
    for (const weight of [400, 700]) {
      for (const style of ["normal", "italic"]) {
        const match = faces.filter(
          (f) =>
            f.includes("font-family: Carlito") &&
            f.includes(`font-weight: ${weight}`) &&
            f.includes(`font-style: ${style}`),
        );
        expect(match.length, `${weight} ${style}`).toBeGreaterThan(0);
        for (const face of match) {
          expect(face).toMatch(/src: url\(data:font\/woff2;base64,[A-Za-z0-9+/=]+\)/);
        }
      }
    }
  });

  it("sets Carlito 10.5pt with line height 1.3", async () => {
    const { css } = await printCss();
    const body = rule(css, "body");
    expect(body).toContain("font-family: Carlito, Calibri, Arial, sans-serif");
    expect(body).toContain("font-size: 10.5pt");
    expect(body).toContain("line-height: 1.3;");
    expect(body).toContain("color: #1a1a1a;");
  });

  it("styles the name left-aligned at 22pt", async () => {
    const { css } = await printCss();
    const h1 = rule(css, "h1");
    expect(h1).toContain("font-size: 22pt");
    expect(h1).toContain("font-weight: bold");
    expect(h1).toContain("color: #1a1a1a");
    expect(h1).toContain("text-align: left");
    expect(h1).not.toContain("center");
  });

  it("closes the header with a navy rule", async () => {
    const { css } = await printCss();
    expect(rule(css, "header")).toContain("border-bottom: 1px solid #1f3a5f");
    const headline = rule(css, "header .headline");
    expect(headline).toContain("font-size: 12pt");
    expect(headline).toContain("color: #1f3a5f");
    const contact = rule(css, "header .contact");
    expect(contact).toContain("font-size: 10pt");
    expect(contact).toContain("color: #555555");
  });

  it("styles h2 in navy title case", async () => {
    const { css } = await printCss();
    const h2 = rule(css, "h2");
    for (const d of [
      "font-size: 13pt",
      "font-weight: bold",
      "color: #1f3a5f",
      "text-align: left",
    ]) {
      expect(h2).toContain(d);
    }
    expect(h2).not.toContain("text-transform");
    const h3 = rule(css, "h3");
    for (const d of ["font-size: 11pt", "font-weight: bold", "text-align: left"]) {
      expect(h3).toContain(d);
    }
    const meta = rule(css, "p.meta");
    expect(meta).toContain("font-style: italic");
    expect(meta).toContain("color: #555555");
    expect(rule(css, "p.stack")).toContain("color: #555555");
  });

  it("indents bullets 12pt as a disc list", async () => {
    const { css } = await printCss();
    expect(rule(css, "ul, ol")).toContain("padding-left: 12pt");
    expect(rule(css, "ul")).toContain("list-style: disc");
  });

  it("lets a list break between bullets but keeps a bullet whole", async () => {
    const { css } = await printCss();
    expect(rule(css, "ul, ol")).toContain("break-inside: auto");
    expect(rule(css, "p, li, ul, ol, table, tr, blockquote, pre, img")).toContain(
      "break-inside: avoid",
    );
    expect(css.lastIndexOf("ul, ol { break-inside: auto; }")).toBeGreaterThan(
      css.indexOf("p, li, ul, ol, table, tr, blockquote, pre, img { break-inside: avoid; }"),
    );
  });

  it("prints the name and page number in the footer", () => {
    const css = buildCss("A4", "Ada Lovelace");
    expect(css).toMatch(
      /@bottom-right \{ content: "Ada Lovelace · " counter\(page\);[^}]*font-size: 8pt;[^}]*color: #777777;/,
    );
  });

  it("prints only the page number without a name", () => {
    const css = buildCss("A4", "");
    expect(css).toMatch(/@bottom-right \{ content: counter\(page\);/);
    expect(css).not.toContain(" · ");
  });

  it("cannot be broken out of by a name", () => {
    const css = buildCss("A4", 'Ada "</style><script>');
    expect(css).not.toContain("</style>");
    expect(css).toContain('\\"');
  });

  it("keeps a name with any line break inside the footer string", () => {
    for (const lineBreak of ["\r", "\n", "\f", "\r\n"]) {
      const css = buildCss("A4", `x${lineBreak}y; } body{display:none} /*`);
      const footer = css.match(/@bottom-right \{ content: (.*?); font-family/)?.[1] ?? "";
      expect(footer, JSON.stringify(lineBreak)).toMatch(/^"[^"\r\n\f]*" counter\(page\)$/);
      expect(css).not.toMatch(/\n\s*body\{display:none\}/);
    }
  });

  it("keeps the page margins for A4 and Letter", async () => {
    const { get, id, settingsRepo } = await withResume();
    const pages = ["/admin/profile/print", `/admin/resumes/${id}/print`];
    for (const size of ["A4", "Letter"]) {
      settingsRepo.rows["print.pageSize"] = size;
      for (const url of pages) {
        expect(await (await get(url)).text()).toContain(
          `@page { size: ${size}; margin: 18mm 20mm 20mm 20mm;`,
        );
      }
    }
  });

  it("sets the page size from the setting", async () => {
    const { get, settingsRepo } = await withResume();
    const size = async () =>
      (await (await get("/admin/profile/print")).text()).match(/@page \{ size: (\w+);/)?.[1];
    expect(await size()).toBe("A4");
    settingsRepo.rows["print.pageSize"] = "Letter";
    expect(await size()).toBe("Letter");
  });

  it("keeps headings with the content after them", async () => {
    const { css } = await printCss();
    expect(rule(css, "h1, h2, h3, h4, h5, h6")).toContain("break-after: avoid");
    const date = rule(css, "h3 + p.meta");
    expect(date).toContain("break-before: avoid");
    expect(date).toContain("break-after: avoid");
  });

  it("never splits a block and keeps three lines at page edges", async () => {
    const { css } = await printCss();
    const blocks = rule(css, "p, li, ul, ol, table, tr, blockquote, pre, img");
    expect(blocks).toContain("break-inside: avoid");
    const paragraph = rule(css, "p");
    expect(paragraph).toContain("orphans: 3");
    expect(paragraph).toContain("widows: 3");
  });

  it("asks the browser to print colours exactly", async () => {
    const { css } = await printCss();
    const body = rule(css, "body");
    expect(body).toContain("print-color-adjust: exact");
    expect(body).toContain("-webkit-print-color-adjust: exact");
  });
});

describe("admin print toolbar", () => {
  it("links back to the resume editor and to the profile page", async () => {
    const { get, id } = await withResume();
    const resume = await (await get(`/admin/resumes/${id}/print`)).text();
    expect(resume).toContain(`<a id="print-back" href="/admin/resumes/${id}">Back to resume</a>`);
    const profile = await (await get("/admin/profile/print")).text();
    expect(profile).toContain('<a id="print-back" href="/admin/profile">Back to profile</a>');
  });

  it("tells the owner to turn off headers and footers", async () => {
    const { get } = await withResume();
    const html = await (await get("/admin/profile/print")).text();
    expect(html).toContain("turn off Headers and footers");
  });

  it("hides the link and the tip in print", async () => {
    const { get, id } = await withResume();
    const html = await (await get(`/admin/resumes/${id}/print`)).text();
    expect(html).toMatch(/<p class="screen-only">\s*<a id="print-back"[^>]*>[^<]*<\/a>[^<]*Tip:/);
    expect(html).toMatch(/@media print \{\s*\.screen-only \{ display: none !important; \}/);
    expect(html).toContain('src="/admin/print/print.js"');
    expect(html).not.toMatch(/<script>|onclick=/i);
  });
});
