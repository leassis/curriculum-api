# Print Template Restyle Specification

**Approved**: 2026-11-29 - user: "Approve spec"

**Depends on**: `print-template` (merged). Touches: `src/print/style.ts`, `src/print/default-template.tsx`, a generated font module (`scripts/build-css.ts` → `src/print/fonts.generated.ts` or the existing `src/admin/static/fonts.generated.ts`), `package.json` (`@fontsource/carlito`), `src/admin/print/{chrome.tsx,client.ts,routes.ts}`, `src/admin/static/print-js.generated.ts`, `GLOSSARY.md` (Print Chrome), their tests. No schema change, no migration. Replaces the uncommitted one-line certification/course change in `src/print/default-template.tsx`.

## Problem Statement

The built-in print looks nothing like the CV the Owner wants to send. It uses Arial, a centred name, labelled contact fields ("Email: …"), UPPERCASE section headings and a wide bullet indent. The reference PDFs (the Owner's curriculum and a Tech Lead resume) use Carlito, a left-aligned header with a navy headline and rule, navy title-case headings, bold lead phrases, grey Stack lines and a "Name · page" footer. The Owner also cannot tell, before printing, how many pages a resume will take.

## Goals

- [ ] The profile print (`/admin/profile/print`) of the Owner's Career Library matches `curriculum-p1.png` to `curriculum-p4.png` in composition and look.
- [ ] A tailored resume print matches `resume-p1.png` for the header, summary and Experience styling.
- [ ] The Print Chrome tells the Owner how many pages the print takes, and warns when a tailored resume takes more than 2.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Early Career section, merged "Education & Certification", languages on one line, hiding Stack lines on resumes | Need tailor output or a resume flag; deferred to the Early Career spec (AD-017) |
| Host Print Templates (`printTemplate`) | Only the built-in template changes; the `PrintData` and `PrintTemplate` contracts stay as they are |
| Server-side PDF generation or page measurement | Breaks the host-agnostic rule; the browser prints and measures |
| A Settings value for the page target | User: target fixed at 2 for tailored resumes ("Resumes over 2 (Recommended)") |
| Shortening a resume that is over the target | Later feature; this spec only measures and warns |
| Markdown download (`download.md`) | Unrelated to print styling |
| Counting the space that `break-inside: avoid` wastes at page ends | The note counts N = ceil(H ÷ P) (PRS-28); Chrome can print one page more on a document that ends just past a page boundary. Verifier F5 |
| Footer in browsers without `@page` margin boxes | The footer uses CSS margin boxes; browsers that ignore them print no footer |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Binding design | The two PDFs, rendered page by page into `captures/` | They come with the request; the user asked the default template to follow them | y |
| Where the captures live | `captures/` is git-ignored; the PDFs and PNGs stay local | They show the Owner's email and phone; the repo is open source. User: "Local only (Recommended)" | y |
| Font | Carlito from the pinned `@fontsource/carlito` (OFL-1.1), latin and latin-ext subsets, 400 and 700, normal and italic, inlined as woff2 data URIs | User: "Carlito (Recommended)" | y |
| Glyphs outside Carlito's subsets (`→` U+2192) | Fall back to the next font in the stack (Calibri, Arial) | No `@fontsource/carlito` subset contains U+2192 | n - agent default |
| Certifications and courses | Title, then the meta line, then the item text, as `curriculum-p4.png` draws | User: "Follow the PDF (Recommended)"; replaces the uncommitted one-line change | y |
| Page warning | Tailored resumes warn above 2 pages; the profile print shows the count and never warns; 2 is a code constant | User: "Resumes over 2 (Recommended)" | y |
| Resume-only sections | Deferred to the Early Career spec | User: "Defer to Early Career spec (Recommended)"; AD-017 | y |
| Measured values | Colours, sizes and margins below are measured from the captures | The builder matches the captures; the numbers make the CSS testable | n - agent default |
| How pages are counted | In the screen view the content is laid out at the printable width of the page size; N = max(1, ceil(content height ÷ printable page height)) | The browser is the only renderer; host-agnostic | n - agent default |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: The print looks like the reference CV ⭐ MVP

**User Story**: As the Owner, I want the built-in print to look like my reference CV so that the PDF I save is the one I would send.

**Why P1**: It is the request; every printed resume and curriculum uses this template.

**Acceptance Criteria** (each line is one EARS pattern):

1. PRS-01: WHEN the Owner opens the profile Print View THEN the system SHALL render the page as drawn in `curriculum-p1.png`, `curriculum-p2.png`, `curriculum-p3.png` and `curriculum-p4.png` (composition and look)
2. PRS-02: WHEN the Owner opens the Print View of a tailored resume THEN the system SHALL render the header, Professional Summary and Experience as drawn in `resume-p1.png` and `resume-p2.png`, with the differences listed in Differences from the source
3. PRS-03: The default template SHALL declare `@font-face` rules for family `Carlito` at weights 400 and 700, normal and italic, whose `src` is a `data:font/woff2;base64,` URI
4. PRS-04: The default template SHALL set the body font to `Carlito, Calibri, Arial, sans-serif` at 10.5pt with line-height 1.3 and colour `#1a1a1a`
5. PRS-05: The default template SHALL reference no font, stylesheet or image by an `http:` or `https:` URL
6. PRS-06: The default template SHALL render the full name as a left-aligned `h1` at 22pt bold in `#1a1a1a`
7. PRS-07: WHERE the headline is not empty the default template SHALL render it inside the header, directly under the name, at 12pt in navy `#1f3a5f`
8. PRS-08: WHERE the Personal Header has fields the default template SHALL render one contact line with their values, in Personal Header order, joined by ` · `, with no labels, at 10pt in `#555555`
9. PRS-09: IF the Personal Header has no fields THEN the default template SHALL render no contact line element
10. PRS-10: The default template SHALL close the header with a full-width 1px solid `#1f3a5f` rule
11. PRS-11: WHERE the summary is not empty the default template SHALL render an `h2` "Professional Summary" followed by the summary
12. PRS-12: IF the summary is empty THEN the default template SHALL render no "Professional Summary" heading
13. PRS-13: The default template SHALL render each section heading as an `h2` with the kind's section name, unchanged in case (no `text-transform`), at 13pt bold in `#1f3a5f`, in the existing kind order
14. PRS-14: The default template SHALL render an experience, project or education item as an `h3` title at 11pt bold, then its meta line (`metaLine`) in italic `#555555`, then its text, then its bullets
15. PRS-15: The default template SHALL render a certification item as an `h3` title, then its meta line in italic `#555555`, then its text; and a course item as an `h3` title, then its meta line, with no text
16. PRS-16: The default template SHALL render bullets as a disc list indented 12pt, with inline markdown rendered by `Inline` (so `**x**` becomes `<strong>x</strong>`)
17. PRS-17: WHERE an experience or project item has skills the default template SHALL render one line with a bold `Stack:` label followed by the skills joined by `, `, in `#555555`
18. PRS-18: The default template SHALL render each skill group as one line: its title in bold followed by `:`, then its skills joined by `, `
19. PRS-19: The default template SHALL render each language as one line: its title in bold followed by `:`, then its level
20. PRS-20: IF a language has no level THEN the default template SHALL render its title in bold with no `:`
21. PRS-21: The default template SHALL print, in the bottom-right margin box of every page, `<full name> · <page number>` at 8pt in `#777777`
22. PRS-22: IF the full name is empty THEN the footer SHALL print the page number alone
23. PRS-23: The default template SHALL set `@page` margins to 18mm top, 20mm right, 20mm bottom and 20mm left for both A4 and Letter
24. PRS-24: WHERE the page size is Letter the default template SHALL set `@page { size: Letter }`, and A4 otherwise

**Independent Test**: Open `/admin/profile/print` with the Owner's library and compare with the four curriculum captures; render `defaultTemplate` in a unit test and assert the markup and CSS above.

---

### P2: Page count in the Print Chrome

**User Story**: As the Owner, I want the print page to tell me how many pages it takes so that I know before printing whether a resume fits 2 pages.

**Why P2**: The restyle stands alone; the count is the feedback that replaces the dropped length budget.

**Acceptance Criteria**:

1. PRS-25: WHEN the Owner opens the Print View of a tailored resume that prints on at most 2 pages THEN the Print Chrome SHALL show `Prints on N pages` (`Prints on 1 page` when N is 1)
2. PRS-26: WHEN the Owner opens the Print View of a tailored resume that prints on more than 2 pages THEN the Print Chrome SHALL show `Prints on N pages — the target is 2` styled as a warning
3. PRS-27: WHEN the Owner opens the profile Print View THEN the Print Chrome SHALL show `Prints on N pages` (or `Prints on 1 page`) and no warning, at any N
4. PRS-28: The page count SHALL be N = max(1, ceil(H ÷ P)), where H is the height of the printed content laid out at the printable width of the page size and P is the printable page height (page height minus top and bottom margins)
5. PRS-29: WHEN the Owner saves the profile print and one tailored resume print as PDF in Chrome THEN the page count shown before printing SHALL equal the page count of each saved PDF
6. PRS-30: IF the page script does not run THEN the Print Chrome SHALL show no page note
7. PRS-31: The page note SHALL be screen-only and never appear in the printed PDF
8. PRS-32: WHERE a host Print Template places the Print Chrome the page note SHALL count the pages of that template's page

**Independent Test**: Open a short and a long tailored resume print and the profile print; read the note; save each as PDF in Chrome and compare page counts.

---

## Edge Cases

- PRS-33: IF the resume is empty THEN the default template SHALL still render the header, the "This resume is empty" text and the footer, and no section headings
- PRS-34: IF the Print View has PII warnings THEN the Print Chrome SHALL show the warnings banner above the page note, as today
- PRS-35: WHEN an item title contains `→` THEN the printed title SHALL show the arrow (from the fallback font)
- PRS-36: WHEN the browser loads a print page THEN the response's Content-Security-Policy SHALL allow `data:` fonts for `/admin/profile/print` and `/admin/resumes/:id/print` and for no other admin page
- PRS-37: The default template SHALL let a bullet list break across pages between bullets while keeping each bullet whole

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| PRS-01 | P1: Reference look | Tasks | Pending |
| PRS-02 | P1: Reference look | Tasks | Pending |
| PRS-03 | P1: Reference look | Tasks | Pending |
| PRS-04 | P1: Reference look | Tasks | Pending |
| PRS-05 | P1: Reference look | Tasks | Pending |
| PRS-06 | P1: Reference look | Tasks | Pending |
| PRS-07 | P1: Reference look | Tasks | Pending |
| PRS-08 | P1: Reference look | Tasks | Pending |
| PRS-09 | P1: Reference look | Tasks | Pending |
| PRS-10 | P1: Reference look | Tasks | Pending |
| PRS-11 | P1: Reference look | Tasks | Pending |
| PRS-12 | P1: Reference look | Tasks | Pending |
| PRS-13 | P1: Reference look | Tasks | Pending |
| PRS-14 | P1: Reference look | Tasks | Pending |
| PRS-15 | P1: Reference look | Tasks | Pending |
| PRS-16 | P1: Reference look | Tasks | Pending |
| PRS-17 | P1: Reference look | Tasks | Pending |
| PRS-18 | P1: Reference look | Tasks | Pending |
| PRS-19 | P1: Reference look | Tasks | Pending |
| PRS-20 | P1: Reference look | Tasks | Pending |
| PRS-21 | P1: Reference look | Tasks | Pending |
| PRS-22 | P1: Reference look | Tasks | Pending |
| PRS-23 | P1: Reference look | Tasks | Pending |
| PRS-24 | P1: Reference look | Tasks | Pending |
| PRS-25 | P2: Page count | Tasks | Pending |
| PRS-26 | P2: Page count | Tasks | Pending |
| PRS-27 | P2: Page count | Tasks | Pending |
| PRS-28 | P2: Page count | Tasks | Pending |
| PRS-29 | P2: Page count | Tasks | Pending |
| PRS-30 | P2: Page count | Tasks | Pending |
| PRS-31 | P2: Page count | Tasks | Pending |
| PRS-32 | P2: Page count | Tasks | Pending |
| PRS-33 | Edge cases | Tasks | Pending |
| PRS-34 | Edge cases | Tasks | Pending |
| PRS-35 | Edge cases | Tasks | Pending |
| PRS-36 | Edge cases | Tasks | Pending |
| PRS-37 | Edge cases | Tasks | Pending |

**Coverage:** 37 total, 37 mapped to tasks

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| ------------ | ------------- | --------- |
| `resume-p2.png`: an "Early Career" section with one line per old role | No Early Career section; old roles print as Experience items | y - AD-017 |
| `resume-p2.png`: one "Education & Certification" section as a bullet list | Separate Education, Certifications and Courses sections, as `curriculum-p4.png` | y - AD-017 |
| `resume-p2.png`: languages on one bulleted line (`English (C1) · Portuguese (Native) · Dutch (A1)`) | One language per line, as `curriculum-p4.png` | y - AD-017 |
| `curriculum-p4.png`: each course shows its text under the meta line | A course prints its title and meta line only; its text is left out | y - AD-018 - user: "remove the course details from the template" |
| `resume-p1.png`, `resume-p2.png`: no Stack line under resume roles | A Stack line under each role that has a stack | y - AD-017 |

## Sources

- ![curriculum-p1](captures/curriculum-p1.png) - binding - profile print, page 1: header, Professional Summary, Experience with Stack lines
- ![curriculum-p2](captures/curriculum-p2.png) - binding - profile print, page 2: Experience continued, page footer
- ![curriculum-p3](captures/curriculum-p3.png) - binding - profile print, page 3: Experience continued
- ![curriculum-p4](captures/curriculum-p4.png) - binding - profile print, page 4: Education, Certifications, Courses with text, Skills, Languages
- ![resume-p1](captures/resume-p1.png) - binding - tailored resume, page 1: header, Professional Summary, Experience
- ![resume-p2](captures/resume-p2.png) - binding - tailored resume, page 2: Experience, Early Career, Education & Certification, Skills, Languages
- `captures/reference-curriculum.pdf`, `captures/reference-resume.pdf` - the original PDFs the PNGs were rendered from (local only)
- Conversation of 2026-11-29: the tailor-resume-to-job skill's PDF format section (A4, one column, Carlito, page number footer)

---

## Success Criteria

- [ ] The Owner prints the profile and a tailored resume and accepts both as matching the reference look.
- [ ] The page note equals the saved PDF's page count for the profile print and a tailored resume (PRS-29).
