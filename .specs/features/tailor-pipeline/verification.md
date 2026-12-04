# Tailor Pipeline verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at f91d453
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `test/unit/services/tailor.service.test.ts` `analyze makes one analyze call and no tailor call` | yes |
| C2 | `test/unit/services/tailor.service.test.ts` `analyze stores the checked analysis with its model` | yes |
| C2a | `test/unit/admin/resume-pipeline-routes.test.tsx` `create redirects to the editor with the analysis and questions` | yes |
| C2b | `test/integration/repositories/resume.repository.test.ts` `stores and reads job_analysis` | yes |
| C3 | `test/unit/services/tailor/analysis.test.ts` `the output schema requires every field` | yes |
| C4 | `test/unit/services/tailor/analysis.test.ts` `keeps 1 to 5 keywords of at most 60 characters` | yes |
| C5 | `test/unit/services/tailor/analysis.test.ts` `drops ats phrases over 8 words and caps phrases and verbs at 15` | no - 16 valid phrases after a leading 9-word one are never tested; slice-before-filter mutation passes (V4) |
| C6 | `test/unit/services/tailor/analysis.test.ts` `stores each requirement with its mapping` | yes |
| C7 | `test/unit/services/tailor/analysis.test.ts` `drops unknown evidence ids and maps the rest to library ids` | yes (bare `c1`..`cN` ids only; bracketed or uppercase ids are dropped, see V3) |
| C8 | `test/unit/services/tailor/analysis.test.ts` `stores a status without evidence as none` | yes |
| C9 | `test/unit/services/tailor/analysis.test.ts` `downgrades a skill-group-only match to partial` | yes |
| C10 | `test/unit/admin/resume-pipeline-views.test.tsx` `names evidence by title and organisation` | no - view test with pre-resolved labels; the route that resolves them is held only inside C2a (V6) |
| C11 | `test/unit/services/tailor.service.test.ts` `retries an invalid analysis once and stores nothing` | yes |
| C11a | `test/unit/admin/resume-pipeline-routes.test.tsx` `create shows analysis failed with an analyze action` | yes |
| C12 | `test/unit/services/tailor.service.test.ts` `keeps the resume when the provider fails during analysis` | yes |
| C12a | `test/unit/admin/resume-pipeline-routes.test.tsx` `create with a failing provider shows analysis failed` | yes |
| C13 | `test/unit/admin/resume-pipeline-routes.test.tsx` `analyze shows the analysis and questions` | yes |
| C14 | `test/unit/services/tailor.service.test.ts` `the analysis call passes the pii guard` | no - full-name assertion is vacuous (never in input) and the "blocks" half is another test; JD with full name reaches the model (V2) |
| C15 | `test/unit/services/tailor/analysis.test.ts` `keeps questions with text, requirement and kind` | yes |
| C16 | `test/unit/services/tailor/analysis.test.ts` `keeps the first 5 questions as q1 to q5` | yes |
| C17 | `test/unit/services/tailor/analysis-prompt.test.ts` `states the positioning and evidence question rules` | yes |
| C18 | `test/unit/admin/resume-pipeline-views.test.tsx` `shows each question with an answer field and both actions` | yes |
| C19 | `test/unit/services/tailor.service.test.ts` `stores non-blank answers as confirmed facts and writes` | yes |
| C19a | `test/unit/admin/resume-pipeline-routes.test.tsx` `generate resume stores answers and shows the cards` | yes |
| C20 | `test/unit/services/tailor/answers.test.ts` `skips blank answers` | yes |
| C21 | `test/unit/services/tailor.service.test.ts` `skip writes with no confirmed facts` | yes |
| C21a | `test/unit/admin/resume-pipeline-routes.test.tsx` `skip questions generates with no facts` | yes |
| C22 | `test/unit/services/tailor/answers.test.ts` `rejects an answer over 500 characters` | yes |
| C22a | `test/unit/admin/resume-pipeline-routes.test.tsx` `rejects a long answer with 400 and no model call` | yes |
| C23 | `test/unit/services/tailor/answers.test.ts` `rejects an answer with personal info` | yes |
| C23a | `test/unit/admin/resume-pipeline-routes.test.tsx` `rejects an answer with personal info with 400 and no model call` | yes |
| C24 | `test/unit/services/tailor/answers.test.ts` `rejects an answer with the full name` | yes |
| C24a | `test/unit/admin/resume-pipeline-routes.test.tsx` `rejects an answer with the full name with 400 and no model call` | yes |
| C25 | `test/unit/services/tailor/answers.test.ts` `renders each fact as a question and answer in the block` | yes |
| C26 | `test/unit/services/tailor.service.test.ts` `never writes confirmed facts to the career library` | yes |
| C27 | `test/unit/admin/resume-pipeline-views.test.tsx` `collapses the answered questions once a document exists` | yes |
| C28 | `test/unit/services/tailor/analysis.test.ts` `renders the writer block without questions` | yes |
| C29 | `test/unit/services/tailor/pipeline-rules.test.ts` `treats confirmed facts as cv facts` | yes |
| C30 | `test/unit/services/tailor/pipeline-rules.test.ts` `mirrors verbs and ats phrases only with support` | yes |
| C31 | `test/unit/services/tailor/pipeline-rules.test.ts` `forbids copying job description sentences` | yes |
| C32 | `test/unit/services/tailor/pipeline-rules.test.ts` `orders current role bullets by responsibilities` | yes |
| C33 | `test/unit/services/tailor/pipeline-rules.test.ts` `states the summary shape` | yes |
| C34 | `test/unit/services/tailor/pipeline-rules.test.ts` `writes in the posting language` | yes |
| C35 | `test/unit/services/tailor/pipeline-rules.test.ts` `adds the positioning rule only with a positioning fact` | no - unit-tests `pipelineRules(positioning)` only; `positioningOf` wiring mutated to `null` passes the whole unit suite (V1) |
| C36 | `test/unit/services/resume.service.test.ts` `draft with a context keeps the assessment and early career rules` | yes |
| C37 | `test/unit/services/resume.service.test.ts` `keeps skill groups to library skills despite confirmed facts` | yes |
| C38 | `test/unit/services/tailor.service.test.ts` `generate reuses the stored analysis and facts` | yes |
| C39 | `test/unit/services/tailor.service.test.ts` `generate without an analysis analyzes and does not write` | yes |
| C40 | `test/unit/services/tailor/coverage.test.ts` `counts only evidenced must-haves` | yes |
| C41 | `test/unit/services/tailor/coverage.test.ts` `matches keywords at word boundaries across the document` | yes |
| C42 | `test/unit/services/tailor/coverage.test.ts` `rounds the percent` | yes |
| C43a | `test/unit/services/tailor/coverage.test.ts` `renders the keywords to cover block` | yes |
| C43 | `test/unit/services/tailor.service.test.ts` `regenerates once under 70 percent coverage` | yes |
| C44 | `test/unit/services/tailor.service.test.ts` `stores the draft with the higher coverage` | yes |
| C45 | `test/unit/services/tailor.service.test.ts` `stores the first draft when the regeneration fails` | yes |
| C46a | `test/unit/services/tailor/coverage.test.ts` `has no percent without evidenced must-haves` | yes |
| C46 | `test/unit/services/tailor.service.test.ts` `makes no regeneration without evidenced must-haves` | yes |
| C46b | `test/unit/admin/resume-pipeline-views.test.tsx` `shows no evidenced must-haves` | yes |
| C47 | `test/unit/services/tailor.service.test.ts` `makes at most 3 writer calls per generate` | yes |
| C48a | `test/unit/services/tailor.service.test.ts` `coverage follows the current document` | yes |
| C48 | `test/unit/admin/resume-pipeline-views.test.tsx` `shows keyword coverage with the uncovered must-haves` | yes |
| C49 | `test/unit/admin/resume-pipeline-routes.test.tsx` `card edits refresh keyword coverage` | partial - only delete is driven; edit, add, move untested (V5) |
| C50 | `test/unit/admin/resume-pipeline-routes.test.tsx` `re-analyze asks for confirmation` | yes |
| C51 | `test/unit/services/tailor.service.test.ts` `re-analyze replaces the analysis, clears facts and keeps the document` | yes |
| C50a | `test/unit/admin/resume-pipeline-routes.test.tsx` `re-analyze shows new questions and keeps the cards` | yes |
| C52 | `test/unit/services/tailor.service.test.ts` `failed re-analyze keeps the previous analysis and facts` | yes |
| C52a | `test/unit/admin/resume-pipeline-routes.test.tsx` `failed re-analyze shows analysis failed` | yes |
| C53 | `test/unit/services/settings.service.test.ts` `resolves the analyze model with a tailor fallback` | yes |
| C53b | `test/unit/config.test.ts` `accepts an analyze model and temperature` | yes |
| C54 | `test/unit/services/tailor.service.test.ts` `the analysis call sends no temperature and low reasoning by default` | yes |
| C55 | `test/unit/admin/settings.test.tsx` `shows the job analysis model row` | yes |
| C56 | `test/unit/examples/node-server.test.ts` `reads MODEL_ANALYZE and TEMPERATURE_ANALYZE` | no - covers the adapter only; the .env.example and README half of AREA-04 has no test (V7) |
| E1 | `test/unit/admin/resume-pipeline-views.test.tsx` `shows no questions for this job` | yes |
| E2 | `test/unit/services/tailor.service.test.ts` `rejects analysis on an empty library` | yes |
| E3 | `test/unit/services/tailor.service.test.ts` `rejects analysis when the library holds the full name` | yes |
| E4a | `test/unit/services/tailor/analysis.test.ts` `parses an invalid stored analysis as null` | yes |
| E4 | `test/unit/admin/resume-pipeline-routes.test.tsx` `an invalid stored analysis offers analyze` | yes |
| E5 | `test/unit/admin/resume-pipeline-views.test.tsx` `disables both question actions while a request runs` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| V1 (Major, C35 / WRITE-08) A positioning Confirmed Fact may never reach the writer and no test fails | C35's test calls `pipelineRules({positioning})` directly. The wiring `positioningOf` (`src/services/resume.service.ts` near line 88) was mutated to `return null`; all 109 unit files (1027 tests) stayed green. Restored. | Add a service-level test: a stored analysis with a `positioning` question and a fact, `draft`/`generate`, assert the tailor system prompt holds `Positioning: ... "<answer>"`; and that a `metric` fact alone adds no `Positioning:` line || 77ab560 |
| V2 (Major, C14 / ANLZ-14) "input holds no ... full name" is not held and not proven | `tailor.service.test.ts` `the analysis call passes the pii guard` asserts `FULL_NAME` absent from a prompt that never contained it. Throwaway test: a Job Description containing the full name reaches `calls[0].prompt` (`true`). Only Personal Info Field values are redacted (`LlmService.generateObject` `redactPii`); the "a leaked value blocks it" half sits in `blocks the analysis call when the library holds a personal info value`, which C14's Proof does not name. The writer path has the same gap, so this is inherited, but AC 14 states it for the analysis input | Decide: strip or reject the full name in the Job Description before the analysis call (and test it with a JD holding the name), or amend ANLZ-14 to Personal Info Field values only. Add the blocking test to C14's proof either way || 315b25d |
| V3 (Minor, C7 / ANLZ-07) Evidence ids the CV itself prints as `[c3]` are dropped | Throwaway: `evidence_ids: ["[c1]"]` and `["C1"]` store `evidenceIds: []`, status `none`; `" c1 "` works. The analysis system prompt says ids appear "in brackets ... for example [c3]". A model echoing the bracket form silently loses all evidence and the must-have never counts toward coverage | Normalise the id before lookup (trim, strip `[ ]`, lowercase) in `checkAnalysis` (`src/services/tailor/analysis.ts`, `byCall.get(id.trim())`), and add the cases to C7's test || 05b3415 |
| V4 (Minor, C5 / ANLZ-05) Filter-then-cap order is not held | Mutation: `.slice(0, 15)` moved before the `.filter(wordCount <= 8)` in `checkAnalysis`; `test/unit/services/tailor` stayed green (156 tests). Restored. C5 uses only short phrases for the cap and one pair for the filter | Add a case: a 9-word phrase first, then 15 valid ones; assert all 15 valid ones kept || d52694d |
| V5 (Minor, C49 / COV-10) Only a delete is driven | `resume pipeline routes > card edits refresh keyword coverage` clicks `Delete Open source CLI`; edit, add and move are named by COV-10 and untested (they share `cardsFragment`, so the risk is low) | Drive one edit and one move (or add) through the same assertion || e599ad3 |
| V6 (Minor, C10 / ANLZ-10) Proof sits at the wrong layer | `names evidence by title and organisation` renders `JobAnalysisPanel` with labels already resolved; the route code that turns ids into labels (`analysisView`, `routes.ts`) is held only by C2a's test (asserts no `cN`, no library uuid) | Point C10's Proof at a route test, or add the id-leak assertions beside it || e273e88 |
| V7 (Minor, C56 / AREA-04) Docs half of the criterion has no check | C56 proves only `serverOptions`; `.env.example` and `README.md` carry `MODEL_ANALYZE`/`TEMPERATURE_ANALYZE` (checked by hand) with no test | Add a repo-layout style assertion that both files name the two variables || 14c7925 |
| V8 (Minor, spec Observability row) The coverage-regeneration `info` log with both percentages is untested | `tailor.service.test.ts` only checks a `warn` containing "regeneration" on failure; nothing asserts `tailor coverage regeneration` with `firstPercent`/`secondPercent` | Assert the log message and its two fields in `regenerates once under 70 percent coverage` || 941f5f7 |

## Probes run

- Own examples (throwaway test, removed): bracketed/uppercase evidence ids (V3), 16 ATS phrases with a leading 9-word one (V4 mutation), keywords `C++`, `Go`, `.NET`, `EKS`, `market` against `C++ and Go-to-market, ASP.NET, K8s/EKS` (all behave as the boundary rule reads; `Go` matches inside `Go-to-market` because `-` is not a letter or digit, noted not raised), a JD holding the full name (V2).
- Mutations (restored with `git checkout`): `positioningOf` to `null` (V1), slice-before-filter on ATS phrases (V4).
- Deviations reviewed and accepted: `TailorService` without settings/career deps (uses `writer.checkedLibrary`, same checks and errors); `coverage(resume)` without a library (evidence is named in the route, coverage needs none); 400 rejected answers are not swapped but land in `#editor-status` through `swapErrorsInto("editor-status")` and the toast, so the form keeps the answers as design.md says; `hx-confirm` on Generate/Skip with a document mirrors the existing Generate button; `<div>` panels are cosmetic; the 3 reworded `resume.service.test.ts` titles and T19's changed route tests follow the removal of `createAndGenerate` and still assert kept resume, error code and no model call.
