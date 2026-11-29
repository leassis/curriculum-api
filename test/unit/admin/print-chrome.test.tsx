import { describe, expect, it } from "vitest";
import { printChrome } from "../../../src/admin/print/chrome";
import { printCss } from "../../../src/print/style";

const back = { href: "/admin/resumes/1", label: "Back to resume" };
const render = (warnings: string[] = [], basePath = "", target: number | null = null) =>
  String(printChrome({ basePath, back, warnings, target }));

describe("print chrome", () => {
  it("holds the button, back link, tip and script", () => {
    const html = render([], "/api");
    expect(html).toMatch(
      /<button id="print-button" type="button">\s*Print \/ Save as PDF\s*<\/button>/,
    );
    expect(html).toContain('<a id="print-back" href="/admin/resumes/1">Back to resume</a>');
    expect(html).toContain(
      "Tip: in the print dialog turn off Headers and footers so the browser adds no URL or date.",
    );
    expect(html).toMatch(/<script [^>]*src="\/api\/admin\/print\/print\.js"[^>]*>/);
  });

  it("shows the warnings banner only when there are warnings", () => {
    expect(render()).not.toContain("banner");
    expect(render()).not.toContain('role="alert"');
    const html = render(["Email", "Phone"]);
    expect(html).toMatch(/<div class="screen-only banner" role="alert">/);
    expect(html).toContain("Warning: your Email, Phone appears in the body.");
    expect(html.indexOf("banner")).toBeLessThan(html.indexOf("print-button"));
  });

  it("hides everything screen-only in print", () => {
    expect(printCss("A4")).toMatch(
      /@media print \{\s*\.screen-only \{ display: none !important; \}/,
    );
  });

  it("marks every element screen-only", () => {
    for (const html of [render(), render(["Email"])]) {
      const tags = [...html.matchAll(/<(div|p|button|a|script)\b([^>]*)>/g)];
      const withClass = tags.filter(([, name]) => name !== "button" && name !== "a");
      expect(withClass.length).toBeGreaterThanOrEqual(3);
      for (const [, name, attrs] of withClass) {
        expect(attrs, `<${name}>`).toMatch(/class="[^"]*\bscreen-only\b[^"]*"/);
      }
      // The button and the link sit inside a screen-only paragraph.
      expect(html).toMatch(/<p class="screen-only">\s*<button/);
      expect(html).toMatch(/<p class="screen-only">\s*<a id="print-back"/);
    }
  });

  it("keeps the page note hidden until the script fills it", () => {
    const html = render();
    const note = html.match(/<p\b[^>]*id="page-note"[^>]*>/)?.[0] ?? "";
    expect(note).toMatch(/\bhidden\b/);
    expect(html).toMatch(/<p[^>]*id="page-note"[^>]*><\/p>/);
  });

  it("carries the page target on the note", () => {
    expect(render([], "", 2)).toMatch(/<p[^>]*id="page-note"[^>]*data-target="2"/);
    expect(render([], "", null)).not.toContain("data-target");
  });

  it("puts the warnings banner before the page note", () => {
    const html = render(["Email"], "", 2);
    expect(html.indexOf("banner")).toBeGreaterThan(-1);
    expect(html.indexOf("banner")).toBeLessThan(html.indexOf("page-note"));
    expect(html.indexOf("page-note")).toBeLessThan(html.indexOf("print-button"));
  });
});
