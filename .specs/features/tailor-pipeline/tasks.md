# Tailor Pipeline Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/tailor-pipeline/design.md`
**Status**: Approved
**Approved**: 2026-12-04 - user: "Aprovar tasks"
**Build**: `pnpm build; pnpm typecheck; pnpm lint`
**Run unit**: `pnpm vitest run --project unit test/unit/services test/unit/admin test/unit/config.test.ts test/unit/examples --reporter=verbose`
**Run int**: `pnpm vitest run --project integration test/integration/repositories/resume.repository.test.ts --reporter=verbose`

Implementation notes for the builder:

- The migration (T5) is generated with `pnpm db:generate` on `main` and committed alone (AD-003); no other branch may add a migration meanwhile.
- `ResumeService.generate(id, customInstructions?)` keeps its behaviour (T12): `test/unit/services/resume.service.test.ts` and `resume.assessment.test.ts` stay green unchanged as the regression net.
- Route tests that click Generate on a resume without a Job Analysis now reach the questions step (WRITE-12). T19 adds `resumeApp({ analysed: true })` / `resumeSetup({ analysed: true })`, which seed a stored analysis, and moves those tests onto it; never delete one silently.
- Test names below are the names to give the tests; each check's proof matches that name in the verbose output.
- The Success Criteria's real-model run (one saved posting, the Owner's library, `MODEL_ANALYZE` and `MODEL_TAILOR` set) is a manual step after T21, logged under Handoff `**Walked:**`.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CLAUDE.md` (Commands, Architecture, "Tests use a recording mock model"), `vitest.config.ts` (projects unit/integration, no coverage threshold).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Settings keys and service (`src/services/settings*.ts`) | unit | AREA-01, AREA-02: every fallback step, reasoning default, no temperature | `test/unit/services/settings.service.test.ts` | `pnpm test:unit` |
| Config and Node example (`src/config.ts`, `examples/node/server.ts`) | unit | AREA-01 (`models.analyze`), AREA-04 (env names) | `test/unit/config.test.ts`, `test/unit/examples/node-server.test.ts` | `pnpm test:unit` |
| Tailor pure modules (`src/services/tailor/{analysis,analysis-prompt,answers,coverage,pipeline-rules}.ts`) | unit | 1:1 to ANLZ-03..09, QUEST-01..03, 06, 08..11, WRITE-01..08, COV-01..04, COV-07; boundaries (8/9-word phrase, 5/6 questions, 500/501 chars, 69/70%, 0 evidenced); `C#`, `Node.js`, `CI/CD` keywords | `test/unit/services/tailor/*.test.ts` | `pnpm test:unit` |
| Resume service (`src/services/resume.service.ts`) | unit | `draft`/`store` split keeps `generate`; blocks in `tailorInput`; `jobAnalysis` parsing; WRITE-09, WRITE-10 | `test/unit/services/resume*.test.ts` | `pnpm test:unit` |
| Tailor service (`src/services/tailor.service.ts`) | unit | 1:1 to ANLZ-01, 02, 11..14, QUEST-05, 07, 12, WRITE-11, 12, COV-04..08, REAN-02, 03; edge cases 2, 3 | `test/unit/services/tailor.service.test.ts` | `pnpm test:unit` |
| Repository + schema (`src/repositories/resume.repository.ts`, `src/db/schema.ts`, `drizzle/`) | integration | `job_analysis` round trip and NULL default on existing rows | `test/integration/repositories/resume.repository.test.ts` | `pnpm test:int` |
| Admin views and routes (`src/admin/resumes/*`, `src/admin/settings/*`) | unit | Every route in scope: happy + error paths (ANLZ-02, 10..13, QUEST-04, 08..10, 13, COV-09, 10, REAN-01..03, AREA-03); edge cases 1, 4, 5 | `test/unit/admin/resume-pipeline*.test.tsx`, `test/unit/admin/settings.test.tsx` | `pnpm test:unit` |
| Docs (`GLOSSARY.md`, `README.md`, `.env.example`) | none | build gate only | - | build gate only |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit tests only | `pnpm test:unit` |
| Full | After tasks touching the schema or repository | `pnpm test:unit && pnpm test:int` |
| Build | After phase completion or docs-only tasks | `pnpm build && pnpm typecheck && pnpm lint && pnpm test` |

---

## Execution Plan

Phases are ordered and run sequentially - each phase completes before the next begins, and tasks within a phase execute in order.

### Phase 1: Foundation

`analyze` area, host config, Settings page, and the `job_analysis` column.

```
T1 → T4
T2 → T3
T5
```

### Phase 2: Pure tailor modules

```
T6 → T7
T6 → T9
T6 → T10
T8
T11
```

### Phase 3: Services

```
T5 → T12
T7 → T12
T9 → T12
T10 → T12
T11 → T12
T1 → T13
T6 → T13
T8 → T13
T12 → T13 → T14
T13 → T15
```

### Phase 4: Admin

```
T6 → T16
T6 → T17
T10 → T18
T13 → T19
T15 → T19
T16 → T19
T17 → T19
T18 → T19
T14 → T20
T19 → T20
```

### Phase 5: Docs

```
T21
```

---

## Task Breakdown

### T1: `analyze` model area in settings

**What**: Add `"analyze"` to `MODEL_AREAS`; `SettingsService.model("analyze")` falls back to the `tailor` model when no override and no config value exist; `DEFAULT_REASONING_EFFORTS.analyze = "low"`; no default temperature (AD-021).
**Where**: `src/services/settings.service.ts`
**Also**: the `MODEL_AREAS` and `DEFAULT_REASONING_EFFORTS` constants it reads in `settings-keys.ts`
**Depends on**: None
**Reuses**: `modelKey`, `DEFAULT_REASONING_EFFORTS`
**Requirement**: AREA-01, AREA-02

**Done when**:

- [x] Tests named in C53, C54 pass
- [x] `SETTINGS_KEYS` lists `model.analyze`, `temperature.analyze`, `reasoning.analyze`
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(settings): add the analyze model area`

---

### T2: `analyze` in the host config

**What**: `CurriculumApiConfig.models.analyze` and `temperatures.analyze` accepted and resolved.
**Where**: `src/config.ts`
**Depends on**: None
**Reuses**: existing `models` / `temperatures` schemas
**Requirement**: AREA-01

**Done when**:

- [x] Test named in C53b passes
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(config): accept an analyze model and temperature`

---

### T3: `MODEL_ANALYZE` in the Node example

**What**: `examples/node/server.ts` reads `MODEL_ANALYZE` and `TEMPERATURE_ANALYZE`; `.env.example` and README list them; the stale default-temperature comment in `.env.example` is corrected; README notes the host should allow requests of at least 120 s.
**Where**: `examples/node/server.ts`
**Depends on**: T2
**Reuses**: the other `MODEL_*` lines
**Requirement**: AREA-04

**Done when**:

- [x] Test named in C56 passes
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(examples): read MODEL_ANALYZE and TEMPERATURE_ANALYZE`

---

### T4: Job analysis row on the Settings page

**What**: The Settings page shows model, temperature and reasoning overrides for the `analyze` area, labelled "Job analysis".
**Where**: `src/admin/settings/routes.ts`
**Depends on**: T1
**Reuses**: the `MODEL_AREAS` loop at `routes.ts:40`
**Requirement**: AREA-03

**Done when**:

- [x] Test named in C55 passes
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(admin): show the job analysis model on the settings page`

---

### T5: `job_analysis` column

**What**: Nullable `job_analysis jsonb` on `tailored_resumes`, its migration from `pnpm db:generate`, and `ResumePatch.jobAnalysis`.
**Where**: `src/db/schema.ts`
**Depends on**: None
**Reuses**: the `structured` jsonb column pattern
**Requirement**: ANLZ-02 (storage)

**Done when**:

- [x] Test named in C2b passes
- [x] Migration `drizzle/0010_*.sql` adds only that column
- [x] Gate check passes: `pnpm test:unit && pnpm test:int`

**Tests**: integration
**Gate**: full
**Commit**: `feat(db): add job_analysis to tailored resumes`

---

### T6: Job Analysis schemas and code checks

**What**: `JobAnalysisOutputSchema`, `StoredAnalysisSchema`, `checkAnalysis` and `parseStoredAnalysis` as in the design.
**Where**: `src/services/tailor/analysis.ts`
**Depends on**: None
**Reuses**: `annotate` ids, `cleanLine`, `TailorOutputSchema` style
**Requirement**: ANLZ-03..09, QUEST-01, QUEST-02, edge case 4

**Done when**:

- [x] Tests named in C3..C9, C15, C16, E4a pass
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): add the job analysis schema and checks`

---

### T7: Job Analysis block for the writer

**What**: `analysisBlock(analysis, library)` renders the `JOB_ANALYSIS` data block, evidence named by `describeItem`, without the questions.
**Where**: `src/services/tailor/analysis.ts`
**Depends on**: T6
**Reuses**: `dataBlock`, `describeItem`
**Requirement**: WRITE-01

**Done when**:

- [x] Test named in C28 passes
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): render the job analysis block`

---

### T8: Analysis system prompt

**What**: `ANALYZE_SYSTEM_PROMPT`, reusing the exported `SHARED_RULES`, asking for every Job Analysis field and the question rules.
**Where**: `src/services/tailor/analysis-prompt.ts`
**Depends on**: None
**Reuses**: `SHARED_RULES` from `src/llm/default-prompts.ts` (exported)
**Requirement**: QUEST-03, ANLZ-03

**Done when**:

- [x] Test named in C17 passes
- [x] `test/unit/default-prompts-pii.test.ts` covers the new prompt
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): add the job analysis prompt`

---

### T9: Confirmed Facts

**What**: `checkAnswers` and `confirmedFactsBlock` as in the design.
**Where**: `src/services/tailor/answers.ts`
**Depends on**: T6
**Reuses**: `findPii`, `dataBlock`, `ValidationError`
**Requirement**: QUEST-06, QUEST-08..11

**Done when**:

- [x] Tests named in C20, C22..C25 pass
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): check answers into confirmed facts`

---

### T10: Keyword Coverage

**What**: `keywordCoverage`, `COVERAGE_THRESHOLD = 70` and `keywordsBlock`.
**Where**: `src/services/tailor/coverage.ts`
**Depends on**: T6
**Reuses**: `ResumeDocument`, `dataBlock`
**Requirement**: COV-01..04, COV-07

**Done when**:

- [x] Tests named in C40..C42, C43a, C46a pass
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): compute keyword coverage`

---

### T11: Pipeline writing rules

**What**: `pipelineRules({ hasFacts, positioning })` with the WRITE-02..08 rules.
**Where**: `src/services/tailor/pipeline-rules.ts`
**Depends on**: None
**Reuses**: `layoutRules` shape
**Requirement**: WRITE-02..08

**Done when**:

- [x] Tests named in C29..C35 pass
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): add the pipeline writing rules`

---

### T12: Writer split into draft and store

**What**: `ResumeService.draft(id, ctx?, attempts)`, `store(id, draft)`, `generate` = draft + store; `tailorInput` takes extra blocks; `Resume.jobAnalysis` parsed; `createAndGenerate` removed; with a context, the system prompt gets `pipelineRules` and the input gets the analysis, facts and keyword blocks.
**Where**: `src/services/resume.service.ts`
**Depends on**: T5, T7, T9, T10, T11
**Reuses**: today's `generate` loop and `finish`
**Requirement**: WRITE-09, WRITE-10

**Done when**:

- [x] Tests named in C36, C37 pass
- [x] `resume.service.test.ts` and `resume.assessment.test.ts` pass unchanged except for `createAndGenerate` callers
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `refactor(resumes): split the writer into draft and store`

---

### T13: TailorService.analyze

**What**: `TailorService` with `analyze(id)` (library and full-name checks, one retry, store on success only) and its container wiring.
**Where**: `src/services/tailor.service.ts`
**Depends on**: T12, T1, T6, T8
**Reuses**: `ResumeService` checks, `LlmService.generateObject`, `annotate`
**Requirement**: ANLZ-01, ANLZ-02, ANLZ-11, ANLZ-12, ANLZ-14, REAN-02, REAN-03, edge cases 2, 3

**Done when**:

- [x] Tests named in C1, C2, C11, C12, C14, C51, C52, E2, E3 pass
- [x] `container.ts` exposes `services.tailor`
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): analyze a job description before writing`

---

### T14: TailorService.generate

**What**: `generate(id, { answers | skip, customInstructions })`: analysis-first when none stored, facts stored before model calls, draft, coverage, one regeneration under 70%, store the best.
**Where**: `src/services/tailor.service.ts`
**Depends on**: T13
**Reuses**: `ResumeService.draft/store`, `checkAnswers`, `keywordCoverage`
**Requirement**: QUEST-05, QUEST-07, QUEST-12, WRITE-11, WRITE-12, COV-04..08

**Done when**:

- [x] Tests named in C19, C21, C26, C38, C39, C43, C44, C45, C46, C47 pass
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): write the resume from the job analysis`

---

### T15: TailorService.coverage

**What**: `coverage(resume, library)` returns the editor's coverage view, or `null` without analysis or document.
**Where**: `src/services/tailor.service.ts`
**Depends on**: T13
**Reuses**: `keywordCoverage`
**Requirement**: COV-09 (data)

**Done when**:

- [x] Test named in C48a passes
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(tailor): expose keyword coverage for the editor`

---

### T16: JobAnalysisPanel view

**What**: Panel listing requirements by priority with status, evidence labels, keywords, ATS phrases and company fields.
**Where**: `src/admin/resumes/analysis-view.tsx`
**Depends on**: T6
**Reuses**: `card-pad`, `section-title` classes, `AssessmentPanels` layout
**Requirement**: ANLZ-10

**Done when**:

- [x] Test named in C10 passes
- [x] `check-architecture.ts` passes (view is pure props)
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(admin): show the job analysis panel`

---

### T17: QuestionsPanel view

**What**: Questions form (open without document, collapsed `<details>` with one), "Generate resume" and "Skip questions", "No questions for this job", both buttons disabled while a request runs.
**Where**: `src/admin/resumes/questions-view.tsx`
**Depends on**: T6
**Reuses**: editor form markup, `hx-disabled-elt`
**Requirement**: QUEST-04, QUEST-13, edge cases 1, 5

**Done when**:

- [x] Tests named in C18, C27, E1, E5 pass
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(admin): show the clarifying questions`

---

### T18: CoveragePanel view

**What**: "Keyword coverage: <covered> of <total> must-haves (<percent>%)" with the uncovered must-haves and keywords, or "Keyword coverage: no evidenced must-haves", rendered inside `ResumeCards`.
**Where**: `src/admin/resumes/view.tsx`
**Depends on**: T10
**Reuses**: `ResumeCards`
**Requirement**: COV-07, COV-09

**Done when**:

- [x] Tests named in C46b, C48 pass
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(admin): show keyword coverage on the resume cards`

---

### T19: Create and analyze routes

**What**: `POST /resumes` creates then analyses (`?error=analyze` on failure); `POST /resumes/:id/analyze` for "Analyze" and "Re-analyze" (`hx-confirm` text of REAN-01; 503 toast on failure); `editor()` passes analysis, questions and coverage props, and `cardsFragment` passes coverage so card edits refresh it; test support gains `analysed: true` and writer-path route tests move onto it.
**Where**: `src/admin/resumes/routes.ts`
**Depends on**: T16, T17, T18, T13, T15
**Reuses**: `editor()`, `ErrorFragment`, `resumeApp`
**Requirement**: ANLZ-02, ANLZ-11, ANLZ-12, ANLZ-13, COV-10, REAN-01, REAN-02, REAN-03, edge case 4

**Done when**:

- [x] Tests named in C2a, C11a, C12a, C13, C49, C50, C50a, C52a, E4 pass
- [x] No existing route test deleted; moved tests listed in the commit body
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick
**Commit**: `feat(admin): analyze the job when a resume is created`

---

### T20: Generate route with answers

**What**: `POST /resumes/:id/generate` reads `answer.<qid>`, `skip` and `customInstructions`, calls `tailor.generate`, returns the Editor (questions step when it only analysed), 400 with the answer message on a rejected answer.
**Where**: `src/admin/resumes/routes.ts`
**Depends on**: T19, T14
**Reuses**: today's generate route error handling
**Requirement**: QUEST-05, QUEST-07, QUEST-08..10 (route)

**Done when**:

- [x] Tests named in C19a, C21a, C22a, C23a, C24a pass
- [x] Gate check passes: `pnpm build && pnpm typecheck && pnpm lint && pnpm test`

**Tests**: unit
**Gate**: build
**Commit**: `feat(admin): generate the resume from the clarifying answers`

---

### T21: Glossary terms

**What**: Add Job Analysis, Requirement Mapping, Clarifying Question, Confirmed Fact and Keyword Coverage to `GLOSSARY.md` as written in the spec's Glossary section.
**Where**: `GLOSSARY.md`
**Depends on**: None
**Reuses**: existing entry format
**Requirement**: spec Glossary

**Done when**:

- [x] The five entries exist with their _Avoid_ lists
- [x] Gate check passes: `pnpm build && pnpm typecheck && pnpm lint && pnpm test`

**Tests**: none
**Gate**: build
**Commit**: `docs(glossary): add the tailor pipeline terms`

---

## Checks

**C1** - Creating a resume makes one `analyze` call with the annotated Career Body and Job Description, and no tailor call (ANLZ-01, AC 1)
Proof: run unit | ✓ TailorService > analyze makes one analyze call and no tailor call

**C2** - A valid analysis is stored with its model id (ANLZ-02, AC 2)
Proof: run unit | ✓ TailorService > analyze stores the checked analysis with its model

**C2a** - Create redirects to the editor showing the Job Analysis panel and the questions step (ANLZ-02, AC 2)
Proof: run unit | ✓ resume pipeline routes > create redirects to the editor with the analysis and questions

**C2b** - `job_analysis` round-trips through the repository and is NULL on an existing row (ANLZ-02, AC 2)
Proof: run int | ✓ resume repository > stores and reads job_analysis

**C3** - The output schema requires every Job Analysis field, company fields included (ANLZ-03, AC 3)
Proof: run unit | ✓ job analysis > the output schema requires every field

**C4** - A requirement keeps at most 5 keywords of at most 60 characters, and one left with none fails the check (ANLZ-04, AC 4)
Proof: run unit | ✓ job analysis > keeps 1 to 5 keywords of at most 60 characters

**C5** - An ATS phrase of 9 words is dropped and one of 8 kept; phrases and verbs are capped at 15 (ANLZ-05, AC 5)
Proof: run unit | ✓ job analysis > drops ats phrases over 8 words and caps phrases and verbs at 15

**C6** - A stored requirement holds requirement, priority, evidence ids, evidence and status (ANLZ-06, AC 6)
Proof: run unit | ✓ job analysis > stores each requirement with its mapping

**C7** - An evidence id naming no library item is dropped and `cN` ids become library ids (ANLZ-07, AC 7)
Proof: run unit | ✓ job analysis > drops unknown evidence ids and maps the rest to library ids

**C8** - `match` or `partial` with no evidence left is stored as `none` (ANLZ-08, AC 8)
Proof: run unit | ✓ job analysis > stores a status without evidence as none

**C9** - `match` whose evidence is only skill groups is stored as `partial` (ANLZ-09, AC 9)
Proof: run unit | ✓ job analysis > downgrades a skill-group-only match to partial

**C10** - The panel names evidence as "Title at Organisation" and never prints a `cN` id or uuid (ANLZ-10, AC 10)
Proof: run unit | ✓ resume pipeline views > names evidence by title and organisation
Proof: run unit | ✓ resume pipeline routes > the editor names evidence by title and organisation

**C11** - Two invalid analysis replies leave the resume without a Job Analysis after exactly two calls (ANLZ-11, AC 11)
Proof: run unit | ✓ TailorService > retries an invalid analysis once and stores nothing

**C11a** - After that failure the editor shows "Analysis failed, try again" and an "Analyze" action (ANLZ-11, AC 11)
Proof: run unit | ✓ resume pipeline routes > create shows analysis failed with an analyze action

**C12** - A provider failure during analysis keeps the created resume (ANLZ-12, AC 12)
Proof: run unit | ✓ TailorService > keeps the resume when the provider fails during analysis

**C12a** - Create with a failing provider redirects with `?error=analyze` and the editor shows "Analysis failed, try again" (ANLZ-12, AC 12)
Proof: run unit | ✓ resume pipeline routes > create with a failing provider shows analysis failed

**C13** - "Analyze" on an unanalysed resume runs the analysis and shows the panel and questions (ANLZ-13, AC 13)
Proof: run unit | ✓ resume pipeline routes > analyze shows the analysis and questions

**C14** - The analysis call carries no Personal Info Field value nor the full name, and a leaked value blocks it (ANLZ-14, AC 14)
Proof: run unit | ✓ TailorService > the analysis call passes the pii guard
Proof: run unit | ✓ TailorService > the analysis call redacts the full name from the job description

**C15** - A question keeps text up to 300 characters, its requirement and one of the four kinds (QUEST-01, AC 1)
Proof: run unit | ✓ job analysis > keeps questions with text, requirement and kind

**C16** - Six questions are cut to the first five, numbered q1..q5 (QUEST-02, AC 2)
Proof: run unit | ✓ job analysis > keeps the first 5 questions as q1 to q5

**C17** - The analysis prompt asks for a positioning question only on a profile mismatch and an evidence question per skill-group-only must-have (QUEST-03, AC 3)
Proof: run unit | ✓ analysis prompt > states the positioning and evidence question rules

**C18** - An analysed resume without a document shows each question with an answer field, "Generate resume" and "Skip questions" (QUEST-04, AC 4)
Proof: run unit | ✓ resume pipeline views > shows each question with an answer field and both actions

**C19** - "Generate resume" stores each non-blank answer with its question as a Confirmed Fact before writing (QUEST-05, AC 5)
Proof: run unit | ✓ TailorService > stores non-blank answers as confirmed facts and writes

**C19a** - Posting `answer.q1` to the generate route stores it and returns the editor with cards (QUEST-05, AC 5)
Proof: run unit | ✓ resume pipeline routes > generate resume stores answers and shows the cards

**C20** - A blank answer yields no Confirmed Fact (QUEST-06, AC 6)
Proof: run unit | ✓ confirmed facts > skips blank answers

**C21** - "Skip questions" writes with no `CONFIRMED_FACTS` block (QUEST-07, AC 7)
Proof: run unit | ✓ TailorService > skip writes with no confirmed facts

**C21a** - Posting `skip` to the generate route writes with no facts stored (QUEST-07, AC 7)
Proof: run unit | ✓ resume pipeline routes > skip questions generates with no facts

**C22** - A 501-character answer throws "Answers must be at most 500 characters"; 500 passes (QUEST-08, AC 8)
Proof: run unit | ✓ confirmed facts > rejects an answer over 500 characters

**C22a** - The route answers 400 with that message, stores nothing and makes no model call (QUEST-08, AC 8)
Proof: run unit | ✓ resume pipeline routes > rejects a long answer with 400 and no model call

**C23** - An answer holding a Personal Info Field value throws "Your <label> is in an answer — keep contact data in Personal info" (QUEST-09, AC 9)
Proof: run unit | ✓ confirmed facts > rejects an answer with personal info

**C23a** - The route answers 400, stores nothing and makes no model call (QUEST-09, AC 9)
Proof: run unit | ✓ resume pipeline routes > rejects an answer with personal info with 400 and no model call

**C24** - An answer holding the full name throws "Your full name is in an answer — it is added when printed" (QUEST-10, AC 10)
Proof: run unit | ✓ confirmed facts > rejects an answer with the full name

**C24a** - The route answers 400, stores nothing and makes no model call (QUEST-10, AC 10)
Proof: run unit | ✓ resume pipeline routes > rejects an answer with the full name with 400 and no model call

**C25** - The `CONFIRMED_FACTS` block holds one `Q:`/`A:` pair per fact and sanitizes markers (QUEST-11, AC 11)
Proof: run unit | ✓ confirmed facts > renders each fact as a question and answer in the block

**C26** - After generating with facts, the Career Library is unchanged (QUEST-12, AC 12)
Proof: run unit | ✓ TailorService > never writes confirmed facts to the career library

**C27** - With a document, the Questions tab shows the stored answers, each marked Answered or Open, and a "Regenerate with answers" action that posts to generate (QUEST-13, AC 13)
Proof: run unit | ✓ resume pipeline views > marks each question answered or open and regenerates with answers once a document exists

**C28** - The `JOB_ANALYSIS` block holds requirements, keywords, phrases, verbs, responsibilities, language and mapping, and no question (WRITE-01, AC 1)
Proof: run unit | ✓ job analysis > renders the writer block without questions

**C29** - The rules treat Confirmed Facts as facts with the CV's standing, numbers included (WRITE-02, AC 2)
Proof: run unit | ✓ pipeline rules > treats confirmed facts as cv facts

**C30** - The rules allow posting verbs and ATS phrases only where the CV or a fact states the activity (WRITE-03, AC 3)
Proof: run unit | ✓ pipeline rules > mirrors verbs and ats phrases only with support

**C31** - The rules keep the requirement-wording rule and forbid copying a Job Description sentence (WRITE-04, AC 4)
Proof: run unit | ✓ pipeline rules > forbids copying job description sentences

**C32** - The rules order current-role bullets by the posting's responsibilities (WRITE-05, AC 5)
Proof: run unit | ✓ pipeline rules > orders current role bullets by responsibilities

**C33** - The rules give the summary shape: title, years, leadership scope, 2-3 numbers, an ATS phrase (WRITE-06, AC 6)
Proof: run unit | ✓ pipeline rules > states the summary shape

**C34** - The rules write in the analysis language unless Custom Instructions name another (WRITE-07, AC 7)
Proof: run unit | ✓ pipeline rules > writes in the posting language

**C35** - A positioning fact adds the positioning rule; none, no rule (WRITE-08, AC 8)
Proof: run unit | ✓ pipeline rules > adds the positioning rule only with a positioning fact
Proof: run unit | ✓ TailorService > a positioning answer reaches the writer's system prompt and a metric one adds none

**C36** - With a writer context the system prompt still holds the assessment and Early Career rules (WRITE-09, AC 9)
Proof: run unit | ✓ resume service > draft with a context keeps the assessment and early career rules

**C37** - A skill named only in a Confirmed Fact never reaches a skill group (WRITE-10, AC 10)
Proof: run unit | ✓ resume service > keeps skill groups to library skills despite confirmed facts

**C38** - Generate on an analysed resume makes no `analyze` call and sends the stored analysis and facts (WRITE-11, AC 11)
Proof: run unit | ✓ TailorService > generate reuses the stored analysis and facts

**C39** - Generate on an unanalysed resume analyses and does not write (WRITE-12, AC 12)
Proof: run unit | ✓ TailorService > generate without an analysis analyzes and does not write

**C40** - Coverage counts only must-haves with `match` or `partial` (COV-01, AC 1)
Proof: run unit | ✓ keyword coverage > counts only evidenced must-haves

**C41** - A keyword matches ignoring case at word boundaries in headline, summary, texts, bullets and skills, including `C#`, `Node.js`, `CI/CD`, and not inside another word (COV-02, AC 2)
Proof: run unit | ✓ keyword coverage > matches keywords at word boundaries across the document

**C42** - Coverage is covered over evidenced rounded to a whole percent (2 of 3 → 67) (COV-03, AC 3)
Proof: run unit | ✓ keyword coverage > rounds the percent

**C43a** - The `KEYWORDS_TO_COVER` block lists each uncovered must-have with its keywords (COV-04, AC 4)
Proof: run unit | ✓ keyword coverage > renders the keywords to cover block

**C43** - A first draft at 69% triggers one more writer call with `KEYWORDS_TO_COVER`; 70% triggers none (COV-04, AC 4)
Proof: run unit | ✓ TailorService > regenerates once under 70 percent coverage

**C44** - The higher-coverage draft is stored, the second on a tie (COV-05, AC 5)
Proof: run unit | ✓ TailorService > stores the draft with the higher coverage

**C45** - A failing or rejected regeneration stores the first draft (COV-06, AC 6)
Proof: run unit | ✓ TailorService > stores the first draft when the regeneration fails

**C46a** - With no evidenced must-have the percent is null (COV-07, AC 7)
Proof: run unit | ✓ keyword coverage > has no percent without evidenced must-haves

**C46** - With no evidenced must-have no regeneration is made (COV-07, AC 7)
Proof: run unit | ✓ TailorService > makes no regeneration without evidenced must-haves

**C46b** - The editor shows "Keyword coverage: no evidenced must-haves" (COV-07, AC 7)
Proof: run unit | ✓ resume pipeline views > shows no evidenced must-haves

**C47** - Invalid first reply, valid low-coverage second, regeneration: exactly 3 writer calls, never more (COV-08, AC 8)
Proof: run unit | ✓ TailorService > makes at most 3 writer calls per generate

**C48a** - `coverage()` is null without analysis or document and counts the current document otherwise (COV-09, AC 9)
Proof: run unit | ✓ TailorService > coverage follows the current document

**C48** - The editor shows "Keyword coverage: 2 of 3 must-haves (67%)" and lists each uncovered must-have with its keywords (COV-09, AC 9)
Proof: run unit | ✓ resume pipeline views > shows keyword coverage with the uncovered must-haves

**C49** - Removing the card that held a keyword lowers the coverage in the returned cards fragment (COV-10, AC 10)
Proof: run unit | ✓ resume pipeline routes > card edits refresh keyword coverage
Proof: run unit | ✓ resume pipeline routes > card edits and moves refresh keyword coverage

**C50** - "Re-analyze" carries the confirmation "Re-analyze this job? Your answers to the current questions will be cleared." (REAN-01, AC 1)
Proof: run unit | ✓ resume pipeline routes > re-analyze asks for confirmation

**C51** - Re-analyze replaces the analysis, clears the facts and keeps the document (REAN-02, AC 2)
Proof: run unit | ✓ TailorService > re-analyze replaces the analysis, clears facts and keeps the document

**C50a** - The re-analyze route returns the editor at the questions step with the cards kept (REAN-02, AC 2)
Proof: run unit | ✓ resume pipeline routes > re-analyze shows new questions and keeps the cards

**C52** - A failed re-analysis keeps the previous analysis and facts (REAN-03, AC 3)
Proof: run unit | ✓ TailorService > failed re-analyze keeps the previous analysis and facts

**C52a** - The route answers 503 with "Analysis failed, try again" (REAN-03, AC 3)
Proof: run unit | ✓ resume pipeline routes > failed re-analyze shows analysis failed

**C53** - The `analyze` model is the override, else `models.analyze`, else the tailor model (AREA-01, AC 1)
Proof: run unit | ✓ SettingsService > resolves the analyze model with a tailor fallback

**C53b** - `resolveConfig` keeps `models.analyze` and `temperatures.analyze` (AREA-01, AC 1)
Proof: run unit | ✓ config > accepts an analyze model and temperature

**C54** - With no overrides the analysis call sends no temperature and reasoning effort `low` (AREA-02, AC 2)
Proof: run unit | ✓ TailorService > the analysis call sends no temperature and low reasoning by default

**C55** - The Settings page offers model, temperature and reasoning for "Job analysis" (AREA-03, AC 3)
Proof: run unit | ✓ settings page > shows the job analysis model row

**C56** - The Node example maps `MODEL_ANALYZE` and `TEMPERATURE_ANALYZE` (AREA-04, AC 4)
Proof: run unit | ✓ node example > reads MODEL_ANALYZE and TEMPERATURE_ANALYZE
Proof: run unit | ✓ node example > documents MODEL_ANALYZE and TEMPERATURE_ANALYZE in .env.example and the README

**E1** - An analysis with no questions shows "No questions for this job" and "Generate resume" (edge case 1)
Proof: run unit | ✓ resume pipeline views > shows no questions for this job

**E2** - Analysis on an empty library throws "Add Career Items to your profile before generating" with no model call (edge case 2)
Proof: run unit | ✓ TailorService > rejects analysis on an empty library

**E3** - Analysis with the full name in the library throws "Your full name is in the career library — it is added when printed" with no model call (edge case 3)
Proof: run unit | ✓ TailorService > rejects analysis when the library holds the full name

**E4a** - A stored value failing the schema parses to null (edge case 4)
Proof: run unit | ✓ job analysis > parses an invalid stored analysis as null

**E4** - A resume with an invalid stored analysis shows the "Analyze" action (edge case 4)
Proof: run unit | ✓ resume pipeline routes > an invalid stored analysis offers analyze

**E5** - "Generate resume" and "Skip questions" both carry `hx-disabled-elt` covering both buttons (edge case 5)
Proof: run unit | ✓ resume pipeline views > disables both question actions while a request runs

---

## Handoff

The feature's live state, written as it happens - a compaction gives no warning.

**Settled mid-build:** 2026-12-04 - user: "só aprova nao implementa" (tasks approved; Execute not started; `validate_tasks.py --execute` green); 2026-12-04 - user: "implement .specs/features/tailor-pipeline using sonnet" (batch workers on Sonnet); T5 - user: "Commit on this branch" (migration 0010 committed alone on feat/tailor-pipeline, not on main)
**Dispatched:** batch 1 (Phase 1+2, T1-T11) to sonnet worker, 2026-12-04, base HEAD 8f5b12a - returned (HEAD ac70426); batch 2 (Phase 3, T12-T15) to sonnet worker, 2026-12-04, base HEAD ac70426 - returned (HEAD 40dfb0f); batch 3 (Phase 4+5, T16-T21) to sonnet worker, 2026-12-04, base HEAD 40dfb0f - returned (HEAD c216e89); Verifier (sonnet, validate.md) 2026-12-04 over HEAD f91d453 - returned (FAIL, V1-V8); fix worker (sonnet, V1-V8) 2026-12-04 over HEAD f91d453 - returned (HEAD 941f5f7)
**Walked:** none

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5
```

| Phase | Tasks (numeric order) | Edges |
| ----- | --------------------- | ----- |
| 1 | T1, T2, T3, T4, T5 | T1→T4; T2→T3 |
| 2 | T6, T7, T8, T9, T10, T11 | T6→T7; T6→T9; T6→T10 |
| 3 | T12, T13, T14, T15 | T12→T13→T14; T13→T15 (plus Phase 1-2 inputs above) |
| 4 | T16, T17, T18, T19, T20 | T16/T17/T18→T19→T20 (plus Phase 2-3 inputs above) |
| 5 | T21 | none |

Execution is strictly sequential - one task at a time, in numeric order. 21 tasks pack into 3 batches of whole phases (Phase 1+2: 11, Phase 3: 4, Phase 4+5: 6), so Execute offers batch sub-agents first.
