# Print Template Restyle verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 626af15
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | screens.md judged separately | yes |
| C2 | screens.md judged separately | yes |
| C3 | screens.md judged separately | yes |
| C4 | screens.md judged separately | yes |
| C5 | screens.md judged separately | yes |
| C6 | screens.md judged separately | yes |
| C7 | `print/fonts.test.ts` `vendors Carlito latin and latin-ext at 400 and 700, normal and italic` | yes - 8 keys and the woff2 magic; does not tie the module to the installed package |
| C8 | `print-style.test.tsx` `declares Carlito from woff2 data URIs` | yes |
| C9 | `print-style.test.tsx` `sets Carlito 10.5pt with line height 1.3` | yes |
| C10 | `default-template.test.tsx` `loads nothing from the network` | yes |
| C11 | `print-style.test.tsx` `styles the name left-aligned at 22pt` | yes |
| C12 | `default-template.test.tsx` `puts the headline under the name` | yes - 12pt navy is asserted in C15's test |
| C13 | `default-template.test.tsx` `joins contact values without labels` | yes - 10pt `#555555` is asserted in C15's test |
| C14 | `default-template.test.tsx` `omits the contact line without fields` | yes |
| C15 | `print-style.test.tsx` `closes the header with a navy rule` | yes - `border-bottom` on a block `header`; full width is not asserted |
| C16 | `default-template.test.tsx` `heads the summary with Professional Summary` | yes |
| C17 | `default-template.test.tsx` `omits Professional Summary without a summary` | yes |
| C18 | `print-style.test.tsx` `styles h2 in navy title case` | yes - kind order and section name are in `groups items by kind in the section order`, not this test |
| C19 | `default-template.test.tsx` `shows title, meta line, text and bullets of an experience` | yes - exact markup for an experience and an education item |
| C20 | `default-template.test.tsx` `shows a certification with meta line and text and a course with meta line only` | yes |
| C21 | `default-template.test.tsx` `renders bold inside bullets` | no - asserts the `<strong>`, not the 12pt indent and disc; that is in `indents bullets 12pt as a disc list`, a test no check names |
| C22 | `default-template.test.tsx` `shows the stack line with a bold label` | no - markup only; the `#555555` of `p.stack` is asserted in C18's test, and no test ties the class to the colour |
| C23 | `default-template.test.tsx` `shows a skill group on one line` | yes |
| C24 | `default-template.test.tsx` `shows a language with its level` | yes |
| C25 | `default-template.test.tsx` `shows a language without a level` | yes |
| C26 | `print-style.test.tsx` `prints the name and page number in the footer` | yes - on `printCss`; escaping of a form feed is not covered (F1) |
| C27 | `print-style.test.tsx` `prints only the page number without a name` | yes |
| C28 | `print-style.test.tsx` `keeps the page margins for A4 and Letter` | yes - both sizes, both routes |
| C29 | `print-style.test.tsx` `sets the page size from the setting` | yes |
| C30 | `page-count.test.ts` `notes the page count within the target` | yes |
| C31 | `page-count.test.ts` `warns above the target` | yes - the warning style class is asserted in `print-script.test.ts`, not here |
| C32 | `page-count.test.ts` `never warns without a target` | yes |
| C33 | `page-count.test.ts` `counts pages from content and page height` | yes - exact boundary 250/250 and 251/250 |
| C34 | walk - profile and one resume PDF in Chrome (`**Walked:**` in tasks.md) | yes - walked; profile 5 pages and resume 4 pages, note equal; the walk covers one resume that is over target only, so the boundary is only unit-tested |
| C35 | `print-chrome.test.tsx` `keeps the page note hidden until the script fills it` | yes |
| C36 | `print-chrome.test.tsx` `marks every element screen-only` | no - the page note is `<p id=page-note class=screen-only>`; the test does cover it, but the note is `hidden` until the script shows it, so the printed absence rests on `@media print .screen-only` (`hides the link and the tip in print`, not named). Holds for the markup; weak for the print claim |
| C37 | `print-script.test.ts` `measures the page of the document it runs in` | yes - width, padding and note hidden while measuring; a cross-origin stylesheet is not covered (F3) |
| C38 | `default-template.test.tsx` `shows This resume is empty` | yes - footer is CSS, covered by C26 |
| C39 | `print-chrome.test.tsx` `puts the warnings banner before the page note` | yes |
| C40 | walk - profile with a title holding `→` printed to PDF (`**Walked:**` in tasks.md) | yes - walked; fallback glyph seen in the PDF |
| C41 | `print.test.tsx` `sends the page target for resumes only` | yes - `data-target="2"` on the resume, absent on the profile |
| C42 | `security-headers.test.ts` `lets the print pages load data: fonts and no other admin page` | yes - also my probe: `/print/extra`, `/print/`, `//print`, `/print.js` keep the base CSP |
| C43 | `print-style.test.tsx` `lets a list break between bullets but keeps a bullet whole` | yes - asserts the later `break-inside: auto` overrides the `avoid` |
| C44 | `default-template.test.tsx` `groups items by kind in the section order` | yes - asserts the index order of the five headings |
| C45 | `default-template.test.tsx` `renders bold inside bullets` | yes - asserts `<strong>p99</strong>` inside the `li` |
| C46 | `print-chrome.test.tsx` `hides everything screen-only in print` | yes - asserts the `@media print` rule |
| C47 | `print-style.test.tsx` `keeps a name with any line break inside the footer string` | yes - four line-break characters, string stays closed |
| C48 | `print-script.test.ts` `reads the page rule of a later sheet when an earlier sheet cannot be read` | yes - an earlier sheet throws, the note still shows |
| C49 | `print-script.test.ts` `counts a landscape page with its own width and height` | yes - width and page count asserted, portrait contrast |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| F1: a footer name with a form feed breaks out of the CSS string and injects CSS | `src/print/style.ts` `cssString` strips `\r\n` only; CSS also ends a string at `\f`. Own example: name `x<FF>y; } body{display:none} /*` gives `content: "x<FF>y; } body{display:none} /* ...` - the string is cut, the `@bottom-right` rule closes and `body{display:none}` is live. The footer is lost and the name's text is parsed as rules. `<`, `"` and `\` are escaped correctly (probed: quotes, backslash, trailing backslash, `\3c`, unicode) | escape `\f` too (`/[\r\n\f]+/`), and add a test for the three line-break characters in `style.ts` |61051bd - C47 |
| F2: C21 and C22 do not hold their criterion | C21's test asserts `<strong>` only, not the 12pt disc indent (PRS-16); C22's test asserts markup only, not `#555555` (PRS-17); the CSS is in tests no check names | add the `padding-left: 12pt` and `list-style: disc` assertions to C21's test and the `p.stack` colour to C22's |61051bd - C21, C22, C45 |
| F3: a cross-origin stylesheet in a host template hides the page note | `src/admin/print/client.ts` `printableBox` reads `sheet.cssRules` with no per-sheet catch; a CDN stylesheet throws SecurityError, the outer catch leaves the note hidden even when a later inline sheet holds the `@page` rule (PRS-32). Read from code; no test | wrap each sheet's `cssRules` in try/catch and continue; add a script test |61051bd - C48 |
| F4: `@page size` with an orientation is ignored by the page count | `printableBox` takes the first word of `size`: `A4 landscape` counts as portrait (my probe: content at 2 portrait pages still reads 2 pages). The default template never sets it; a host template can (PRS-32). No test | read the second word and swap width and height, or document the limit in the Print Template README |61051bd - C49 |
| F5: page count ignores the space `break-inside: avoid` wastes | PRS-28 fixes N = ceil(H / P); `p, li, ul, ol...{break-inside: avoid}` pushes blocks to the next page, so Chrome can print more pages than the note. The walk matched on two documents only (5 and 4 pages). Also the last block's bottom margin collapses out of `body.offsetHeight` (a few px at an exact boundary: probe 2P gives 2 pages, 2P+0.0001 gives 3) | accept and say so in the spec (the note is an estimate), or measure with a hidden print iframe; the walk should add one document near a page boundary |61051bd - recorded in spec Out of Scope (break-inside waste); the last block's margin now counts (flow-root) |
| F6: print-media hiding of the note is asserted only through the markup | C36's test checks the class on the markup; the `@media print { .screen-only { display:none !important } }` rule is in `hides the link and the tip in print`, which no check names, and the note's `hidden`-then-shown state has no print test | name that test in C36's proof or assert the `@media print` rule there |61051bd - C46 |
