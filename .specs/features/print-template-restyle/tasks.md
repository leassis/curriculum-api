# Print Template Restyle Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: none - design inline (no new architecture; the `print-template` contract is unchanged)
**Status**: Approved
**Approved**: 2026-11-29 - user: "approve it"
**Build**: `pnpm build; pnpm typecheck; pnpm lint`
**Run unit**: `pnpm vitest run --project unit test/unit/print test/unit/admin test/unit/middleware --reporter=verbose`

Implementation notes for the builder:

- The captures in `captures/` are git-ignored (they hold the Owner's personal data). They exist only on the Owner's machine; render them again from the PDFs with a PDFKit script if they are missing.
- `src/print/` is a public package module: the Carlito fonts are generated into `src/print/fonts.generated.ts`, never imported from `src/admin/`.
- The uncommitted change in `src/print/default-template.tsx` (certifications and courses on one line) is replaced by T4; the tests "shows a certification and a course with their meta on one line" and "leaves the details and bullets of a certification and a course out" are rewritten to PRS-15, not deleted silently.
- Old assertions in `print-style.test.tsx` (Arial, centred name, uppercase h2) and `print-baseline.test.tsx` describe the layout this spec replaces; rewrite them to the spec's values.
- The page script measures, in the screen view, the content laid out at the printable width read from the page's `@page` rule (`CSSPageRule`), then restores the layout; it never touches the print layout.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CLAUDE.md` (Commands, Architecture), `vitest.config.ts` (projects unit/integration, no coverage threshold).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Print template + stylesheet (`src/print/*`) | unit | 1:1 to PRS-03 – PRS-24, PRS-33; rendered with `defaultTemplate` / `printCss` and asserted on markup and CSS | `test/unit/print/*.test.tsx`, `test/unit/admin/print-style.test.tsx` | `pnpm test:unit` |
| Print Chrome, routes, page-count logic (`src/admin/print/*`) | unit | Every branch of the page note (1 page, N ≤ 2, N > 2, profile, no script) and every route's target; PRS-25 – PRS-28, PRS-30, PRS-31, PRS-34 | `test/unit/admin/print-*.test.tsx`, `test/unit/admin/print.test.tsx` | `pnpm test:unit` |
| Font build script (`scripts/build-css.ts`) | unit | The generated module holds the 8 Carlito files | `test/unit/print/fonts.test.ts` | `pnpm test:unit` |
| Screens (Print View in Chrome) | browser picture + walk | Each capture retaken as `captures/<capture>.running.png`; PRS-29 and PRS-35 walked | `.specs/features/print-template-restyle/captures/` | walk |
| Docs (`GLOSSARY.md`) | none | build gate only | - | build gate only |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit tests only | `pnpm test:unit` |
| Full | After tasks touching routes | `pnpm test:unit && pnpm test:int` |
| Build | After phase completion or docs-only tasks | `pnpm build && pnpm typecheck && pnpm lint && pnpm test` |

---

## Execution Plan

### Phase 1: Template restyle

```
T1 → T2 → T3 → T4
```

### Phase 2: Page count

```
T5 → T6 → T7 → T8 → T9
```

---

## Task Breakdown

### T1: Vendor Carlito into the print module

**What**: Pin `@fontsource/carlito@5.3.0` and make `pnpm build:css` write `src/print/fonts.generated.ts` with the latin and latin-ext woff2 files at 400 and 700, normal and italic, as base64.
**Where**: `scripts/build-css.ts`
**Depends on**: None
**Reuses**: the existing admin font vendoring in `scripts/build-css.ts`
**Requirement**: PRS-03

**Done when**:

- [x] `package.json` pins `@fontsource/carlito` to `5.3.0` (devDependency) and `src/print/fonts.generated.ts` is generated, not hand-written
- [x] A unit test asserts the module exports 8 Carlito entries (2 subsets × 2 weights × 2 styles)
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `build(print): vendor the Carlito font for the print template`

---

### T2: Restyle the print stylesheet

**What**: Rewrite `printCss` to the spec: Carlito `@font-face` data URIs, body font and colour, `h1`/`h2`/`h3`, meta line, 12pt bullet indent, Stack line, `@page` margins and the `@bottom-right` footer `<full name> · <page>`.
**Where**: `src/print/style.ts`
**Depends on**: T1
**Reuses**: `src/print/fonts.generated.ts`
**Requirement**: PRS-03, PRS-04, PRS-05, PRS-13, PRS-16, PRS-21, PRS-22, PRS-23, PRS-24

**Done when**:

- [x] `print-style.test.tsx` asserts each value of the listed criteria (old Arial / centred / uppercase assertions rewritten)
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): restyle the print stylesheet after the reference CV`

---

### T3: Restyle the print header

**What**: The default template's header renders the name, the headline under it, one unlabelled contact line joined by ` · `, and the closing navy rule.
**Where**: `src/print/default-template.tsx`
**Depends on**: T2
**Reuses**: `PrintData.header`, `Text`
**Requirement**: PRS-06, PRS-07, PRS-08, PRS-09, PRS-10

**Done when**:

- [x] `default-template.test.tsx` covers each criterion, including an empty Personal Header and an empty headline
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): left-aligned header with headline and contact line`

---

### T4: Restyle the print sections and items

**What**: "Professional Summary" heading, item rendering per kind (experience/project/education, certification/course with text, Stack line, skill groups and languages as `**Name:** value`), and the empty-resume page.
**Where**: `src/print/default-template.tsx`
**Depends on**: T3
**Reuses**: `metaLine`, `groupByKind`, `Inline`, `Text`
**Requirement**: PRS-11, PRS-12, PRS-14, PRS-15, PRS-17, PRS-18, PRS-19, PRS-20, PRS-33

**Done when**:

- [x] `default-template.test.tsx` covers each criterion; the two one-line certification/course tests are rewritten to PRS-15
- [x] `print-baseline.test.tsx` updated to the new visible text (Professional Summary, unlabelled contact line)
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): section and item layout after the reference CV`

---

### T5: Page-count logic

**What**: A pure module with `pageCount(contentHeight, pageHeight)` (max(1, ceil)) and `pageNote(count, target)` returning the note text and whether it warns.
**Where**: `src/admin/print/page-count.ts`
**Depends on**: None
**Reuses**: none
**Requirement**: PRS-25, PRS-26, PRS-27, PRS-28

**Done when**:

- [x] Unit tests cover 1 page, N ≤ target, N > target, no target, zero height
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): page count and note for the print view`

---

### T6: Page note slot in the Print Chrome

**What**: `printChrome` takes `target: number | null` and renders a hidden, screen-only note element carrying the target, after the warnings banner.
**Where**: `src/admin/print/chrome.tsx`
**Depends on**: T5
**Reuses**: existing `screen-only` and `banner` classes
**Requirement**: PRS-30, PRS-31, PRS-34

**Done when**:

- [x] `print-chrome.test.tsx` asserts the note is hidden without script, screen-only, carries the target, and follows the banner
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): page note slot in the print chrome`

---

### T7: Targets per print route

**What**: The resume print route passes target 2, the profile print route passes no target.
**Where**: `src/admin/print/routes.ts`
**Depends on**: T6
**Reuses**: `printChrome`
**Requirement**: PRS-26, PRS-27

**Done when**:

- [x] `print.test.tsx` asserts the target on `/admin/resumes/:id/print` is 2 and absent on `/admin/profile/print`
- [x] Gate check passes: `pnpm test:unit && pnpm test:int`

**Tests**: unit
**Gate**: full
**Commit**: `feat(print): page target for resume prints`

---

### T8: Measure pages in the print script

**What**: `print.js` reads the `@page` size and margins, lays the content out at the printable width, counts pages with `pageCount`, fills and shows the note with `pageNote`, and restores the layout; `print-js.generated.ts` rebuilt.
**Where**: `src/admin/print/client.ts`
**Depends on**: T7
**Reuses**: `src/admin/print/page-count.ts`, `scripts/build-js.ts`
**Requirement**: PRS-28, PRS-32

**Done when**:

- [x] A script test (as in `chat-page-script.test.ts`) asserts the note text for a measured height and that the note stays hidden when measuring fails
- [x] `pnpm lint` passes (`build-js.ts --check`)
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): measure the printed page count in the browser`

---

### T9: Glossary

**What**: `Print Chrome` in `GLOSSARY.md` names the page note and its target rule.
**Where**: `GLOSSARY.md`
**Depends on**: T8
**Reuses**: none
**Requirement**: PRS-25

**Done when**:

- [x] Gate check passes: `pnpm build && pnpm typecheck && pnpm lint && pnpm test`

**Tests**: none
**Gate**: build
**Commit**: `docs(glossary): page note in the print chrome`

---

## Checks

**C1** - The profile print matches `curriculum-p1.png` (PRS-01, AC 1)
Proof: browser captures/curriculum-p1.running.png

**C2** - The profile print matches `curriculum-p2.png` (PRS-01, AC 1)
Proof: browser captures/curriculum-p2.running.png

**C3** - The profile print matches `curriculum-p3.png` (PRS-01, AC 1)
Proof: browser captures/curriculum-p3.running.png

**C4** - The profile print matches `curriculum-p4.png` (PRS-01, AC 1)
Proof: browser captures/curriculum-p4.running.png

**C5** - A tailored resume print matches `resume-p1.png` (PRS-02, AC 2)
Proof: browser captures/resume-p1.running.png

**C6** - A tailored resume print matches `resume-p2.png` except the AD-017 differences (PRS-02, AC 2)
Proof: browser captures/resume-p2.running.png

**C7** - The vendored font module holds 8 Carlito woff2 files (PRS-03, AC 3)
Proof: run unit | ✓ print fonts > vendors Carlito latin and latin-ext at 400 and 700, normal and italic

**C8** - The stylesheet declares Carlito 400/700 normal/italic as `data:font/woff2;base64,` (PRS-03, AC 3)
Proof: run unit | ✓ admin print style > declares Carlito from woff2 data URIs

**C9** - Body font `Carlito, Calibri, Arial, sans-serif`, 10.5pt, line-height 1.3, `#1a1a1a` (PRS-04, AC 4)
Proof: run unit | ✓ admin print style > sets Carlito 10.5pt with line height 1.3

**C10** - The print page references no `http:` or `https:` font, stylesheet or image (PRS-05, AC 5)
Proof: run unit | ✓ default print template > loads nothing from the network

**C11** - The name is a left-aligned 22pt bold `h1` in `#1a1a1a` (PRS-06, AC 6)
Proof: run unit | ✓ admin print style > styles the name left-aligned at 22pt

**C12** - The headline sits in the header under the name, 12pt navy (PRS-07, AC 7)
Proof: run unit | ✓ default print template > puts the headline under the name

**C13** - The contact line joins the values with ` · ` and no labels, 10pt `#555555` (PRS-08, AC 8)
Proof: run unit | ✓ default print template > joins contact values without labels

**C14** - No contact line element when the Personal Header is empty (PRS-09, AC 9)
Proof: run unit | ✓ default print template > omits the contact line without fields

**C15** - The header ends with a 1px solid `#1f3a5f` rule (PRS-10, AC 10)
Proof: run unit | ✓ admin print style > closes the header with a navy rule

**C16** - A non-empty summary gets the `h2` "Professional Summary" (PRS-11, AC 11)
Proof: run unit | ✓ default print template > heads the summary with Professional Summary

**C17** - No "Professional Summary" heading for an empty summary (PRS-12, AC 12)
Proof: run unit | ✓ default print template > omits Professional Summary without a summary

**C18** - Section headings keep their case, 13pt bold navy (PRS-13, AC 13)
Proof: run unit | ✓ admin print style > styles h2 in navy title case

**C19** - Experience, project and education: title, italic meta line, text, bullets (PRS-14, AC 14)
Proof: run unit | ✓ default print template > shows title, meta line, text and bullets of an experience

**C20** - Certification: title, meta line, text; course: title and meta line only (PRS-15, AC 15)
Proof: run unit | ✓ default print template > shows a certification with meta line and text and a course with meta line only

**C21** - Bullets are a disc list indented 12pt (PRS-16, AC 16)
Proof: run unit | ✓ admin print style > indents bullets 12pt as a disc list

**C22** - A bold `Stack:` label then the skills joined by `, ` in `#555555` (PRS-17, AC 17)
Proof: run unit | ✓ default print template > shows the stack line with a bold label

**C23** - A skill group prints as `<b>Title:</b> a, b` (PRS-18, AC 18)
Proof: run unit | ✓ default print template > shows a skill group on one line

**C24** - A language prints as `<b>Title:</b> level` (PRS-19, AC 19)
Proof: run unit | ✓ default print template > shows a language with its level

**C25** - A language with no level prints its bold title with no `:` (PRS-20, AC 20)
Proof: run unit | ✓ default print template > shows a language without a level

**C26** - Every page's bottom-right prints `<full name> · <page>` at 8pt `#777777` (PRS-21, AC 21)
Proof: run unit | ✓ admin print style > prints the name and page number in the footer

**C27** - The footer prints the page number alone without a full name (PRS-22, AC 22)
Proof: run unit | ✓ admin print style > prints only the page number without a name

**C28** - `@page` margins 18mm 20mm 20mm 20mm for A4 and Letter (PRS-23, AC 23)
Proof: run unit | ✓ admin print style > keeps the page margins for A4 and Letter

**C29** - `@page { size: Letter }` for Letter, A4 otherwise (PRS-24, AC 24)
Proof: run unit | ✓ admin print style > sets the page size from the setting

**C30** - Note `Prints on N pages` / `Prints on 1 page` for a resume within 2 pages (PRS-25, AC 1)
Proof: run unit | ✓ page count > notes the page count within the target

**C31** - Note `Prints on N pages — the target is 2` flagged as a warning above 2 pages (PRS-26, AC 2)
Proof: run unit | ✓ page count > warns above the target

**C32** - The profile print notes the count and never warns (PRS-27, AC 3)
Proof: run unit | ✓ page count > never warns without a target

**C33** - N = max(1, ceil(H ÷ P)) (PRS-28, AC 4)
Proof: run unit | ✓ page count > counts pages from content and page height

**C34** - The note equals the page count of the PDF Chrome saves, for the profile and one resume (PRS-29, AC 5)
Proof: walk - save the profile print and one tailored resume print as PDF in Chrome; the note's N equals each PDF's page count

**C35** - No page note when the script does not run (PRS-30, AC 6)
Proof: run unit | ✓ print chrome > keeps the page note hidden until the script fills it

**C36** - Every Print Chrome element carries `screen-only` (PRS-31, AC 7)
Proof: run unit | ✓ print chrome > marks every element screen-only

**C37** - The note counts a host template's page (PRS-32, AC 8)
Proof: run unit | ✓ print script > measures the page of the document it runs in

**C38** - An empty resume prints the header, "This resume is empty" and no section headings (PRS-33, edge 1)
Proof: run unit | ✓ default print template > shows This resume is empty

**C39** - The warnings banner comes before the page note (PRS-34, edge 2)
Proof: run unit | ✓ print chrome > puts the warnings banner before the page note

**C40** - A `→` in a title prints from the fallback font (PRS-35, edge 3)
Proof: walk - print a profile whose title holds `→` (Sr. Software Engineer → Architect) and see the arrow in the saved PDF

**C41** - The resume print route sends target 2; the profile route none (PRS-26, PRS-27)
Proof: run unit | ✓ print routes > sends the page target for resumes only

**C42** - The print pages' CSP allows `data:` fonts, no other admin page's does (PRS-36, edge 4)
Proof: run unit | ✓ security headers > lets the print pages load data: fonts and no other admin page

**C43** - A bullet list may break between bullets; a bullet stays whole (PRS-37, edge 5)
Proof: run unit | ✓ admin print style > lets a list break between bullets but keeps a bullet whole

**C44** - Sections print in the kind order (PRS-13, AC 13)
Proof: run unit | ✓ default print template > groups items by kind in the section order

**C45** - `**x**` in a bullet prints as `<strong>x</strong>` (PRS-16, AC 16)
Proof: run unit | ✓ default print template > renders bold inside bullets

**C46** - `.screen-only` is hidden in print (PRS-31, AC 7)
Proof: run unit | ✓ print chrome > hides everything screen-only in print

**C47** - A footer name with any line break cannot end the CSS string (PRS-21, AC 21)
Proof: run unit | ✓ admin print style > keeps a name with any line break inside the footer string

**C48** - An unreadable earlier stylesheet does not hide the note (PRS-32, AC 8)
Proof: run unit | ✓ print script > reads the page rule of a later sheet when an earlier sheet cannot be read

**C49** - A landscape `@page size` counts with its own width and height (PRS-28, AC 4)
Proof: run unit | ✓ print script > counts a landscape page with its own width and height

---

## Handoff

**Settled mid-build:** none
**Dispatched:** Verifier and screens sub-agent at HEAD 626af15 (returned); screens sub-agent round 2 on curriculum-p1 and resume-p1 at HEAD 61051bd (sent)
**Walked:** Both stories on the dev server (`pnpm dev`, localhost:3001, signed in to /admin; DB container on :5443 via `.env.local`). Profile print: `/admin/profile/print` (button in Profile > Career tab) shows "Prints on 5 pages", no warning; resume print: `/admin/resumes/08fa73bc-c8eb-4a1a-a5d3-6800f40dce37/print` shows "Prints on 4 pages — the target is 2" as a warning. Chrome headless saved both as PDF from the default template with the Owner's data: 5 and 4 pages, equal to the notes (C34). `→` prints in the profile titles (C40). Pictures: `captures/curriculum-p1..p5.running.png` and `resume-p1..p4.running.png` are the pages of those PDFs at 892x1262; the profile has 5 pages and the resume 4, so capture p1-p4 and resume p1-p2 map to the same-numbered pictures. Round 2: `curriculum-p1` and `resume-p1` were re-rendered with sample values in the print-flagged contact fields (the Owner's library has none flagged), so the contact line shows. Your library has different text than the reference PDFs, so page contents differ by data, not by styling.

---

## Phase Execution Map

```
Phase 1 → Phase 2

Phase 1:  T1 ------→ T2 ------→ T3 ------→ T4
Phase 2:  T5 ------→ T6 ------→ T7 ------→ T8 ------→ T9
```
