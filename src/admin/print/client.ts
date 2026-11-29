/** Compiled by `pnpm build:js` into `src/admin/static/print-js.generated.ts`. */
import { pageCount, pageNote } from "./page-count.js";

document.getElementById("print-button")?.addEventListener("click", () => window.print());

const PX_PER_UNIT: Record<string, number> = {
  px: 1,
  mm: 96 / 25.4,
  cm: 96 / 2.54,
  in: 96,
  pt: 96 / 72,
  pc: 16,
};
const PAGE_SIZES: Record<string, [string, string]> = {
  a4: ["210mm", "297mm"],
  letter: ["8.5in", "11in"],
};
/** CSSRule.PAGE_RULE */
const PAGE_RULE = 6;

function toPx(value: string): number | null {
  const v = value.trim();
  if (v === "0") return 0;
  const m = /^(-?\d*\.?\d+)(px|mm|cm|in|pt|pc)$/.exec(v);
  return m ? Number(m[1]) * (PX_PER_UNIT[m[2] as string] as number) : null;
}

/** The printable area of the page, in CSS pixels, read from the document's own `@page` rule. */
function printableBox(): { width: number; height: number } | null {
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRule[];
    try {
      rules = Array.from(sheet.cssRules);
    } catch {
      continue; // a cross-origin stylesheet cannot be read; a later sheet may hold the @page rule
    }
    for (const rule of rules) {
      if (rule.type !== PAGE_RULE) continue;
      const style = (rule as CSSPageRule).style;
      const [name = "", orientation = ""] = style
        .getPropertyValue("size")
        .trim()
        .toLowerCase()
        .split(/\s+/);
      const size = PAGE_SIZES[name];
      const margin = style.getPropertyValue("margin").trim().split(/\s+/).map(toPx);
      if (!size || margin.length === 0 || margin.includes(null)) continue;
      const [t, r = t, b = t, l = r] = margin as number[];
      const w = toPx(size[0]);
      const h = toPx(size[1]);
      if (w === null || h === null || t === undefined) continue;
      const [pageW, pageH] = orientation === "landscape" ? [h, w] : [w, h];
      return { width: pageW - (l as number) - (r as number), height: pageH - t - (b as number) };
    }
  }
  return null;
}

/** Height of the printed content laid out at `width`; the screen layout is restored afterwards. */
function contentHeight(width: number): number {
  const body = document.body;
  const hidden = Array.from(document.querySelectorAll<HTMLElement>(".screen-only")).map((el) => ({
    el,
    display: el.style.display,
  }));
  const saved = {
    width: body.style.width,
    maxWidth: body.style.maxWidth,
    padding: body.style.padding,
    margin: body.style.margin,
    display: body.style.display,
  };
  try {
    for (const { el } of hidden) el.style.display = "none";
    body.style.width = `${width}px`;
    body.style.maxWidth = "none";
    body.style.padding = "0";
    body.style.margin = "0";
    body.style.display = "flow-root"; // keeps the last block's bottom margin in the height
    return body.offsetHeight;
  } finally {
    for (const { el, display } of hidden) el.style.display = display;
    body.style.width = saved.width;
    body.style.maxWidth = saved.maxWidth;
    body.style.padding = saved.padding;
    body.style.margin = saved.margin;
    body.style.display = saved.display;
  }
}

async function showPageNote(): Promise<void> {
  const note = document.getElementById("page-note");
  if (!note) return;
  try {
    // Fonts load lazily; measuring with the fallback font would count the wrong pages.
    if (document.fonts) {
      await Promise.all(Array.from(document.fonts).map((font) => font.load().catch(() => font)));
      await document.fonts.ready;
    }
    const box = printableBox();
    if (!box || !(box.width > 0) || !(box.height > 0)) return;
    const target = note.dataset.target ? Number(note.dataset.target) : null;
    const { text, warn } = pageNote(
      pageCount(contentHeight(box.width), box.height),
      target !== null && Number.isFinite(target) ? target : null,
    );
    note.textContent = text;
    if (warn) note.classList.add("banner");
    note.hidden = false;
  } catch {
    // Measuring is best effort: without a count the note stays hidden.
  }
}

void showPageNote();
