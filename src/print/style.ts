import { CARLITO_FONTS } from "./fonts.generated.js";

/** Navy of the headline, rule and headings in the reference CV. */
const NAVY = "#1f3a5f";

const fontFaces = CARLITO_FONTS.map(
  (font) =>
    `@font-face { font-family: Carlito; font-style: ${font.style}; font-weight: ${font.weight}; font-display: block; src: url(data:font/woff2;base64,${font.base64}) format("woff2"); unicode-range: ${font.unicodeRange}; }`,
).join("\n");

/** A CSS string literal; `<` is escaped so a name can never close the `<style>` element. */
function cssString(value: string): string {
  return `"${value
    .replace(/[\\"]/g, "\\$&")
    .replace(/</g, "\\3c ")
    .replace(/[\r\n\f]+/g, " ")}"`;
}

/**
 * Print stylesheet for the resume and profile print views, after the Owner's reference CV:
 * Carlito (inlined, so nothing loads from the network), a left-aligned header with a navy rule,
 * navy title-case headings and a "Name · page" footer in the page margin box. One column and
 * plain text keep the PDF selectable and ATS friendly; hyphenation is off so keywords are never
 * split in the PDF text layer.
 */
export function printCss(pageSize: "A4" | "Letter", fullName = ""): string {
  const footer = fullName ? `${cssString(`${fullName} · `)} counter(page)` : "counter(page)";
  return `
${fontFaces}
@page { size: ${pageSize}; margin: 18mm 20mm 20mm 20mm; @bottom-right { content: ${footer}; font-family: Carlito, Calibri, Arial, sans-serif; font-size: 8pt; color: #777777; } }
body { --gap: 6pt; font-family: Carlito, Calibri, Arial, sans-serif; font-size: 10.5pt; line-height: 1.3; color: #1a1a1a; background: #fff; margin: 0 auto; max-width: 48rem; padding: 1rem; text-align: left; hyphens: manual; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
h1 { font-size: 22pt; font-weight: bold; line-height: 1.15; color: #1a1a1a; text-align: left; margin: 0; }
header { margin-bottom: 10pt; padding-bottom: 6pt; border-bottom: 1px solid ${NAVY}; }
header .headline { font-size: 12pt; color: ${NAVY}; margin: 2pt 0 4pt; }
header .contact { font-size: 10pt; color: #555555; margin: 0; }
h2 { font-size: 13pt; font-weight: bold; line-height: 1.2; color: ${NAVY}; text-align: left; margin: 12pt 0 var(--gap); }
h3 { font-size: 11pt; font-weight: bold; line-height: 1.2; color: #1a1a1a; text-align: left; margin: 8pt 0 2pt; }
p.meta { font-style: italic; color: #555555; text-align: left; margin: 0 0 var(--gap); }
p.stack { color: #555555; margin: 0 0 var(--gap); }
p { margin: 0 0 var(--gap); orphans: 3; widows: 3; }
ul, ol { margin: 0 0 var(--gap); padding-left: 12pt; }
ul { list-style: disc; }
ol { list-style: decimal; }
li { margin: 0 0 2pt; }
a { color: inherit; text-decoration: none; }
h1, h2, h3, h4, h5, h6 { break-after: avoid; }
h3 + p.meta { break-before: avoid; break-after: avoid; }
p, li, ul, ol, table, tr, blockquote, pre, img { break-inside: avoid; }
/* A list may break between its bullets, as the reference CV does; a bullet stays whole. */
ul, ol { break-inside: auto; }
img { max-width: 100%; }
.screen-only { font-family: system-ui, sans-serif; text-align: left; hyphens: manual; }
.banner { padding: 0.75rem 1rem; border: 1px solid #c0392b; background: #fdecea; color: #7b241c; margin-bottom: 1rem; }
@media print {
  .screen-only { display: none !important; }
  body { max-width: none; padding: 0; }
}
`;
}
