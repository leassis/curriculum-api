# tailor-pipeline proofs

**HEAD**: f903f40
**Tree**: clean
**Shell**: /bin/sh
**Result**: 86 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run unit / ✓ TailorService > analyze makes one analyze call and no tailor call` | pass |
| C2 | `run unit / ✓ TailorService > analyze stores the checked analysis with its model` | pass |
| C2 | `run unit / ✓ resume pipeline routes > create redirects to the editor with the analysis and questions` | pass |
| C2 | `run int / ✓ resume repository > stores and reads job_analysis` | pass |
| C3 | `run unit / ✓ job analysis > the output schema requires every field` | pass |
| C4 | `run unit / ✓ job analysis > keeps 1 to 5 keywords of at most 60 characters` | pass |
| C5 | `run unit / ✓ job analysis > drops ats phrases over 8 words and caps phrases and verbs at 15` | pass |
| C6 | `run unit / ✓ job analysis > stores each requirement with its mapping` | pass |
| C7 | `run unit / ✓ job analysis > drops unknown evidence ids and maps the rest to library ids` | pass |
| C8 | `run unit / ✓ job analysis > stores a status without evidence as none` | pass |
| C9 | `run unit / ✓ job analysis > downgrades a skill-group-only match to partial` | pass |
| C10 | `run unit / ✓ resume pipeline views > names evidence by title and organisation` | pass |
| C10 | `run unit / ✓ resume pipeline routes > the editor names evidence by title and organisation` | pass |
| C11 | `run unit / ✓ TailorService > retries an invalid analysis once and stores nothing` | pass |
| C11 | `run unit / ✓ resume pipeline routes > create shows analysis failed with an analyze action` | pass |
| C12 | `run unit / ✓ TailorService > keeps the resume when the provider fails during analysis` | pass |
| C12 | `run unit / ✓ resume pipeline routes > create with a failing provider shows analysis failed` | pass |
| C13 | `run unit / ✓ resume pipeline routes > analyze shows the analysis and questions` | pass |
| C14 | `run unit / ✓ TailorService > the analysis call passes the pii guard` | pass |
| C14 | `run unit / ✓ TailorService > the analysis call redacts the full name from the job description` | pass |
| C15 | `run unit / ✓ job analysis > keeps questions with text, requirement and kind` | pass |
| C16 | `run unit / ✓ job analysis > keeps the first 5 questions as q1 to q5` | pass |
| C17 | `run unit / ✓ analysis prompt > states the positioning and evidence question rules` | pass |
| C18 | `run unit / ✓ resume pipeline views > shows each question with an answer field and both actions` | pass |
| C19 | `run unit / ✓ TailorService > stores non-blank answers as confirmed facts and writes` | pass |
| C19 | `run unit / ✓ resume pipeline routes > generate resume stores answers and shows the cards` | pass |
| C20 | `run unit / ✓ confirmed facts > skips blank answers` | pass |
| C21 | `run unit / ✓ TailorService > skip writes with no confirmed facts` | pass |
| C21 | `run unit / ✓ resume pipeline routes > skip questions generates with no facts` | pass |
| C22 | `run unit / ✓ confirmed facts > rejects an answer over 500 characters` | pass |
| C22 | `run unit / ✓ resume pipeline routes > rejects a long answer with 400 and no model call` | pass |
| C23 | `run unit / ✓ confirmed facts > rejects an answer with personal info` | pass |
| C23 | `run unit / ✓ resume pipeline routes > rejects an answer with personal info with 400 and no model call` | pass |
| C24 | `run unit / ✓ confirmed facts > rejects an answer with the full name` | pass |
| C24 | `run unit / ✓ resume pipeline routes > rejects an answer with the full name with 400 and no model call` | pass |
| C25 | `run unit / ✓ confirmed facts > renders each fact as a question and answer in the block` | pass |
| C26 | `run unit / ✓ TailorService > never writes confirmed facts to the career library` | pass |
| C27 | `run unit / ✓ resume pipeline views > marks each question answered or open and regenerates with answers once a ` | pass |
| C28 | `run unit / ✓ job analysis > renders the writer block without questions` | pass |
| C29 | `run unit / ✓ pipeline rules > treats confirmed facts as cv facts` | pass |
| C30 | `run unit / ✓ pipeline rules > mirrors verbs and ats phrases only with support` | pass |
| C31 | `run unit / ✓ pipeline rules > forbids copying job description sentences` | pass |
| C32 | `run unit / ✓ pipeline rules > orders current role bullets by responsibilities` | pass |
| C33 | `run unit / ✓ pipeline rules > states the summary shape` | pass |
| C34 | `run unit / ✓ pipeline rules > writes in the posting language` | pass |
| C35 | `run unit / ✓ pipeline rules > adds the positioning rule only with a positioning fact` | pass |
| C35 | `run unit / ✓ TailorService > a positioning answer reaches the writer's system prompt and a metric one adds non` | pass |
| C36 | `run unit / ✓ resume service > draft with a context keeps the assessment and early career rules` | pass |
| C37 | `run unit / ✓ resume service > keeps skill groups to library skills despite confirmed facts` | pass |
| C38 | `run unit / ✓ TailorService > generate reuses the stored analysis and facts` | pass |
| C39 | `run unit / ✓ TailorService > generate without an analysis analyzes and does not write` | pass |
| C40 | `run unit / ✓ keyword coverage > counts only evidenced must-haves` | pass |
| C41 | `run unit / ✓ keyword coverage > matches keywords at word boundaries across the document` | pass |
| C42 | `run unit / ✓ keyword coverage > rounds the percent` | pass |
| C42 | `run unit / ✓ keyword coverage > renders the keywords to cover block` | pass |
| C43 | `run unit / ✓ TailorService > regenerates once under 70 percent coverage` | pass |
| C44 | `run unit / ✓ TailorService > stores the draft with the higher coverage` | pass |
| C45 | `run unit / ✓ TailorService > stores the first draft when the regeneration fails` | pass |
| C45 | `run unit / ✓ keyword coverage > has no percent without evidenced must-haves` | pass |
| C46 | `run unit / ✓ TailorService > makes no regeneration without evidenced must-haves` | pass |
| C46 | `run unit / ✓ resume pipeline views > shows no evidenced must-haves` | pass |
| C47 | `run unit / ✓ TailorService > makes at most 3 writer calls per generate` | pass |
| C47 | `run unit / ✓ TailorService > coverage follows the current document` | pass |
| C48 | `run unit / ✓ resume pipeline views > shows keyword coverage with the uncovered must-haves` | pass |
| C49 | `run unit / ✓ resume pipeline routes > card edits refresh keyword coverage` | pass |
| C49 | `run unit / ✓ resume pipeline routes > card edits and moves refresh keyword coverage` | pass |
| C50 | `run unit / ✓ resume pipeline routes > re-analyze asks for confirmation` | pass |
| C51 | `run unit / ✓ TailorService > re-analyze replaces the analysis, clears facts and keeps the document` | pass |
| C51 | `run unit / ✓ resume pipeline routes > re-analyze shows new questions and keeps the cards` | pass |
| C52 | `run unit / ✓ TailorService > failed re-analyze keeps the previous analysis and facts` | pass |
| C52 | `run unit / ✓ resume pipeline routes > failed re-analyze shows analysis failed` | pass |
| C53 | `run unit / ✓ SettingsService > resolves the analyze model with a tailor fallback` | pass |
| C53 | `run unit / ✓ config > accepts an analyze model and temperature` | pass |
| C54 | `run unit / ✓ TailorService > the analysis call sends no temperature and low reasoning by default` | pass |
| C55 | `run unit / ✓ settings page > shows the job analysis model row` | pass |
| C56 | `run unit / ✓ node example > reads MODEL_ANALYZE and TEMPERATURE_ANALYZE` | pass |
| C56 | `run unit / ✓ node example > documents MODEL_ANALYZE and TEMPERATURE_ANALYZE in .env.example and the README` | pass |
| C56 | `run unit / ✓ resume pipeline views > shows no questions for this job` | pass |
| C56 | `run unit / ✓ TailorService > rejects analysis on an empty library` | pass |
| C56 | `run unit / ✓ TailorService > rejects analysis when the library holds the full name` | pass |
| C56 | `run unit / ✓ job analysis > parses an invalid stored analysis as null` | pass |
| C56 | `run unit / ✓ resume pipeline routes > an invalid stored analysis offers analyze` | pass |
| C56 | `run unit / ✓ resume pipeline views > disables both question actions while a request runs` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm lint` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| test/unit/services/tailor/pipeline-rules.test.ts > pipeline rules > treats confirmed facts as cv facts 1ms
 ✓ |unit| test/unit/services/tailor/pipeline-rules.test.ts > pipeline rules > mirrors verbs and ats phrases only with support 0ms
 ✓ |unit| test/unit/services/tailor/pipeline-rules.test.ts > pipeline rules > forbids copying job description sentences 0ms
 ✓ |unit| test/unit/services/tailor/pipeline-rules.test.ts > pipeline rules > orders current role bullets by responsibilities 0ms
 ✓ |unit| test/unit/services/tailor/pipeline-rules.test.ts > pipeline rules > states the summary shape 0ms
 ✓ |unit| test/unit/services/tailor/pipeline-rules.test.ts > pipeline rules > writes in the posting language 0ms
 ✓ |unit| test/unit/services/tailor/pipeline-rules.test.ts > pipeline rules > adds the positioning rule only with a positioning fact 0ms
 ✓ |unit| test/unit/examples/node-server.test.ts > node example > uses port 3001 and insecure cookies 1ms
 ✓ |unit| test/unit/examples/node-server.test.ts > node example > reads MODEL_ANALYZE and TEMPERATURE_ANALYZE 0ms
 ✓ |unit| test/unit/examples/node-server.test.ts > node example > documents MODEL_ANALYZE and TEMPERATURE_ANALYZE in .env.example and the README 0ms

 Test Files  72 passed (72)
      Tests  843 passed (843)
   Start at  09:06:23
   Duration  6.69s (import 70%, tests 25%, transform 3%, worker 1%)
```

`Run int` - exit 0

```
 ✓ |integration| test/integration/repositories/resume.repository.test.ts > resume repository > stores and reads job_analysis 41ms
 ✓ |integration| test/integration/repositories/resume.repository.test.ts > resume repository > lists newest first 18ms
 ✓ |integration| test/integration/repositories/resume.repository.test.ts > resume repository > stores headerFields on insert and reads them back unchanged 17ms
 ✓ |integration| test/integration/repositories/resume.repository.test.ts > resume repository > stores and updates the tracking fields 24ms
 ✓ |integration| test/integration/repositories/resume.repository.test.ts > resume repository > inserts, finds, updates and deletes a resume 26ms
 ✓ |integration| test/integration/repositories/resume.repository.test.ts > resume repository > reads custom instructions as empty by default 12ms
 ✓ |integration| test/integration/repositories/resume.repository.test.ts > resume repository > stores and updates custom instructions 11ms
 ✓ |integration| test/integration/repositories/resume.repository.test.ts > resume repository > stores null and array header fields 14ms
 ✓ |integration| test/integration/repositories/resume.repository.test.ts > resume repository > deletes a resume linked to a recruiter chat and nulls the link 12ms
 ✓ |integration| test/integration/repositories/resume.repository.test.ts > resume repository > writes and reads back the resume document 15ms

 Test Files  1 passed (1)
      Tests  10 passed (10)
   Start at  09:06:31
   Duration  2.63s (import 55%, tests 43%, transform 2%, worker 1%)
```
