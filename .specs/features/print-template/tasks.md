# Print Template Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: inline (no `design.md`). A new `src/print/` module holds the pure, host-facing pieces (`template.ts` types, `inline.tsx`, `text.tsx`, `default-template.tsx`); it imports nothing from `admin/`, `db/`, `repositories/`, `security/` or `llm/`, so `src/index.ts` can export it without pulling the admin bundle. `src/admin/print/chrome.tsx` builds the Print Chrome; `src/admin/print/routes.ts` picks `config.printTemplate ?? defaultTemplate`. `src/admin/print/view.tsx` is deleted once the default template replaces it. `dateRange` and `groupByKind` stay in `src/services/career/display.ts` with loosened types.
**Status**: Approved
**Approved**: 2026-11-28 - user: "approve tasks and start implementing in a new context (sub-agent?) using sonnet model"
**Build**: `pnpm build; pnpm typecheck; pnpm lint`
**Run unit**: `pnpm vitest run --project unit --reporter=verbose`

Test names are contracts: each check's proof line is the `describe > it` its test prints. Tests use `resumeApp` / `createTestApp` with fakes, as the print-pdf feature did; the real-DB print path stays covered by `test/integration/routes/resumes.test.ts`, run in the Full gate.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CLAUDE.md` (Commands, CI order), `vitest.config.ts` (unit / integration projects; no coverage threshold). Strong defaults applied: 1:1 to spec ACs.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| `src/print/*` (Inline, Text, default template) | unit (render to string) | 1:1 to PT ACs; every listed edge case | `test/unit/print/*.test.tsx` | `pnpm test:unit` |
| `src/services/career/display.ts` | unit | Changed signatures keep current outputs | `test/unit/services/career/display.test.ts` | `pnpm test:unit` |
| `src/services/resume.service.ts` (`buildPrint`) | unit with fakes | PT-08 – PT-13, empty and PII cases | `test/unit/services/resume.print-data.test.ts` | `pnpm test:unit` |
| `src/admin/print/*` routes and chrome | unit via `resumeApp` | Both routes: custom, async, throwing, no chrome, headers | `test/unit/admin/print*.test.tsx` | `pnpm test:unit` |
| `src/config.ts` | unit | Accept function, reject non-function | `test/unit/config.test.ts` | `pnpm test:unit` |
| `src/index.ts`, `package.json`, README, GLOSSARY | unit (reads files / imports entry) | Each exported name and documented term present | `test/unit/print/package.test.ts` | `pnpm test:unit` |
| Real-DB print path | integration (existing) | Existing assertions still pass | `test/integration/routes/resumes.test.ts` | `pnpm test:int` |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tasks touching only `src/print/*`, `display.ts`, docs or their unit tests | `pnpm test:unit && pnpm typecheck && pnpm lint` |
| Full | Tasks touching service, routes, config or `package.json` | `pnpm lint && pnpm typecheck && pnpm test && pnpm build` |
| Build | After each phase | `pnpm lint && pnpm typecheck && pnpm test && pnpm build` |

---

## Execution Plan

Phases run in order; tasks within a phase run in order.

### Phase 1: Pure building blocks

Baseline first, so PT-27 compares against today's code; then the helpers templates use.

```
T1 → T2 → T3 → T4
```

### Phase 2: Default template and structured data

```
T5 → T6 → T7
```

### Phase 3: Host template, exports and docs

```
T8 → T9 → T10 → T11 → T12 → T13
```

---

## Task Breakdown

### T1: Record today's print view text as a baseline

**What**: A test that renders today's resume print view for a fixture resume (one item of every kind, a multi-line `text` with a paragraph break and a `- ` list, dates with and without months, a current role) and compares its normalized visible text (tags stripped, whitespace collapsed) with a committed fixture file generated from the current code.
**Where**: `test/unit/admin/print-baseline.test.tsx` (plus its fixture `test/unit/admin/__fixtures__/print-baseline.txt`)
**Depends on**: None
**Reuses**: `resumeApp`, `sampleDocumentV2`
**Requirement**: PT-27

**Done when**:

- [x] Fixture file generated once from the unchanged code and committed
- [x] Test passes on the unchanged code
- [x] Quick gate passes

**Status**: done
**Tests**: unit
**Gate**: quick
**Commit**: `test(print): record the print view text as a baseline`

---

### T2: Let `dateRange` and `groupByKind` take items without `id`

**What**: Loosen `dateRange` to any object with `kind` and the date fields, and `groupByKind` to a generic `<T extends { kind: Kind }>`; outputs unchanged.
**Where**: `src/services/career/display.ts`
**Depends on**: T1
**Reuses**: existing `display.test.ts`
**Requirement**: PT-24, PT-41

**Done when**:

- [x] New tests call both with an item that has no `id`; existing display tests pass unchanged
- [x] Quick gate passes

**Status**: done
**Tests**: unit
**Gate**: quick
**Commit**: `refactor(career): accept print items in dateRange and groupByKind`

---

### T3: `<Inline>` component

**What**: Dependency-free inline-markdown renderer returning Hono JSX: strong, em, code, safe links, nesting, escapes, literal fallback.
**Where**: `src/print/inline.tsx`
**Depends on**: T2
**Reuses**: none (no `marked`)
**Requirement**: PT-14 – PT-23

**Done when**:

- [x] One test per PT-14 – PT-23 in `test/unit/print/inline.test.tsx`
- [x] Quick gate passes

**Status**: done
**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): add the Inline component for inline markdown`

---

### T4: `<Text>` component

**What**: Multi-line renderer: paragraphs, `- ` lists, single-break `<br>`, each line through `<Inline>`, nothing for blank text.
**Where**: `src/print/text.tsx`
**Depends on**: T3
**Reuses**: `Inline`
**Requirement**: PT-36 – PT-40

**Done when**:

- [x] One test per PT-36 – PT-40 in `test/unit/print/text.test.tsx`
- [x] Quick gate passes

**Status**: done
**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): add the Text component for multi-line text`

---

### T5: Print template types and default template

**What**: `PrintData`, `PrintItem`, `PrintTemplate` types in `src/print/template.ts`, and `defaultTemplate(faviconUrl)` in `src/print/default-template.tsx` that renders `printCss`, the favicon, `chrome` first in `<body>`, the header, `groupByKind` sections without empty groups, `dateRange` meta lines, `<Text>` for `text`, bullets via `<Inline>`, `Stack:` lines, and "This resume is empty". Not wired to a route yet.
**Where**: `src/print/default-template.tsx` (types in `src/print/template.ts`)
**Depends on**: None (Phase 1 complete)
**Reuses**: `printCss` (`src/admin/print/style.ts`, moved to `src/print/style.ts` if the import would cross into `admin/`), `groupByKind`, `dateRange`, `metaLine`
**Requirement**: PT-26, PT-28, PT-41

**Done when**:

- [x] Tests render the default template directly with a `PrintData` fixture for PT-26, PT-28, PT-41 in `test/unit/print/default-template.test.tsx`
- [x] Quick gate passes

**Status**: done
**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): add print template types and the default template`

---

### T6: Print Chrome element

**What**: `printChrome({ basePath, back, warnings })` returns the warnings banner (only when non-empty), the print button, the back link, the headers tip and the `print.js` script, all `screen-only`.
**Where**: `src/admin/print/chrome.tsx`
**Depends on**: T5
**Reuses**: markup of today's `view.tsx`
**Requirement**: PT-29 – PT-31

**Done when**:

- [x] Tests for PT-29 – PT-31 in `test/unit/admin/print-chrome.test.tsx`
- [x] Quick gate passes

**Status**: done
**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): build the print chrome as one element`

---

### T7: Structured `PrintData` and the default template on both routes

**What**: `buildPrint` returns the structured `PrintData` (no `bodyHtml`, items without `id`/`sourceId`, header with `key`, warnings over headline, summary, text and bullets); both print routes render `defaultTemplate` with `printChrome`; `src/admin/print/view.tsx` is deleted; existing print tests are updated only where they asserted `bodyHtml` markup that the spec changes.
**Where**: `src/services/resume.service.ts` (with `src/admin/print/routes.ts` switched and `view.tsx` removed in the same commit, so the build stays green)
**Depends on**: T6
**Reuses**: `personalInfo.contactFor("print")`, `findPii`, `settings.pageSize()`
**Requirement**: PT-08 – PT-13, PT-25, PT-27

**Done when**:

- [x] Tests for PT-08 – PT-13 in `test/unit/services/resume.print-data.test.ts`, PT-25 in `test/unit/admin/print.test.tsx`
- [x] T1 baseline test passes unchanged (PT-27)
- [x] Full gate passes, including `test/integration/routes/resumes.test.ts`

**Status**: done
**Tests**: unit
**Gate**: full
**Commit**: `refactor(print): render the print view from structured print data`

---

### T8: `printTemplate` config option

**What**: Optional `printTemplate` in `CurriculumApiConfig`, kept by `resolveConfig`; `TypeError` naming `printTemplate` when set and not a function.
**Where**: `src/config.ts`
**Depends on**: None (Phase 2 complete)
**Reuses**: existing `resolveConfig` validation
**Requirement**: PT-01, PT-02

**Done when**:

- [x] Tests for PT-01, PT-02 in `test/unit/config.test.ts`
- [x] Full gate passes

**Status**: done
**Tests**: unit
**Gate**: full
**Commit**: `feat(config): accept a printTemplate option`

---

### T9: Render the host template on both print routes

**What**: Routes use `c.var.config.printTemplate ?? defaultTemplate(faviconUrl)`, pass `{ data, chrome }`, await async results, keep `no-store` and `noindex`, and let throws reach the central handler.
**Where**: `src/admin/print/routes.ts`
**Depends on**: T8
**Reuses**: `printChrome`, central error handler
**Requirement**: PT-03 – PT-07, PT-32

**Done when**:

- [x] Tests for PT-03 – PT-07, PT-32 in `test/unit/admin/print-template.test.tsx`
- [x] Full gate passes

**Status**: done
**Tests**: unit
**Gate**: full
**Commit**: `feat(print): render the host print template`

---

### T10: Export the print API from the package entry

**What**: `src/index.ts` exports `Inline`, `Text`, `dateRange`, `groupByKind` and the types `PrintTemplate`, `PrintData`, `PrintItem`, with no static import of `src/admin/`.
**Where**: `src/index.ts`
**Depends on**: T9
**Reuses**: `src/print/*`
**Requirement**: PT-24

**Done when**:

- [x] Test for PT-24 in `test/unit/print/package.test.ts` imports the entry, checks each runtime export, and asserts `src/index.ts` and `src/print/**` import nothing from `admin/`
- [x] Full gate passes

**Status**: done
**Tests**: unit
**Gate**: full
**Commit**: `feat(print): export the print template API`

---

### T11: Move `hono` to peer dependencies

**What**: `hono` leaves `dependencies`, goes to `peerDependencies` as `^4.13.21` and `devDependencies` as `4.13.21`; lockfile updated.
**Where**: `package.json`
**Depends on**: T10
**Reuses**: none
**Requirement**: PT-33

**Done when**:

- [x] Test for PT-33 in `test/unit/print/package.test.ts`
- [x] Full gate passes; `pnpm dev` still starts `examples/node/server.ts`

**Status**: done
**Tests**: unit
**Gate**: full
**Commit**: `build(deps): make hono a peer dependency`

---

### T12: README section on print templates

**What**: Document `printTemplate`, `jsxImportSource: "hono/jsx"`, the per-file `/** @jsxImportSource hono/jsx */` pragma for React apps, `Inline`, `Text`, `dateRange`, `groupByKind` and `chrome`, with an example template.
**Where**: `README.md`
**Depends on**: T11
**Reuses**: the example in spec.md
**Requirement**: PT-34, PT-35

**Done when**:

- [x] Tests for PT-34, PT-35 in `test/unit/print/package.test.ts`
- [x] Quick gate passes

**Status**: done
**Tests**: unit
**Gate**: quick
**Commit**: `docs(readme): document custom print templates`

---

### T13: Glossary terms

**What**: Define **Print Template** and **Print Chrome** in GLOSSARY.md.
**Where**: `GLOSSARY.md`
**Depends on**: T12
**Reuses**: GLOSSARY format
**Requirement**: PT-42

**Done when**:

- [x] Test for PT-42 in `test/unit/print/package.test.ts`
- [x] Quick gate passes

**Status**: done
**Tests**: unit
**Gate**: quick
**Commit**: `docs(glossary): define Print Template and Print Chrome`

---

## Checks

**C1** - `resolveConfig` keeps `printTemplate` and exposes it on the config (PT-01, AC 1)
Proof: run unit | ✓ config > keeps printTemplate on the resolved config

**C2** - A non-function `printTemplate` throws `TypeError` naming `printTemplate` (PT-02, AC 2)
Proof: run unit | ✓ config > rejects a printTemplate that is not a function

**C3** - Resume print body is the host template's HTML with `data` equal to `printData(id)` (PT-03, AC 3)
Proof: run unit | ✓ print template > renders the host template on the resume print route

**C4** - Profile print body is the host template's HTML with `data` equal to `profilePrintData()` (PT-04, AC 4)
Proof: run unit | ✓ print template > renders the host template on the profile print route

**C5** - An async template's resolved HTML is the response (PT-05, AC 5)
Proof: run unit | ✓ print template > awaits an async template

**C6** - Both routes send `Cache-Control: no-store` and `X-Robots-Tag: noindex`, custom or default (PT-06, AC 6)
Proof: run unit | ✓ print template > keeps no-store and noindex with and without a custom template

**C7** - A throwing or rejecting template gives the central 500 and never the default page (PT-07, AC 7)
Proof: run unit | ✓ print template > answers 500 when the template fails and does not fall back

**C8** - `printData` returns headline, summary and items in stored order, items without `id`/`sourceId` (PT-08, AC 1)
Proof: run unit | ✓ resume print data > returns the resume document in stored order without ids

**C9** - `profilePrintData` returns Profile headline/summary and library items in order (PT-09, AC 2)
Proof: run unit | ✓ resume print data > returns the profile headline, summary and library items

**C10** - No headline, summary or items gives `empty: true` (PT-10, AC 3)
Proof: run unit | ✓ resume print data > marks a resume with no content as empty

**C11** - `PrintData` has no `bodyHtml` and no rendered markdown (PT-11, AC 4)
Proof: run unit | ✓ resume print data > carries no body html or markdown

**C12** - Header comes from `contactFor("print")`, filtered by header fields, entries with `key`, `label`, `value` (PT-12, AC 5)
Proof: run unit | ✓ resume print data > builds the header with key, label and value from the print fields

**C13** - A Personal Info value in headline, summary, text or a bullet adds its label to `warnings` (PT-13, AC 6)
Proof: run unit | ✓ resume print data > warns about a personal info value in any printed field

**C14** - `**b**` and `__c__` render as `<strong>` (PT-14, AC 1)
Proof: run unit | ✓ Inline > renders strong from double stars and double underscores

**C15** - `*b*` and `_c_` render as `<em>` (PT-15, AC 2)
Proof: run unit | ✓ Inline > renders em from single stars and single underscores

**C16** - `` `x` `` renders `<code>x</code>` with nothing parsed inside (PT-16, AC 3)
Proof: run unit | ✓ Inline > renders code without parsing markdown inside

**C17** - `[label](https://example.com)` renders an `<a>` with `href` and `rel="noopener noreferrer"` (PT-17, AC 4)
Proof: run unit | ✓ Inline > renders a safe link with noopener noreferrer

**C18** - A non-http/https/mailto link renders the label only, no `<a>` (PT-18, AC 5)
Proof: run unit | ✓ Inline > drops links with an unsafe scheme

**C19** - Strong and em nest in each other and inside link labels (PT-19, AC 6)
Proof: run unit | ✓ Inline > nests strong and em inside each other and inside links

**C20** - `\*x\*` renders literal stars without backslashes (PT-20, AC 7)
Proof: run unit | ✓ Inline > renders escaped markers literally

**C21** - An unclosed marker renders as literal text (PT-21, AC 8)
Proof: run unit | ✓ Inline > keeps unmatched markers as text

**C22** - `<script>` and any HTML are escaped (PT-22, AC 9)
Proof: run unit | ✓ Inline > escapes html

**C23** - Bare URL, `~~x~~` and `![alt](src)` render as escaped literals (PT-23, AC 10)
Proof: run unit | ✓ Inline > leaves autolinks, strikethrough and images as text

**C24** - Entry exports `Inline`, `Text`, `dateRange`, `groupByKind` and the print types without importing `admin/` (PT-24, AC 11)
Proof: run unit | ✓ print package > exports the print api without importing admin

**C25** - Without `printTemplate` both routes render the default template (PT-25, AC 1)
Proof: run unit | ✓ admin print > renders the default template on both routes when no template is set

**C26** - Default template uses `printCss` with `@page` from `pageSize`, the favicon, the header, and `chrome` first in `<body>` (PT-26, AC 2)
Proof: run unit | ✓ default print template > keeps the stylesheet, favicon, header and chrome first

**C27** - Default template's visible text equals today's for the baseline resume (PT-27, AC 3)
Proof: run unit | ✓ print baseline > keeps the visible text of the print view

**C28** - An empty resume shows "This resume is empty" (PT-28, AC 4)
Proof: run unit | ✓ default print template > shows This resume is empty

**C29** - Chrome holds the print button, back link, headers tip and `print.js` script (PT-29, AC 1)
Proof: run unit | ✓ print chrome > holds the button, back link, tip and script

**C30** - Warnings banner is in chrome only when `warnings` is non-empty (PT-30, AC 2)
Proof: run unit | ✓ print chrome > shows the warnings banner only when there are warnings

**C31** - Every chrome element carries `screen-only` (PT-31, AC 3)
Proof: run unit | ✓ print chrome > marks every element screen-only

**C32** - A template without `chrome` still gets 200 with its HTML (PT-32, AC 4)
Proof: run unit | ✓ print template > responds 200 when the template omits chrome

**C33** - `hono` is a peer (`^4.13.21`) and dev dependency, not a dependency (PT-33, AC 1)
Proof: run unit | ✓ print package > lists hono as a peer and dev dependency only

**C34** - README documents `printTemplate`, `jsxImportSource: "hono/jsx"`, `Inline`, `dateRange` and `chrome` (PT-34, AC 2)
Proof: run unit | ✓ print package > documents the print template api in the readme

**C35** - README shows a template file starting with the `@jsxImportSource hono/jsx` pragma (PT-35, AC 3)
Proof: run unit | ✓ print package > shows the jsx pragma for react apps in the readme

**C36** - `<Text text="a\n\nb" />` renders `<p>a</p><p>b</p>` (PT-36, AC 1)
Proof: run unit | ✓ Text > splits blank lines into paragraphs

**C37** - Consecutive `- ` lines render one `<ul>` with one `<li>` each, prefix removed (PT-37, AC 2)
Proof: run unit | ✓ Text > renders dash lines as one list

**C38** - A single line break renders `a<br/>b` in one `<p>` (PT-38, AC 3)
Proof: run unit | ✓ Text > renders a single line break as br

**C39** - Each paragraph or list line renders as `<Inline>` renders it (PT-39, AC 4)
Proof: run unit | ✓ Text > renders inline markdown in paragraphs and list lines

**C40** - Empty or whitespace `text` renders nothing (PT-40, AC 5)
Proof: run unit | ✓ Text > renders nothing for blank text

**C41** - Default template groups with `groupByKind`, skips empty groups, uses `dateRange` and `<Text>` (PT-41, AC 4)
Proof: run unit | ✓ default print template > groups items by kind with dates and text

**C42** - GLOSSARY defines Print Template and Print Chrome (PT-42, AC 4)
Proof: run unit | ✓ print package > defines Print Template and Print Chrome in the glossary

**C43** - A Personal Info value in an item's title, organisation, location, level or skills adds its label to `warnings` (PT-43, AC 7)
Proof: run unit | ✓ resume print data > warns about a personal info value in item meta and skills

**C44** - `printTemplate: null` resolves to unset (PT-44, AC 8)
Proof: run unit | ✓ config > treats a null printTemplate as unset

**C45** - Default template shows a language and its level on one line in the `<h3>`, level italic grey, no level → title only (PT-45, AC 5)
Proof: run unit | ✓ default print template > shows a language and its level on one line

---

## Handoff

The feature's live state, written as it happens - a compaction gives no warning.

**Settled mid-build:** Verifier round 1 F3 and F5, user: "Yes, both" - PT-38 expects `<br/>` (AD-015); `printTemplate: null` means unset (AD-016). Otherwise none from the user. Batch 1 deviations (worker, no user decision needed): `refineItem` rejects `- ` lines in item `text`, so the baseline puts the list in `summary`; headline and summary render through `<Text>`; Hono serialises `<br>` as `<br/>` (PT-38 test asserts `<br/>`); `metaLine` loosened like `dateRange`; `printCss` moved to `src/print/style.ts`; `print.js` script moved into chrome; `JSX` type comes from `hono/jsx/jsx-runtime`.
**Dispatched:** batch 1 (Phases 1–2, T1–T7, sonnet) at HEAD b203ba0 - returned (T1–T7 done, 616d862..133c47c); batch 2 (Phase 3, T8–T13, sonnet) at HEAD 133c47c - returned (T8–T13 done, 8414951..3f2c451); Verifier round 1 at HEAD 3f2c451 - returned FAIL (6 findings); all closed 5d13169..ef8b0a5; round 2 = check_proofs only (no second Verifier)
**Walked:** none - no new screen; the print page is covered by tests and no capture is cited.

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3

Phase 1:  T1 → T2 → T3 → T4
Phase 2:  T5 → T6 → T7
Phase 3:  T8 → T9 → T10 → T11 → T12 → T13
```

Execution is strictly sequential. 13 tasks pack into two batches (Phase 1 + 2 = 7 tasks; Phase 3 = 6 tasks), so Execute offers batch sub-agents first.
