# Tailor Pipeline Specification

**Approved**: 2026-12-04 - user: "Aprovar spec"

**Depends on**: `tailored-resumes`, `career-library`, `honest-assessment`, `resume-custom-instructions`, `resume-create-flow`, `early-career` (all on `main`). Touches: `src/db/schema.ts` + one new migration (serialized on `main`, AD-003), `src/repositories/resume.repository.ts`, `src/services/resume.service.ts`, a new `src/services/tailor/analysis.ts` and `src/services/tailor/coverage.ts`, `src/services/tailor/{output,layout}.ts`, `src/llm/default-prompts.ts`, `src/services/settings-keys.ts`, `src/services/settings.service.ts`, `src/config.ts`, `examples/node/server.ts`, `.env.example`, `README.md`, `src/admin/resumes/{routes.ts,view.tsx}`, `src/admin/settings/*`, `GLOSSARY.md`, their tests.

## Problem Statement

Tailoring is one model call that reads the Job Description, scores the fit and writes the whole Resume Document at once (`resume.service.ts` `generate`). The Owner's reference, the `tailor-resume-to-job` skill, produces better resumes because it works in stages: it first analyses the posting (must-haves, nice-to-haves, keywords, exact ATS phrases, a requirement-to-evidence mapping), then asks the Owner for the facts the Career Library lacks (metrics, team size, positioning, where a skill was used), and only then writes, mirroring the posting's verbs and phrases and following its responsibilities. The app has no analysis step, no way to give a fact for one resume (Custom Instructions may steer style only), and no check that the written resume covers the posting's must-haves.

## Goals

- [ ] Creating a Tailored Resume runs a Job Analysis first, stores it on the resume and shows it in the editor with its Requirement Mapping.
- [ ] The Owner answers or skips up to 5 Clarifying Questions before the resume is written, and each answer reaches the writer as a Confirmed Fact for that resume only.
- [ ] The writer receives the Job Analysis and mirrors the posting's verbs and short ATS phrases only where the Career Library or a Confirmed Fact supports them.
- [ ] Code computes the Keyword Coverage of evidenced must-haves and regenerates once when it is under 70%.
- [ ] The Job Analysis runs on its own model area (`analyze`), so the Owner can put a stronger model on it without changing the writer's.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Master curriculum review (spelling variants such as Next.js/NextJS, merged lines, facts in the wrong role) | User: both out ("Ambos fora"); its own feature later |
| Owner chat commands (missing keywords, rewrite bullet, address gap, check ats) | User: both out ("Ambos fora"); its own feature later |
| Copying a Confirmed Fact into the Career Library | User chose answers stored on the resume only |
| Credits or billing per generation | The app has one Owner and no billing |
| Changes to the Early Career section | Already shipped by `early-career`; the writer keeps today's Early Career rules |
| Model A/B or changing the default tailor model | The Owner already sets models per area in Settings; no code needed |
| Page-count check of the printed resume | Print runs in the browser; not part of this pipeline |
| Style Checks (machine-sounding words, verb ladder) | Covered by the separate `resume-style-checks` spec |
| Editing the Job Description after creation | The editor shows it read-only today; unchanged |
| Translating print section labels to the posting's language | Labels belong to the Print Template |
| A Settings Override for the coverage threshold | Fixed constant for now; see Assumptions |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Persist the Job Analysis and show the Requirement Mapping | One nullable `job_analysis jsonb` column on `resumes` holding the analysis, its model and the answers; one migration | User: "Persistir e mostrar" | y |
| How far the writer mirrors the posting | Opens bullets with the posting's verbs and uses its short ATS phrases (at most 8 words) only where a Career Item or Confirmed Fact states the activity; never a requirement sentence | User: "Verbos + frases ATS curtas" | y |
| Where Clarifying Question answers live | On the resume only, as Confirmed Facts; they never change the Career Library | User: "Só no resume" | y |
| Keyword Coverage rule | Count only must-haves the mapping marks `match` or `partial`; under 70% triggers one extra writer call | User: "<70% → 1 regeneração"; missing must-haves never count, or the rule would push the model to invent | y |
| Model for the Job Analysis | New model area `analyze` (`MODEL_ANALYZE`, Settings Override); falls back to the tailor model when neither is set | User: "Nova área 'analyze'" | y |
| Generate on an analysed resume | Reuses the stored Job Analysis and answers; a separate "Re-analyze" action reruns the analysis and clears the answers | User: "Reusa análise" | y |
| Writing rules adopted from the skill | Structured summary, current-role bullet order following the posting's responsibilities, the posting's language, a positioning question | User chose all four | y |
| Master review and chat commands | Out of scope | User: "Ambos fora" | y |
| Assessment (Fit Score, rationale, Missing Skills, Omissions) | Stays as today: the writer call still returns it; the Job Analysis does not replace it | Keeps `honest-assessment` intact and the change bounded; the Owner can ask to derive Missing Skills from the mapping later | y - approved with the spec |
| Keyword Coverage storage | Computed live from the current Resume Document and the stored Job Analysis on every editor render; not stored | Follows the Owner's card edits; no extra column | y - approved with the spec |
| Which copy is kept after the coverage regeneration | The one with the higher coverage; a tie keeps the second | The regeneration exists to raise coverage | y - approved with the spec |
| Cap on writer calls per Generate | 3: the existing one retry for rejected output plus one coverage regeneration | Bounds cost and latency | y - approved with the spec |
| Defaults of the `analyze` area | No temperature unless one is set, reasoning effort `low`, as the tailor area | User: "Sem temperatura padrão" (AD-021); some models reject a temperature | y |
| Resume created before this feature (no Job Analysis) | Generate runs the analysis first and stops at the questions step, as creation does | One path for every resume | y - approved with the spec |
| Answer length | At most 500 characters each | Same order as Custom Instructions (2000) split over 5 answers | y - approved with the spec |
| Coverage threshold | Constant 70 in code | User picked 70%; no override asked for | y - approved with the spec |

**Open questions:** none - all resolved or logged above. The agent's defaults were approved with the spec (2026-12-04).

---

## User Stories

### P1: Job Analysis before writing ⭐ MVP

**User Story**: As the Owner, I want the app to analyse a Job Description against my Career Library before writing the resume, so that I see which requirements I meet and the writer works from that analysis.

**Why P1**: Every later stage (questions, mirroring, coverage) reads the Job Analysis.

**Acceptance Criteria**:

1. WHEN the Owner creates a Tailored Resume THEN the system SHALL make one `analyze`-area model call that receives the Career Body (with per-call item ids) and the Job Description, and SHALL NOT make a writer call in the same request. <!-- event-driven -->
2. WHEN the analysis call returns a valid Job Analysis THEN the system SHALL store it on the resume with the model id and SHALL redirect to the editor showing the Job Analysis panel and the Clarifying Questions step. <!-- event-driven -->
3. The Job Analysis SHALL hold: position title; company name, industry, size and culture signals (each "Not specified" when the posting does not say); must-have requirements; nice-to-have requirements; technical, soft-skill and industry keywords; ATS phrases; posting verbs; the posting's responsibilities in posting order; the posting's language; the Requirement Mapping; and the Clarifying Questions. <!-- ubiquitous -->
4. Each must-have and nice-to-have requirement SHALL carry 1 to 5 keywords, each at most 60 characters. <!-- ubiquitous -->
5. WHEN code checks a Job Analysis THEN the system SHALL drop every ATS phrase longer than 8 words and keep at most 15 ATS phrases and 15 posting verbs. <!-- event-driven -->
6. Each Requirement Mapping row SHALL hold the requirement, whether it is must-have or nice-to-have, the evidence item ids, one evidence sentence, and a status of `match`, `partial` or `none`. <!-- ubiquitous -->
7. WHEN code checks a Requirement Mapping row THEN the system SHALL drop every evidence id that names no Career Item of the library. <!-- event-driven -->
8. IF a mapping row has status `match` or `partial` and no evidence id remains THEN the system SHALL store it with status `none`. <!-- unwanted-behavior -->
9. IF a mapping row has status `match` and every remaining evidence item is a skill group THEN the system SHALL store it with status `partial`. <!-- unwanted-behavior -->
10. WHEN the editor shows the Requirement Mapping THEN the system SHALL name each evidence item by its title and organisation, never by its per-call id. <!-- event-driven -->
11. IF the analysis output fails the schema THEN the system SHALL make one more analysis call, and IF that one also fails THEN the system SHALL keep the resume without a Job Analysis and show "Analysis failed, try again" with an "Analyze" action in the editor. <!-- unwanted-behavior -->
12. IF the model provider is unavailable during analysis THEN the system SHALL keep the created resume and show "Analysis failed, try again" with an "Analyze" action in the editor. <!-- unwanted-behavior -->
13. WHEN the Owner uses "Analyze" on a resume without a Job Analysis THEN the system SHALL run the analysis call and show the Job Analysis panel and the Clarifying Questions step. <!-- event-driven -->
14. The analysis call SHALL pass the PII Guard as every other model call does, and its input SHALL hold no Personal Info Field value and not the Owner's full name. <!-- ubiquitous -->

**Independent Test**: With the recording mock model, create a resume; assert one `analyze` call and no tailor call, the stored Job Analysis after code checks (dropped ids, downgraded statuses, trimmed phrases), and the editor panel naming items by title.

---

### P1: Clarifying Questions, answered or skipped ⭐ MVP

**User Story**: As the Owner, I want to answer a few concrete questions (a metric, a team size, my real title, how I want to be positioned, where I used a skill) before the resume is written, so that the resume carries facts my Career Library lacks, without inventing any.

**Why P1**: The Owner chose interactive, skippable questions as the core of the pipeline.

**Acceptance Criteria**:

1. The Job Analysis SHALL hold at most 5 Clarifying Questions, each with its text (at most 300 characters), the requirement it supports, and a kind of `metric`, `title`, `evidence` or `positioning`. <!-- ubiquitous -->
2. WHEN code checks a Job Analysis with more than 5 Clarifying Questions THEN the system SHALL keep the first 5. <!-- event-driven -->
3. The analysis prompt SHALL ask for a `positioning` question only when the posting's role and the Career Library point at different profiles (for example backend versus full stack), and for an `evidence` question for each must-have whose only evidence is a skill group. <!-- ubiquitous -->
4. WHILE a resume has a Job Analysis and no Resume Document the editor SHALL show each Clarifying Question with an answer field and the actions "Generate resume" and "Skip questions". <!-- state-driven -->
5. WHEN the Owner uses "Generate resume" THEN the system SHALL store each non-blank answer with its question as a Confirmed Fact on the resume and run the writer. <!-- event-driven -->
6. WHEN the Owner leaves an answer blank THEN the system SHALL treat that question as skipped and store no Confirmed Fact for it. <!-- event-driven -->
7. WHEN the Owner uses "Skip questions" THEN the system SHALL run the writer with no Confirmed Facts. <!-- event-driven -->
8. IF an answer is longer than 500 characters THEN the system SHALL reject the request with 400 and the message "Answers must be at most 500 characters", store nothing and run no model call. <!-- unwanted-behavior -->
9. IF an answer contains a Personal Info Field value THEN the system SHALL reject the request with 400 and the message "Your <label> is in an answer — keep contact data in Personal info", store nothing and run no model call. <!-- unwanted-behavior -->
10. IF an answer contains the Owner's full name THEN the system SHALL reject the request with 400 and the message "Your full name is in an answer — it is added when printed", store nothing and run no model call. <!-- unwanted-behavior -->
11. The system SHALL send Confirmed Facts to the writer inside a `CONFIRMED_FACTS` data block, each as its question and answer. <!-- ubiquitous -->
12. The system SHALL NOT write a Confirmed Fact into the Career Library. <!-- ubiquitous -->
13. WHILE a resume has a Resume Document the editor SHALL show the Clarifying Questions with their stored answers, each marked Answered or Open, in the Questions tab, whose "Regenerate with answers" action saves the edited answers and runs the writer. <!-- state-driven --> (Changed 2026-12-05 by the editor-tabs redesign, commit 97c4511: the collapsed panel became the Questions tab.)

**Independent Test**: Create a resume, answer two of three questions, use "Generate resume"; assert two stored Confirmed Facts and a tailor call whose input holds them in the `CONFIRMED_FACTS` block. Repeat with "Skip questions" and assert the block is absent. Post an answer holding an email field value and assert 400 with no model call.

---

### P1: Writer works from the Job Analysis ⭐ MVP

**User Story**: As the Owner, I want the resume written from the Job Analysis and my Confirmed Facts, mirroring the posting's verbs and short phrases and following its responsibilities, so that it reads like the skill's output and passes an ATS keyword scan.

**Why P1**: The writing stage is what the Owner compares with the skill.

**Acceptance Criteria**:

1. WHEN the writer runs THEN its input SHALL hold the stored Job Analysis (requirements, keywords, ATS phrases, posting verbs, responsibilities, language and Requirement Mapping, without the Clarifying Questions) inside a `JOB_ANALYSIS` data block. <!-- event-driven -->
2. The tailor system prompt SHALL tell the writer to treat Confirmed Facts as facts about the Candidate with the same standing as the CV, including their numbers. <!-- ubiquitous -->
3. The tailor system prompt SHALL tell the writer to open bullets with a posting verb from the Job Analysis where the CV or a Confirmed Fact states that activity, and to use an ATS phrase only where the CV or a Confirmed Fact states what it describes. <!-- ubiquitous -->
4. The tailor system prompt SHALL keep the rule that the job description's requirement wording is never stated as a claim, and SHALL forbid copying any sentence of the Job Description. <!-- ubiquitous -->
5. The tailor system prompt SHALL tell the writer to order the current role's bullets by the posting's responsibilities, in the Job Analysis's order. <!-- ubiquitous -->
6. The tailor system prompt SHALL tell the writer to build the summary from: the role title, the years of experience, the leadership scope when the CV or a Confirmed Fact states one, two or three numbers from the CV or Confirmed Facts when any exist, and at least one ATS phrase it can support. <!-- ubiquitous -->
7. The tailor system prompt SHALL tell the writer to write headline, summary, item text and bullets in the Job Analysis's language unless the Custom Instructions name another language. <!-- ubiquitous -->
8. WHERE a `positioning` question has a Confirmed Fact the tailor system prompt SHALL tell the writer to follow it when ordering skills and opening mixed bullets. <!-- optional-feature -->
9. The writer SHALL keep every rule of `honest-assessment` and `early-career`: no invented skill, tool, employer, title, date, certification or metric; every experience, education, certification and language item kept; Early Career roles with one bullet. <!-- ubiquitous -->
10. The system SHALL keep skill-group entries limited to skills the Career Library lists, even when a Confirmed Fact names another tool. <!-- ubiquitous -->
11. WHEN the Owner uses "Generate" on a resume with a Job Analysis THEN the system SHALL reuse the stored Job Analysis and Confirmed Facts and SHALL NOT make an analysis call. <!-- event-driven -->
12. WHEN the Owner uses "Generate" on a resume without a Job Analysis THEN the system SHALL run the analysis call and show the Clarifying Questions step without writing. <!-- event-driven -->

**Independent Test**: With a stored Job Analysis and two Confirmed Facts, use "Generate"; assert no `analyze` call, one tailor call whose input holds the `JOB_ANALYSIS` and `CONFIRMED_FACTS` blocks, and a system prompt holding each rule above.

---

### P1: Keyword Coverage and one regeneration ⭐ MVP

**User Story**: As the Owner, I want the app to check that the resume covers the posting's must-haves I can evidence, and to try once more when it does not, so that the ATS scan finds them.

**Why P1**: The Owner chose a post-generation check with one regeneration.

**Acceptance Criteria**:

1. The system SHALL compute Keyword Coverage over the must-have mapping rows with status `match` or `partial` (the evidenced must-haves). <!-- ubiquitous -->
2. The system SHALL count an evidenced must-have as covered when at least one of its keywords appears, ignoring case and at word boundaries, in the Resume Document's headline, summary, item texts, bullets or skills. <!-- ubiquitous -->
3. The system SHALL express Keyword Coverage as covered evidenced must-haves over evidenced must-haves, rounded to a whole percent. <!-- ubiquitous -->
4. WHEN a writer result is accepted and its Keyword Coverage is under 70% THEN the system SHALL make one more writer call whose input lists the uncovered must-haves and their keywords inside a `KEYWORDS_TO_COVER` data block. <!-- event-driven -->
5. WHEN the regeneration result is accepted THEN the system SHALL store the result with the higher Keyword Coverage, and the regeneration result on a tie. <!-- event-driven -->
6. IF the regeneration call fails or its output is rejected THEN the system SHALL store the first result. <!-- unwanted-behavior -->
7. WHEN a resume has no evidenced must-have THEN the system SHALL make no regeneration and the editor SHALL show "Keyword coverage: no evidenced must-haves". <!-- event-driven -->
8. The system SHALL make at most 3 writer calls per Generate. <!-- ubiquitous -->
9. WHILE a resume has a Job Analysis and a Resume Document the editor SHALL show "Keyword coverage: <covered> of <total> must-haves (<percent>%)" and list each uncovered must-have with its keywords, computed from the current document. <!-- state-driven -->
10. WHEN the Owner edits, adds, removes or moves a resume card THEN the system SHALL show the Keyword Coverage of the changed document. <!-- event-driven -->

**Independent Test**: Unit-test the coverage function on fixed documents and mappings (boundaries: 0 evidenced, exactly 70%, 69%). With the mock model returning a low-coverage then a high-coverage result, assert two tailor calls, the `KEYWORDS_TO_COVER` block in the second, and the second stored.

---

### P2: Re-analyze

**User Story**: As the Owner, I want to rerun the Job Analysis on a resume, so that I get fresh questions after changing my Career Library or the analysis model.

**Why P2**: Generate already reuses the analysis; rerunning it is a recovery path.

**Acceptance Criteria**:

1. WHEN the Owner uses "Re-analyze" THEN the system SHALL ask for confirmation with "Re-analyze this job? Your answers to the current questions will be cleared." <!-- event-driven -->
2. WHEN the Owner confirms "Re-analyze" THEN the system SHALL run the analysis call, replace the stored Job Analysis, clear the Confirmed Facts and show the Clarifying Questions step, keeping the current Resume Document. <!-- event-driven -->
3. IF the analysis fails during "Re-analyze" THEN the system SHALL keep the previous Job Analysis and Confirmed Facts and show "Analysis failed, try again". <!-- unwanted-behavior -->

**Independent Test**: On a resume with analysis, answers and a document, confirm "Re-analyze" with the mock model; assert a new analysis, no answers, the same document. Make the mock fail; assert the old analysis and answers stay.

---

### P2: `analyze` model area

**User Story**: As the Owner, I want to choose the analysis model apart from the writer model, so that I can test a stronger model on the analysis.

**Why P2**: The pipeline works on the tailor model alone; the separate area enables the A/B.

**Acceptance Criteria**:

1. The system SHALL resolve the `analyze` model from its Settings Override, else the host config `models.analyze`, else the tailor model. <!-- ubiquitous -->
2. WHERE no `analyze` temperature is set (Settings Override or host config) the system SHALL send no temperature for the analysis call, and WHERE no `analyze` reasoning override is set it SHALL send reasoning effort `low` (AD-021). <!-- optional-feature -->
3. The Settings page SHALL offer model, temperature and reasoning-effort overrides for the `analyze` area as it does for the other areas. <!-- ubiquitous -->
4. The Node example adapter SHALL read `MODEL_ANALYZE` and `TEMPERATURE_ANALYZE`, and `.env.example` and README SHALL document them. <!-- ubiquitous -->

**Independent Test**: With no `analyze` override and no `models.analyze`, assert the analysis call uses the tailor model; set an override and assert it is used.

---

## Edge Cases

- IF the analysis returns no Clarifying Question THEN the system SHALL show "No questions for this job" with the "Generate resume" action.
- IF the Career Library is empty THEN the system SHALL reject analysis with "Add Career Items to your profile before generating", as Generate does today.
- IF the Career Library contains the Owner's full name THEN the system SHALL reject analysis with "Your full name is in the career library — it is added when printed", as Generate does today.
- IF a stored `job_analysis` value fails its schema THEN the editor SHALL treat the resume as not analysed and show the "Analyze" action.
- WHEN the Owner submits "Generate resume" twice while the first request runs THEN the editor SHALL disable both actions until the response arrives.

---

## Implicit-Requirement Dimensions

| Dimension | Coverage |
| --------- | -------- |
| Input validation & bounds | Answers 500 chars, 5 questions, keyword and phrase bounds: QUEST-08, ANLZ-04, ANLZ-05 |
| Failure / partial-failure states | ANLZ-11, ANLZ-12, COV-06, REAN-03 |
| Idempotency / retry / duplicate handling | One retry on invalid analysis (ANLZ-11); double submit disabled (edge case) |
| Auth boundaries & rate limits | N/A because every route sits behind the existing admin session; no new public route |
| Concurrency / ordering | N/A because one Owner edits one resume; last write wins as today |
| Data lifecycle / expiry | Job Analysis and Confirmed Facts live and die with the resume row (deleted with it); Re-analyze clears answers (REAN-02) |
| Observability | Each model call is logged by `LlmService` with area, model and usage; the coverage regeneration logs "tailor coverage regeneration" with both percentages (no text) |
| External-dependency failure | ANLZ-12, COV-06 |
| State-transition integrity | not analysed → analysed (questions) → generated; Re-analyze returns to questions keeping the document (WRITE-12, REAN-02) |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| ANLZ-01 | P1: Job Analysis - AC 1 | Design | Pending |
| ANLZ-02 | P1: Job Analysis - AC 2 | Design | Pending |
| ANLZ-03 | P1: Job Analysis - AC 3 | Design | Pending |
| ANLZ-04 | P1: Job Analysis - AC 4 | Design | Pending |
| ANLZ-05 | P1: Job Analysis - AC 5 | Design | Pending |
| ANLZ-06 | P1: Job Analysis - AC 6 | Design | Pending |
| ANLZ-07 | P1: Job Analysis - AC 7 | Design | Pending |
| ANLZ-08 | P1: Job Analysis - AC 8 | Design | Pending |
| ANLZ-09 | P1: Job Analysis - AC 9 | Design | Pending |
| ANLZ-10 | P1: Job Analysis - AC 10 | Design | Pending |
| ANLZ-11 | P1: Job Analysis - AC 11 | Design | Pending |
| ANLZ-12 | P1: Job Analysis - AC 12 | Design | Pending |
| ANLZ-13 | P1: Job Analysis - AC 13 | Design | Pending |
| ANLZ-14 | P1: Job Analysis - AC 14 | Design | Pending |
| QUEST-01 | P1: Clarifying Questions - AC 1 | Design | Pending |
| QUEST-02 | P1: Clarifying Questions - AC 2 | Design | Pending |
| QUEST-03 | P1: Clarifying Questions - AC 3 | Design | Pending |
| QUEST-04 | P1: Clarifying Questions - AC 4 | Design | Pending |
| QUEST-05 | P1: Clarifying Questions - AC 5 | Design | Pending |
| QUEST-06 | P1: Clarifying Questions - AC 6 | Design | Pending |
| QUEST-07 | P1: Clarifying Questions - AC 7 | Design | Pending |
| QUEST-08 | P1: Clarifying Questions - AC 8 | Design | Pending |
| QUEST-09 | P1: Clarifying Questions - AC 9 | Design | Pending |
| QUEST-10 | P1: Clarifying Questions - AC 10 | Design | Pending |
| QUEST-11 | P1: Clarifying Questions - AC 11 | Design | Pending |
| QUEST-12 | P1: Clarifying Questions - AC 12 | Design | Pending |
| QUEST-13 | P1: Clarifying Questions - AC 13 | Design | Pending |
| WRITE-01 | P1: Writer - AC 1 | Design | Pending |
| WRITE-02 | P1: Writer - AC 2 | Design | Pending |
| WRITE-03 | P1: Writer - AC 3 | Design | Pending |
| WRITE-04 | P1: Writer - AC 4 | Design | Pending |
| WRITE-05 | P1: Writer - AC 5 | Design | Pending |
| WRITE-06 | P1: Writer - AC 6 | Design | Pending |
| WRITE-07 | P1: Writer - AC 7 | Design | Pending |
| WRITE-08 | P1: Writer - AC 8 | Design | Pending |
| WRITE-09 | P1: Writer - AC 9 | Design | Pending |
| WRITE-10 | P1: Writer - AC 10 | Design | Pending |
| WRITE-11 | P1: Writer - AC 11 | Design | Pending |
| WRITE-12 | P1: Writer - AC 12 | Design | Pending |
| COV-01 | P1: Keyword Coverage - AC 1 | Design | Pending |
| COV-02 | P1: Keyword Coverage - AC 2 | Design | Pending |
| COV-03 | P1: Keyword Coverage - AC 3 | Design | Pending |
| COV-04 | P1: Keyword Coverage - AC 4 | Design | Pending |
| COV-05 | P1: Keyword Coverage - AC 5 | Design | Pending |
| COV-06 | P1: Keyword Coverage - AC 6 | Design | Pending |
| COV-07 | P1: Keyword Coverage - AC 7 | Design | Pending |
| COV-08 | P1: Keyword Coverage - AC 8 | Design | Pending |
| COV-09 | P1: Keyword Coverage - AC 9 | Design | Pending |
| COV-10 | P1: Keyword Coverage - AC 10 | Design | Pending |
| REAN-01 | P2: Re-analyze - AC 1 | Design | Pending |
| REAN-02 | P2: Re-analyze - AC 2 | Design | Pending |
| REAN-03 | P2: Re-analyze - AC 3 | Design | Pending |
| AREA-01 | P2: analyze model area - AC 1 | Design | Pending |
| AREA-02 | P2: analyze model area - AC 2 | Design | Pending |
| AREA-03 | P2: analyze model area - AC 3 | Design | Pending |
| AREA-04 | P2: analyze model area - AC 4 | Design | Pending |

**Coverage:** 56 total, 0 mapped to tasks, 56 unmapped ⚠️ (tasks not written yet)

---

## Glossary

New terms for `GLOSSARY.md` (added in the implementing task). "Job Analysis" describes the Job Description and is distinct from the Assessment, whose _Avoid_ list keeps "Analysis" off the Assessment.

- **Job Analysis**: The model's reading of one Job Description against the Career Library, made before the resume is written: requirements, keywords, ATS phrases, posting verbs, responsibilities, language, the Requirement Mapping and the Clarifying Questions. Stored on the Tailored Resume. _Avoid_: Assessment, JD analysis.
- **Requirement Mapping**: The Job Analysis rows linking each requirement to the Career Items that evidence it, with status match, partial or none. _Avoid_: Experience Mapping (skill term), gap table.
- **Clarifying Question**: A question of the Job Analysis asking the Owner for a fact the Career Library lacks (metric, title, evidence, positioning). _Avoid_: Prompt, quiz.
- **Confirmed Fact**: The Owner's answer to a Clarifying Question, stored on one Tailored Resume and given to the writer as a fact; never written to the Career Library. _Avoid_: Note, custom instruction.
- **Keyword Coverage**: The share of evidenced must-haves whose keywords appear in a Resume Document, computed by code. _Avoid_: ATS score, match percentage.

---

## Sources

- `tailor-resume-to-job` skill `SKILL.md` (Owner's Claude plugin) - reference behaviour: Job Analysis template, Experience Mapping, clarifying questions, Bullet formula, summary shape, honesty rules. Non-binding for layout; no screen capture.
- Handoff from the previous session (gap list 1-7 and the interactive, skippable questions decision).
- `src/services/resume.service.ts` `generate`, `src/llm/default-prompts.ts` `DEFAULT_TAILOR_SYSTEM_PROMPT`, `src/services/tailor/*` - current single-call pipeline.
- `.specs/STATE.md` AD-003 (migrations serialized on `main`), AD-007 (Custom Instructions tags), AD-020 (skill groups from the library only).

---

## Success Criteria

- [ ] Creating a resume shows its Job Analysis, Requirement Mapping and up to 5 Clarifying Questions before any resume text exists.
- [ ] A Confirmed Fact with a number (for example a team size) appears in the generated resume on a real-model run, and no number absent from the Career Library and the Confirmed Facts does.
- [ ] On the Owner's real-model run against one saved posting, Keyword Coverage of the stored resume is at least 70% or every uncovered must-have is listed in the editor.
- [ ] `pnpm lint`, `pnpm typecheck` and `pnpm test` pass with the mock model; no test calls OpenRouter.
