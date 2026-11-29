# Early Career Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/early-career/design.md`
**Status**: Approved
**Approved**: 2026-11-29 - user: "approve but do not implement yet"
**Build**: `pnpm build; pnpm typecheck; pnpm lint`
**Run unit**: `pnpm vitest run --project unit test/unit/services test/unit/print test/unit/admin test/unit/scripts --reporter=verbose`
**Run int**: `pnpm vitest run --project integration test/integration/routes/resumes.test.ts --reporter=verbose`

Implementation notes for the builder:

- Build on top of the `print-template-restyle` commits on `feat/tailor-rewrite`; `src/print/default-template.tsx` and `src/print/style.ts` are shared with it.
- The captures in `captures/` are git-ignored (Owner's personal data, "Local only"). Pictures are taken from the dev DB library, whose content matches the capture.
- Tests that assert the 15-year collapse (`test/unit/services/tailor/assessment.test.ts` "old role collapse", `test/unit/services/resume.assessment.test.ts`, `test/unit/admin/assessment-panels.test.tsx`, `test/unit/scripts/verify-tailor.test.ts`) and course/skill-group restores describe behaviour this spec removes: rewrite them to EC-30, EC-31, EC-38 and the Early Career check, never delete them silently.
- After T9, run `pnpm db:seed` on the dev DB so the stored tailor prompt matches `DEFAULT_TAILOR_SYSTEM_PROMPT` before the walk.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CLAUDE.md` (Commands, Architecture, "Tests use a recording mock model"), `vitest.config.ts` (projects unit/integration, no coverage threshold).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Settings keys and service (`src/services/settings*.ts`) | unit | 1:1 to EC-01..05, EC-33, EC-34; every bound and the `off` sentinel | `test/unit/services/settings.service.test.ts` | `pnpm test:unit` |
| Tailor pure modules (`src/services/tailor/*`) | unit | 1:1 to EC-06..10, EC-25..32, EC-35..38; boundary year; empty and unknown skill paths | `test/unit/services/tailor/*.test.ts` | `pnpm test:unit` |
| Resume service (`src/services/resume.service.ts`) | unit + integration | generate wiring with the mock model (EC-10, EC-11, EC-19, EC-35); editItem/addItem flag (EC-13, edge 6); print data (EC-20, EC-41) | `test/unit/services/resume*.test.ts`, `test/integration/routes/resumes.test.ts` | `pnpm test:unit && pnpm test:int` |
| Career markdown (`src/services/career/markdown.ts`) | unit | EC-17, EC-18; library markdown unchanged | `test/unit/services/career/markdown.test.ts`, `test/unit/services/recruiter-chat.resume-context.test.ts` | `pnpm test:unit` |
| Print module (`src/print/*`) | unit | EC-14..16, EC-21..24, EC-40; edge cases 3..5; profile print unchanged | `test/unit/print/*.test.ts(x)` | `pnpm test:unit` |
| Admin views and routes (`src/admin/settings/*`, `src/admin/resumes/*`, `src/admin/career/view.tsx`) | unit | EC-04, EC-12, EC-13 (markup and route form handling) | `test/unit/admin/settings.test.tsx`, `test/unit/admin/resumes.test.tsx` | `pnpm test:unit` |
| Live-model verifier script (`scripts/verify-tailor-checks.ts`) | unit | Early Career check replaces the collapse check | `test/unit/scripts/verify-tailor.test.ts` | `pnpm test:unit` |
| Screens (resume Print View in Chrome) | browser picture | `resume-p1.running.png`, `resume-p2.running.png` retaken at the capture size | `.specs/features/early-career/captures/` | walk |
| Docs (`GLOSSARY.md`, `README.md`) | none | build gate only | - | build gate only |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit tests only | `pnpm test:unit` |
| Full | After tasks touching the resume service or routes | `pnpm test:unit && pnpm test:int` |
| Build | After phase completion or docs-only tasks | `pnpm build && pnpm typecheck && pnpm lint && pnpm test` |

---

## Execution Plan

### Phase 1: Settings and document

```
T1 → T2 → T3
```

### Phase 2: Tailor

```
T4 → T5 → T6 → T7 → T8 → T9
```

### Phase 3: Output

```
T10 → T11 → T12 → T13
```

### Phase 4: Editor and docs

```
T14 → T15 → T16
```

---

## Task Breakdown

### T1: Resume settings in the service

**What**: Add `resume.earlyCareerYear` (default 2007, sentinel `off`, 1950..2100) and `resume.olderRoleBullets` (empty default, 1..10) with `earlyCareerYear()`, `olderRoleBullets()` and validation in `set`.
**Where**: `src/services/settings.service.ts` (keys in `src/services/settings-keys.ts`)
**Depends on**: None
**Reuses**: `REASONING_NOT_SENT` sentinel pattern, `PAGE_SIZE_KEY` validation, `MIN_YEAR`/`MAX_YEAR`
**Requirement**: EC-01, EC-02, EC-03, EC-05, EC-33, EC-34

**Done when**:

- [x] Tests named in C1, C2, C3, C4b, C5, C33, C34 pass
- [x] `SETTINGS_KEYS` lists both keys
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(settings): add early career year and older role bullets`

---

### T2: Resume settings in the admin Settings page

**What**: Two rows beside Page size: Early Career year (default 2007 / Off / a year) and Max bullets for older roles (empty = no limit), posting to the existing settings route.
**Where**: `src/admin/settings/view.tsx` (row data in `src/admin/settings/routes.ts`)
**Depends on**: T1
**Reuses**: the page-size `Row` shape
**Requirement**: EC-01, EC-02, EC-04, EC-05, EC-33

**Done when**:

- [x] Tests named in C4 and C33b pass; an invalid value shows the service error
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(admin): edit the resume settings`

---

### T3: Optional Early Career mark on resume items

**What**: `DocumentItemSchema` gains `earlyCareer: z.boolean().optional()`; `version` stays 2.
**Where**: `src/services/tailor/document.ts`
**Depends on**: T2
**Reuses**: `CareerItemObject.extend`
**Requirement**: EC-09, edge case 1

**Done when**:

- [x] Test named in C42 passes; a document with `earlyCareer: true` round-trips
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): allow an early career mark on resume items`

---

### T4: Early Career ids and layout rules

**What**: New `earlyCareerIds(library, year)` and `layoutRules({ earlyCareerTags, maxOlderBullets })`.
**Where**: `src/services/tailor/layout.ts` (new)
**Depends on**: None (phase 1 done)
**Reuses**: `annotate` tags
**Requirement**: EC-06, EC-07, EC-08, EC-10, EC-35, EC-36

**Done when**:

- [x] Tests named in C6, C7, C8, C10, C35, C36, C43 pass (`test/unit/services/tailor/layout.test.ts`, describe `early career layout`)
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): pick early career roles and write the layout rules`

---

### T5: Skill groups in the model reply, checked against the library

**What**: `TailorOutputSchema` gains required `skill_groups`; new `checkSkillGroups(groups, library)`; the default mock reply carries `skill_groups`.
**Where**: `src/services/tailor/skills.ts` (new; schema field in `src/services/tailor/output.ts`, fixture in `test/support/mock-llm.ts`)
**Depends on**: T4
**Reuses**: the known-skill lookup of `filterMissingSkills`
**Requirement**: EC-25, EC-26, EC-27, EC-28, EC-29

**Done when**:

- [x] Tests named in C25, C26, C27, C28, C29 pass (`test/unit/services/tailor/skills.test.ts`, describe `resume skill groups`)
- [x] Gate check passes: `pnpm test:unit && pnpm test:int`

**Tests**: unit
**Gate**: full
**Commit**: `feat(tailor): let the model regroup skills from the library`

---

### T6: Assemble without course and skill-group restores

**What**: `RESTORED_KINDS` drops `course` and `skill_group`; `skill_group` entries in `items` are ignored; the checked skill groups are appended.
**Where**: `src/services/tailor/assemble.ts`
**Depends on**: T5
**Reuses**: `orderStack`, bullet slicing
**Requirement**: EC-25, EC-30, EC-32, EC-37

**Done when**:

- [x] Tests named in C30, C32, C37 pass; course/skill-group restore tests rewritten to EC-30
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): stop restoring courses and skill groups`

---

### T7: Finish marks Early Career and notes left-out courses

**What**: `finish` takes `{ earlyCareer: Set<string> }`, calls `markEarlyCareer` and `courseNotes`; `collapseOldRoles`, `COLLAPSE_YEARS` and `collapsed` are removed.
**Where**: `src/services/tailor/finish.ts` (helpers removed from `src/services/tailor/assessment.ts`)
**Depends on**: T6
**Reuses**: `describeItem`
**Requirement**: EC-06, EC-09, EC-31, EC-38

**Done when**:

- [x] Tests named in C9, C31, C38 pass; "old role collapse" tests rewritten to EC-38
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): mark early career roles and note left-out courses`

---

### T8: Live-model verifier checks Early Career instead of the collapse

**What**: The old-role check in the verifier script asserts the fixture role is marked Early Career, not collapsed.
**Where**: `scripts/verify-tailor-checks.ts`
**Depends on**: T7
**Reuses**: existing check structure
**Requirement**: EC-06, EC-38

**Done when**:

- [x] Test named in C44 passes
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `test(tailor): verify early career marks in the live-model check`

---

### T9: Generate wires settings, rules and prompt

**What**: `generate` reads both settings, appends `layoutRules` to the system prompt, passes the Early Career ids to `finish`; rubric rules 5/6 and `DEFAULT_TAILOR_SYSTEM_PROMPT` lose "keep every course/skill group", "return every stack entry" and the 15-year rule.
**Where**: `src/services/resume.service.ts` (prompt text in `src/services/tailor/rubric.ts`, `src/llm/default-prompts.ts`)
**Depends on**: T8
**Reuses**: `TAILOR_ASSESSMENT_RULES` append pattern
**Requirement**: EC-06, EC-10, EC-11, EC-19, EC-35, EC-36

**Done when**:

- [x] Tests named in C10b, C11, C19, C35b pass; rubric tests updated to the new rule 5
- [x] Gate check passes: `pnpm test:unit && pnpm test:int`

**Tests**: unit + integration
**Gate**: full
**Commit**: `feat(resumes): apply the early career layout when generating`

---

### T10: Resume flag in print data

**What**: `PrintData.document` (`"resume"` | `"profile"`) and `PrintItem.earlyCareer`, set by `printData`/`profilePrintData`.
**Where**: `src/services/resume.service.ts` (types in `src/print/template.ts`)
**Depends on**: None (phases 1-2 done)
**Reuses**: `toPrintItem`, `buildPrint`
**Requirement**: EC-20, EC-41

**Done when**:

- [x] Tests named in C20, C41 pass
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): tell templates a resume from the profile`

---

### T11: Resume print sections

**What**: Pure `resumeSections`, `earlyCareerLine`, `educationLine`, `languagesLine`.
**Where**: `src/print/sections.ts` (new)
**Depends on**: T10
**Reuses**: `groupByKind`, `dateRange`
**Requirement**: EC-14, EC-15, EC-21, EC-22, EC-40, edge cases 3..5

**Done when**:

- [x] Tests named in C14b, C21b, C22b, C45, C46 pass (`test/unit/print/sections.test.ts`, describe `resume print sections`)
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): build the resume sections`

---

### T12: Default template prints the resume layout

**What**: On `document === "resume"` the default template renders `resumeSections` (Early Career, Education & Certification, Courses, one-line Languages, Stack lines kept); the profile print is unchanged.
**Where**: `src/print/default-template.tsx` (styles in `src/print/style.ts`)
**Depends on**: T11
**Reuses**: `ItemView`, `Inline`
**Requirement**: EC-14, EC-15, EC-16, EC-21, EC-22, EC-23, EC-24, EC-39, EC-40

**Done when**:

- [x] Tests named in C15, C16, C23, C24, C40, C47 pass
- [ ] `captures/resume-p1.running.png` and `captures/resume-p2.running.png` taken from a resume generated on the dev library (`.specs/features/early-career/captures/resume-p1.png`, `.specs/features/early-career/captures/resume-p2.png`)
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(print): print early career and the short resume sections`

---

### T13: Early Career in resume markdown

**What**: `renderItemsMarkdown` writes `## Early Career` after Experience for marked items; library markdown unchanged.
**Where**: `src/services/career/markdown.ts`
**Depends on**: T12
**Reuses**: `renderItem`, `groupByKind`
**Requirement**: EC-17, EC-18

**Done when**:

- [x] Tests named in C17, C18 pass
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(resumes): add an Early Career section to resume markdown`

---

### T14: Resume service keeps the mark on edit and add

**What**: `editItem` and `addItem` store `earlyCareer` from the posted `earlyCareer` field for experience items.
**Where**: `src/services/resume.service.ts`
**Depends on**: None (phases 1-3 done)
**Reuses**: `itemFromForm`, `normalizeItem`
**Requirement**: EC-13, edge case 6

**Done when**:

- [x] Tests named in C13, C13b, C48 pass
- [x] Gate check passes: `pnpm test:unit && pnpm test:int`

**Tests**: unit + integration
**Gate**: full
**Commit**: `feat(resumes): store the early career mark from the item form`

---

### T15: Early Career checkbox in the resume editor

**What**: `ItemForm` renders an "Early Career" checkbox when `FormView.earlyCareer` is set (resume experience items only); marked rows show "Early Career" in their meta.
**Where**: `src/admin/career/view.tsx` (form view data in `src/admin/resumes/routes.ts`)
**Depends on**: T14
**Reuses**: the `current` checkbox markup
**Requirement**: EC-12, EC-13

**Done when**:

- [x] Tests named in C12, C13c pass; the library item form shows no checkbox
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(admin): toggle early career on a resume role`

---

### T16: Docs

**What**: GLOSSARY defines Early Career (resume-only; Settings year); README lists both settings and the `pnpm db:seed` prompt refresh.
**Where**: `GLOSSARY.md` (and `README.md`)
**Depends on**: T15
**Reuses**: existing glossary entry format
**Requirement**: EC-01, EC-33

**Done when**:

- [x] Build gate passes: `pnpm build && pnpm typecheck && pnpm lint && pnpm test`

**Tests**: none
**Gate**: build
**Commit**: `docs: describe early career and the resume settings`

---

## Checks

**C1** - With no override, the Early Career year is 2007 (EC-01, AC 1)
Proof: run unit | ✓ SettingsService > early career year defaults to 2007

**C2** - Saving 2013 stores it and `earlyCareerYear()` returns 2013 (EC-02, AC 1)
Proof: run unit | ✓ SettingsService > stores an early career year from 1950 to 2100

**C3** - Saving 1949, 2101, `abc` or `2007.5` throws a ValidationError naming "Early Career" and keeps the previous value (EC-03, AC 1)
Proof: run unit | ✓ SettingsService > rejects an early career year outside 1950 to 2100

**C4** - With the override `off`, the Settings page shows Early Career as Off (EC-04, AC 1)
Proof: run unit | ✓ admin settings > shows the early career year as off

**C4b** - With the override `off`, `earlyCareerYear()` returns null (EC-04, AC 1)
Proof: run unit | ✓ SettingsService > early career year off returns null

**C5** - Clearing the value deletes the override and `earlyCareerYear()` returns 2007 again (EC-05, AC 1)
Proof: run unit | ✓ SettingsService > clearing the early career year restores 2007

**C6** - With year 2007, roles ended 2003 and 2007 are picked and a role ended 2013 is not (EC-06, AC 1)
Proof: run unit | ✓ early career layout > picks ended roles whose end year is at or before the setting

**C7** - A current role ending 2000 and a role with no end year are never picked (EC-07, AC 1)
Proof: run unit | ✓ early career layout > never picks a current role or one without an end year

**C8** - With the year null (off), no role is picked (EC-08, AC 1)
Proof: run unit | ✓ early career layout > picks nothing while the setting is off

**C9** - An Early Career item in the finished document has `earlyCareer: true` and the library's title, organisation, location and dates (EC-09, AC 1)
Proof: run unit | ✓ finish > keeps early career roles with the library title, organisation, location and dates

**C10** - The layout rules name each Early Career tag and ask for one one-sentence highlight bullet each (EC-10, AC 1)
Proof: run unit | ✓ early career layout > lists the early career tags and asks one highlight bullet each

**C10b** - The recorded tailor request's system prompt contains the layout rules with the tags of the library roles ended at or before the setting (EC-10, AC 1)
Proof: run unit | ✓ resume service > sends the early career tags in the tailor system prompt

**C11** - A resume generated with year 2007, then the year set to 2013, keeps UOL unmarked and Crefisa marked in the stored document (EC-11, AC 1)
Proof: run int | ✓ resumes with database > keeps early career marks after the year setting changes

**C12** - The edit form of a resume experience item shows an "Early Career" checkbox, ticked when the item is marked (EC-12, AC 1)
Proof: run unit | ✓ admin resumes > offers an Early Career checkbox on a resume experience item

**C13** - Saving an experience item with `earlyCareer=on` stores `earlyCareer: true`; without it stores `false` (EC-13, AC 1)
Proof: run unit | ✓ resume service > stores the early career mark from the item form

**C13b** - Editing only the title of a marked item with the box ticked keeps it marked (EC-13, AC 1)
Proof: run unit | ✓ resume service > keeps the early career mark when a marked item is edited

**C13c** - After saving, the resume editor row of a marked item shows "Early Career" (EC-13, AC 1)
Proof: run unit | ✓ admin resumes > shows Early Career on a marked row

**C14** - The resume Print View shows the Early Career section as drawn in `resume-p2.png` (EC-14, AC 1)
Proof: browser captures/resume-p2.running.png

**C14b** - An Early Career line reads `**Software Engineer**, Crefisa S/A, São Paulo (2003 – 2007): ` followed by the first bullet only (EC-14, AC 1)
Proof: run unit | ✓ resume print sections > writes an early career line with the first bullet

**C15** - On a resume print, a marked role is not inside the Experience section (EC-15, AC 1)
Proof: run unit | ✓ default print template > leaves early career roles out of Experience on a resume

**C16** - A resume print with no marked item has no "Early Career" heading (EC-16, AC 1)
Proof: run unit | ✓ default print template > prints no Early Career heading without early career items

**C17** - The resume markdown has `## Early Career` right after the Experience section, holding the marked roles in the Experience item format, and Experience omits them (EC-17, AC 1)
Proof: run unit | ✓ library markdown > writes an Early Career section after Experience for marked items

**C18** - The recruiter chat body built from a resume with marked roles has `## Early Career` after Experience (EC-18, AC 1)
Proof: run unit | ✓ recruiter chat service resume context > sends an Early Career section after Experience

**C19** - With Early Career roles, no Personal Info Field value appears in the recorded tailor request (EC-19, AC 1)
Proof: run unit | ✓ resume service pii > keeps personal info out of a request with early career roles

**C20** - Resume print data has `document: "resume"` and marked items `earlyCareer: true`; profile print data has `document: "profile"` and every item `earlyCareer: false`, with every existing field still present (EC-20, AC 1)
Proof: run unit | ✓ resume print data > tells a resume from the profile and marks early career items

**C21** - The resume Print View shows "Education & Certification" as drawn in `resume-p2.png` (EC-21, AC 1)
Proof: browser captures/resume-p2.running.png

**C21b** - Education and certification lines read `**Title**, Organisation (years)`, with ` (years)` left out when the item has no dates (EC-21, AC 1)
Proof: run unit | ✓ resume print sections > writes education and certification lines

**C22** - The resume Print View shows languages on one line as drawn in `resume-p2.png` (EC-22, AC 1)
Proof: browser captures/resume-p2.running.png

**C22b** - Languages read `English (C1) · Portuguese (Native) · Dutch`, a language without a level shown by its title alone (EC-22, AC 1)
Proof: run unit | ✓ resume print sections > joins languages on one line

**C23** - The profile print renders Experience, Education, Certifications, Courses and Languages with the same markup as before this feature (EC-23, AC 1)
Proof: run unit | ✓ default print template > prints the profile sections as before

**C24** - A resume print shows a Stack line under a role with a stack (EC-24, AC 1)
Proof: run unit | ✓ default print template > prints Stack lines on a resume

**C25** - Returned groups "Leadership" and "Backend" are stored with those titles in that order (EC-25, AC 1)
Proof: run unit | ✓ resume skill groups > keeps the model's group titles and order

**C26** - An entry `Kubernetes Wizardry` that no library skill group or stack holds is left out (EC-26, AC 1)
Proof: run unit | ✓ resume skill groups > drops an entry the library does not hold

**C27** - A returned `postgresql` is stored as the library's `PostgreSQL` (EC-27, AC 1)
Proof: run unit | ✓ resume skill groups > writes the library spelling

**C28** - A group whose every entry is unknown is left out (EC-28, AC 1)
Proof: run unit | ✓ resume skill groups > drops a group left empty

**C29** - With no returned group keeping an entry, the library's skill groups are stored unchanged (EC-29, AC 1)
Proof: run unit | ✓ resume skill groups > falls back to the library groups when none survive

**C30** - A library course the model leaves out is not in the document (EC-30, AC 1)
Proof: run unit | ✓ assemble v2 > does not restore a course the model left out

**C31** - Each left-out course gives one Omission `{ what: "Kotlin for Java Developers at Coursera", reason: "Left out for this job." }` (EC-31, AC 1)
Proof: run unit | ✓ finish > lists each left-out course as an omission by title and organisation

**C32** - Experience, education, certification and language items the model leaves out are restored (EC-32, AC 1)
Proof: run unit | ✓ assemble v2 > restores experience, education, certification and language items

**C33** - With no override, `olderRoleBullets()` returns null (EC-33, AC 1)
Proof: run unit | ✓ SettingsService > older role bullets is empty by default

**C33b** - The Settings page shows the older-role bullets field empty with "No limit" when unset (EC-33, AC 1)
Proof: run unit | ✓ admin settings > shows older role bullets as no limit

**C34** - Saving 0, 11 or `abc` throws a ValidationError naming "Max bullets for older roles" and keeps the previous value (EC-34, AC 1)
Proof: run unit | ✓ SettingsService > rejects older role bullets outside 1 to 10

**C35** - With N = 2 the layout rules ask for 1 to 2 bullets on roles that are neither current nor Early Career (EC-35, AC 1)
Proof: run unit | ✓ early career layout > asks for 1 to N bullets on older roles when set

**C35b** - With the setting at 2, the recorded tailor system prompt holds the 1 to 2 bullet rule (EC-35, AC 1)
Proof: run unit | ✓ resume service > sends the older role bullet rule when set

**C36** - With N null the layout rules hold no older-role bullet rule (EC-36, AC 1)
Proof: run unit | ✓ early career layout > adds no older role bullet rule when unset

**C37** - A reply with 4 bullets on an older role whose library has 5 stores 4, whatever the setting (EC-37, AC 1)
Proof: run unit | ✓ assemble v2 > keeps every returned bullet up to the library count

**C38** - A role ended 30 years ago with 4 returned bullets keeps 4 and gives no age Omission (EC-38, AC 1)
Proof: run unit | ✓ finish > never shortens a role because of its age

**C39** - The resume Print View shows the header, Professional Summary and Experience as drawn in `resume-p1.png`, apart from Stack lines (EC-39, AC 1)
Proof: browser captures/resume-p1.running.png

**C40** - On a resume print, courses sit in their own "Courses" section and not in "Education & Certification" (EC-40, AC 1)
Proof: run unit | ✓ default print template > prints courses in their own Courses section on a resume

**C41** - Resume print data carries courses with `kind: "course"` (EC-41, AC 1)
Proof: run unit | ✓ resume print data > keeps courses as kind course

**C42** - A stored v2 document with no `earlyCareer` field parses and every item reads as not Early Career (edge case 1)
Proof: run unit | ✓ resume document v2 > parses items without an early career mark

**C43** - A role whose end year equals the setting is picked (edge case 2)
Proof: run unit | ✓ early career layout > picks a role ending in the setting year

**C44** - The live-model verifier passes when the fixture's old role is marked Early Career and fails when it is not (EC-06, AC 1)
Proof: run unit | ✓ verify tailor > checks the old role is marked early career

**C45** - An Early Career role without bullets prints `**Title**, Company, City (years)` with no colon (edge case 3)
Proof: run unit | ✓ resume print sections > writes an early career line without a colon when it has no bullet

**C46** - An Early Career role without a location prints no `, City` part (edge case 4)
Proof: run unit | ✓ resume print sections > leaves the city out of an early career line without location

**C47** - A resume with no education or certification item prints no "Education & Certification" heading (edge case 5)
Proof: run unit | ✓ default print template > prints no Education & Certification heading without those items

**C48** - Saving a current role with `earlyCareer=on` stores the mark (edge case 6)
Proof: run unit | ✓ resume service > stores the early career mark on a current role

---

## Handoff

**Settled mid-build:** none
**Dispatched:** Verifier and screens sub-agent, at 1aeb932 + this handoff commit, 2026-11-29
**Walked:** Admin at http://localhost:3001/admin/resumes, sign in; New resume with the Tech Lead job description, Create (it generates); open the resume, click Print; viewport 892x1262; capture 1 is the top of the page (`resume-p1.running.png`), capture 2 is scrolled until the Early Career heading is at the top (`resume-p2.running.png`).

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3 → Phase 4

Phase 1:  T1 ------→ T2 ------→ T3
Phase 2:  T4 ------→ T5 ------→ T6 ------→ T7 ------→ T8 ------→ T9
Phase 3:  T10 -----→ T11 -----→ T12 -----→ T13
Phase 4:  T14 -----→ T15 -----→ T16
```
