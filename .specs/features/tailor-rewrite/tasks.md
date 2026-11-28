# Tailor Rewrite Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: none - inline (prompt text, one output field, two pure functions)
**Status**: Approved
**Approved**: 2026-11-28 - user: "Aprovo"
**Build**: `pnpm build; pnpm typecheck; pnpm lint`
**Run unit**: `pnpm vitest run --project unit test/unit/llm/default-prompts.test.ts test/unit/services/tailor test/unit/services/career/markdown.test.ts --reporter=verbose`

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CLAUDE.md` (tests use the recording mock model, never a real provider), `vitest.config.ts` projects `unit` / `int`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Prompt text (`src/llm/default-prompts.ts`, `src/services/tailor/rubric.ts`) | unit | Every rule an AC names is asserted present (or absent) by its exact phrase | `test/unit/llm/*.test.ts`, `test/unit/services/tailor/rubric.test.ts` | `pnpm test:unit` |
| Model output schema (`src/services/tailor/output.ts`) | unit | Every new field required and described; descriptions asserted by phrase | `test/unit/services/tailor/output.test.ts` | `pnpm test:unit` |
| Tailor domain functions (`assemble.ts`, `finish.ts`) | unit | 1:1 to ACs; every edge case (extra, missing, duplicate, unknown id) has a test | `test/unit/services/tailor/*.test.ts` | `pnpm test:unit` |
| Career markdown render (`src/services/career/markdown.ts`) | unit | Stack line order as stored | `test/unit/services/career/markdown.test.ts` | `pnpm test:unit` |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After each task (all unit tests) | `pnpm test:unit` |
| Full | Before the last commit | `pnpm test` |
| Build | After each phase | `pnpm build && pnpm typecheck && pnpm lint` |

---

## Execution Plan

### Phase 1: Prompts

```
T1 → T2
```

### Phase 2: Omission IDs

```
T3 → T4
```

### Phase 3: Tech stack order

```
T5 → T6 → T7
```

### Phase 4: Results only from the CV (after the real-model run)

```
T8 → T9 → T10 → T11
```

### Phase 5: Resume voice and summary

```
T12
```

### Phase 6: Prompt without clashing rules

```
T13
```

---

## Task Breakdown

### T1: Rewrite rules in the tailor prompt

**What**: Replace the copy-leaning lines of `DEFAULT_TAILOR_SYSTEM_PROMPT` with the rewrite, job-vocabulary, acronym, distinct-verb, no-invented-number, kept-bullets-only, Custom-Instructions-wording and stack-order rules; drop "accomplishment voice" and "Never copy the job description's phrasing"; keep the "Never introduce…" rule word for word.
**Where**: `src/llm/default-prompts.ts`
**Depends on**: None
**Reuses**: existing `SHARED_RULES`
**Requirement**: REWR-01, REWR-02, REWR-03, REWR-04, REWR-05, REWR-06, REWR-07, REWR-09, REWR-10, REWR-12, REWR-13, REWR-22

**Done when**:

- [x] `test/unit/llm/default-prompts.test.ts` asserts each phrase in C1-C7, C9, C10, C12, C13, C22; the old "Never copy the job description's phrasing" assertion is replaced, not deleted silently
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick

**Commit**: `feat(tailor): rewrite every kept bullet in the job's vocabulary`

---

### T2: Rule 3 allows the job's term for the same activity

**What**: Rewrite rule 3 of `TAILOR_ASSESSMENT_RULES` to allow the job's term for an activity the library states, still forbidding a sibling technology or an inferred skill; rules 1, 2, 4-7 unchanged.
**Where**: `src/services/tailor/rubric.ts`
**Depends on**: T1
**Requirement**: REWR-08, REWR-11

**Done when**:

- [x] `test/unit/services/tailor/rubric.test.ts` asserts the new rule 3 phrases and rules 1, 2, 4-7 equal to their current text
- [x] Gate check passes: `pnpm test:unit`; then `pnpm build && pnpm typecheck && pnpm lint`

**Tests**: unit
**Gate**: build

**Commit**: `feat(tailor): let rule 3 use the job's term for evidenced work`

---

### T3: Omission description names items, not ids

**What**: Change the `omissions.what` description to ask for the item's title and organisation, never its id.
**Where**: `src/services/tailor/output.ts`
**Depends on**: None
**Requirement**: REWR-15

**Done when**:

- [x] `test/unit/services/tailor/output.test.ts` asserts the description phrase
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick

**Commit**: `fix(tailor): ask the model to name omitted items by title`

---

### T4: Replace per-call ids in stored omissions

**What**: In `finish`, replace every id this call issued (`c` + digits, word-bounded) in a model omission's `what` and `reason` with the item's `describeItem` label; leave any other `c` + digits token unchanged.
**Where**: `src/services/tailor/finish.ts`
**Depends on**: T3
**Reuses**: `describeItem` from `assessment.ts`
**Requirement**: REWR-14, REWR-16

**Done when**:

- [x] `test/unit/services/tailor/finish.test.ts` covers an id in `what`, an id in `reason`, and an unknown `c99`
- [x] Gate check passes: `pnpm test:unit`; then `pnpm build && pnpm typecheck && pnpm lint`

**Tests**: unit
**Gate**: build

**Commit**: `fix(tailor): show item names instead of internal ids in omissions`

---

### T5: Per-item stack order in the model output

**What**: Add a required, described `skills` array to each `items[]` entry of `TailorOutputSchema` (the item's CV stack, ordered with the job's technologies first); update `sampleReplyV2` and the inline test replies to pass it.
**Where**: `src/services/tailor/output.ts` (fixtures in `test/` follow the type)
**Depends on**: None
**Requirement**: REWR-18 (input to the order)

**Done when**:

- [x] `test/unit/services/tailor/output.test.ts` asserts the field is required and its description phrase; the existing "requires every field" test still passes
- [x] Gate check passes: `pnpm test:unit`; `pnpm typecheck`

**Tests**: unit
**Gate**: quick

**Commit**: `feat(tailor): let the model return each item's stack order`

---

### T6: Order each item's stack in code

**What**: In `assemble`, set each returned experience, project and skill-group item's `skills` to the returned entries that match a CV entry (case-insensitive, first occurrence, CV spelling), then the CV entries left out in CV order; unknown entries dropped. Restored items keep the CV order.
**Where**: `src/services/tailor/assemble.ts`
**Depends on**: T5
**Requirement**: REWR-17, REWR-18, REWR-19, REWR-20, REWR-21

**Done when**:

- [x] `test/unit/services/tailor/assemble.test.ts` covers reorder, missing entry, extra entry, duplicate entry, case difference, and the "never adds or removes" set equality
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick

**Commit**: `feat(tailor): order each item's stack with the job's technologies first`

---

### T7: Stack line follows the stored order

**What**: Prove the resume markdown (print and download body) writes the "Stack:" line after the bullets in the stored order; no source change expected.
**Where**: `test/unit/services/career/markdown.test.ts`
**Depends on**: T6
**Requirement**: REWR-23

**Done when**:

- [x] New test renders an item with `skills: ["Go", "Java"]` and asserts `Stack: Go, Java` after the last bullet
- [x] Gate check passes: `pnpm test`; then `pnpm build && pnpm typecheck && pnpm lint`

**Tests**: unit
**Gate**: full

**Commit**: `test(career): pin the Stack line to the stored order`

---

### T8: No invented results, no restated meta, no text for empty items

**What**: Add to `DEFAULT_TAILOR_SYSTEM_PROMPT` the result-only-from-CV rule, the no-restated-title/employer/location/dates rule, and the empty-text rule.
**Where**: `src/llm/default-prompts.ts`
**Depends on**: None
**Requirement**: REWR-24, REWR-25, REWR-27

**Done when**:

- [x] `test/unit/llm/default-prompts.test.ts` asserts the phrases of C25, C26, C28
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick

**Commit**: `fix(tailor): forbid invented results and restated headings in the rewrite`

---

### T9: Keep an empty CV text empty

**What**: In `assemble`, store an empty text for an item whose CV text is empty, whatever the model returns.
**Where**: `src/services/tailor/assemble.ts`
**Depends on**: T8
**Requirement**: REWR-26

**Done when**:

- [x] `test/unit/services/tailor/assemble.test.ts` covers an experience with empty CV text and model text "Software Engineer at Contoso. Contributed to it."
- [x] Gate check passes: `pnpm test`; then `pnpm build && pnpm typecheck && pnpm lint`

**Tests**: unit
**Gate**: full

**Commit**: `fix(tailor): keep an item's text empty when the CV has none`

---

### T10: Cap an item's bullets at its CV count

**What**: In `assemble`, keep at most as many returned bullets as the CV item has, taking the first ones.
**Where**: `src/services/tailor/assemble.ts`
**Depends on**: T9
**Requirement**: REWR-28

**Done when**:

- [x] `test/unit/services/tailor/assemble.test.ts` covers a role with 2 CV bullets and 3 returned
- [x] Gate check passes: `pnpm test:unit`

**Tests**: unit
**Gate**: quick

**Commit**: `fix(tailor): never store more bullets than the CV item has`

---

### T11: Keep the CV text when the model empties it

**What**: In `assemble`, store the CV text when the CV item has text and the model returns an empty one.
**Where**: `src/services/tailor/assemble.ts`
**Depends on**: T10
**Requirement**: REWR-29

**Done when**:

- [x] `test/unit/services/tailor/assemble.test.ts` covers an item with CV text and an empty returned text
- [x] Gate check passes: `pnpm test`; then `pnpm build && pnpm typecheck && pnpm lint`

**Tests**: unit
**Gate**: full

**Commit**: `fix(tailor): keep the CV text when the model returns none`

---

### T12: Resume voice, tense, summary and bullet example

**What**: Split the person-reference line out of `SHARED_RULES` so only the chat prompts keep the third-person rule; add to `DEFAULT_TAILOR_SYSTEM_PROMPT` the implied-first-person voice, present/past tense, 2-3 sentence summary and weak/strong example rules.
**Where**: `src/llm/default-prompts.ts`
**Depends on**: None
**Requirement**: REWR-30, REWR-31, REWR-32, REWR-33, REWR-34

**Done when**:

- [x] `test/unit/llm/default-prompts.test.ts` asserts C31-C35
- [x] Gate check passes: `pnpm test:unit`; then `pnpm build && pnpm typecheck && pnpm lint`

**Tests**: unit
**Gate**: build

**Commit**: `feat(tailor): write the resume in resume voice and tense`

---

### T13: Bullet order, prose-only job terms and marker wording

**What**: In `DEFAULT_TAILOR_SYSTEM_PROMPT`, add the matching-bullets-first rule (removed after run 5, user: "tira"), scope the job-term and acronym rules (and assessment rule 3 in `src/services/tailor/rubric.ts`) to bullets, item text and the summary, say the stack keeps the CV's spelling and name the `<cv>` tags; in `SHARED_RULES`, name the data markers by their `_START`/`_END` pattern.
**Where**: `src/llm/default-prompts.ts`, `scripts/seed.sql` (regenerated)
**Depends on**: None
**Requirement**: REWR-35, REWR-36, REWR-37, REWR-38

**Done when**:

- [x] `test/unit/llm/default-prompts.test.ts` asserts C36-C38; `test/unit/services/tailor/rubric.test.ts` asserts C39
- [x] Gate check passes: `pnpm test:unit`; then `pnpm build && pnpm typecheck && pnpm lint`

**Tests**: unit
**Gate**: build

**Commit**: `fix(tailor): order bullets by the job and settle clashing prompt rules`

---

## Checks

**C1** - The tailor prompt tells the model to rewrite every kept bullet and item text, never copy a CV sentence unchanged (REWR-01, AC 1)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt rewrites every kept bullet and item text

**C2** - The tailor prompt gives the shape "power verb + what + result + context" and example verbs for leadership, achievement, technical and communication work (REWR-02, AC 2)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt gives the bullet shape and verb families

**C3** - The tailor prompt no longer contains "accomplishment voice" (REWR-03, AC 3)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt drops the accomplishment voice

**C4** - The tailor prompt asks for a different opening verb per bullet within a role (REWR-04, AC 4)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt varies the opening verb within a role

**C5** - The tailor prompt asks for the job's exact terms for work the CV states, including the same activity in the job's vocabulary (REWR-05, Job vocabulary AC 1)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt uses the job's terms for evidenced work

**C6** - The tailor prompt asks to write an acronym the job uses spelled out and abbreviated once (REWR-06, Job vocabulary AC 2)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt spells out acronyms once

**C7** - The tailor prompt no longer contains "Never copy the job description's phrasing" and still forbids "strong experience with" / "hands-on" as a claim (REWR-07, Job vocabulary AC 3)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt forbids requirement wording as a claim only

**C8** - Rule 3 allows the job's term for the same activity and still forbids a sibling technology or an inferred skill (REWR-08, Job vocabulary AC 4)
Proof: run unit | ✓ |unit| test/unit/services/tailor/rubric.test.ts > score rubric > rule 3 allows the job's term for the same activity, in prose only

**C9** - The tailor prompt keeps "Never introduce a skill, tool, employer, job title, date, certification or metric that is absent from the CV" (REWR-09, No invention AC 1)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt keeps the no-invention rule

**C10** - The tailor prompt says a bullet without a number states only the CV's scale or impact and never adds a number, percentage or amount (REWR-10, No invention AC 2)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt never adds a number

**C11** - Rules 1, 2, 4, 5, 6 and 7 equal their text before this feature (REWR-11, No invention AC 3)
Proof: run unit | ✓ |unit| test/unit/services/tailor/rubric.test.ts > score rubric > keeps rules 1, 2 and 4 to 7 word for word

**C12** - The tailor prompt's rewrite rule applies to kept bullets only and never adds a bullet (REWR-12, Edge)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt never adds a bullet to fit the shape

**C13** - The tailor prompt lets Custom Instructions keep the CV's wording (REWR-13, Edge)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt lets Custom Instructions keep the CV wording

**C14** - A model omission "Remaining 7 bullets from c1" is stored with the first item's label and no `c1`, in `what` and in `reason` (REWR-14, Omissions AC 1)
Proof: run unit | ✓ |unit| test/unit/services/tailor/finish.test.ts > finish > replaces this call's ids in omissions with item labels

**C15** - The `omissions.what` description asks for the item's title and organisation, never its id (REWR-15, Omissions AC 2)
Proof: run unit | ✓ |unit| test/unit/services/tailor/output.test.ts > tailor assessment schema > asks omissions to name items by title, never by id

**C16** - A `c99` that this call did not issue stays unchanged (REWR-16, Omissions AC 3)
Proof: run unit | ✓ |unit| test/unit/services/tailor/finish.test.ts > finish > leaves an id this call did not issue unchanged

**C17** - Each stored experience, project and skill-group item has exactly its CV stack entries as a set (REWR-17, Tech stack AC 1)
Proof: run unit | ✓ |unit| test/unit/services/tailor/assemble.test.ts > assemble v2 > keeps exactly the CV stack entries of every item

**C24** - A CV stack ["Go", "GO", "Java", "Go"] with returned ["java", "go"] is stored as ["Java", "Go", "GO", "Go"]: each CV occurrence kept once (REWR-17, Tech stack AC 1; Verifier F1)
Proof: run unit | ✓ |unit| test/unit/services/tailor/assemble.test.ts > assemble v2 > keeps a CV stack entry repeated in the CV once per occurrence

**C18** - A returned stack order is stored in that order (REWR-18, Tech stack AC 2)
Proof: run unit | ✓ |unit| test/unit/services/tailor/assemble.test.ts > assemble v2 > stores the stack in the model's order

**C19** - CV entries the model left out are appended in CV order (REWR-19, Tech stack AC 3)
Proof: run unit | ✓ |unit| test/unit/services/tailor/assemble.test.ts > assemble v2 > appends left-out stack entries in CV order

**C20** - An entry absent from the item's CV stack (case-insensitive) is dropped (REWR-20, Tech stack AC 4)
Proof: run unit | ✓ |unit| test/unit/services/tailor/assemble.test.ts > assemble v2 > drops a stack entry the CV item lacks

**C21** - A repeated entry is kept once, at its first position (REWR-21, Tech stack AC 5)
Proof: run unit | ✓ |unit| test/unit/services/tailor/assemble.test.ts > assemble v2 > keeps a repeated stack entry once

**C22** - The tailor prompt asks to order each item's stack with the job's technologies first (REWR-22, Tech stack AC 6)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt orders each stack by the job

**C23** - The resume markdown writes "Stack: Go, Java" after the last bullet for stored skills ["Go", "Java"] (REWR-23, Tech stack AC 7)
Proof: run unit | ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown > writes the Stack line after the bullets in stored order


**C25** - The tailor prompt allows a result only when the CV states it, ends the bullet at what + context otherwise, and forbids an outcome, benefit, purpose or detail the bullet does not state, even from the stack (REWR-24, Results AC 1)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt writes a result only when the CV states it

**C26** - The tailor prompt forbids restating an item's title, employer, location or dates in its text (REWR-25, Results AC 2)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt forbids restating the meta line in item text

**C27** - An item whose CV text is empty is stored with an empty text when the model returns "Software Engineer at Contoso. Contributed to it." (REWR-26, Results AC 3)
Proof: run unit | ✓ |unit| test/unit/services/tailor/assemble.test.ts > assemble v2 > keeps an item's text empty when the CV has none

**C28** - The tailor prompt says an item the CV gives no text keeps an empty text (REWR-27, Results AC 4)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt keeps an empty CV text empty


**C29** - A role with CV bullets ["A", "B"] and returned ["X", "Y", "Z"] is stored with ["X", "Y"] (REWR-28, Results AC 5)
Proof: run unit | ✓ |unit| test/unit/services/tailor/assemble.test.ts > assemble v2 > never stores more bullets than the CV item has

**C30** - An item with CV text "Works on the payments platform." and returned text "" is stored with the CV text (REWR-29, Results AC 6)
Proof: run unit | ✓ |unit| test/unit/services/tailor/assemble.test.ts > assemble v2 > keeps the CV text when the model returns none


**C31** - The tailor prompt asks for present tense in a current role's bullets and past tense in a past role's, by today's date (REWR-30, Voice AC 1)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt sets bullet tense by today's date

**C32** - The tailor prompt asks for implied first person without "I", "my" or "the candidate", and drops "in the third person; never speak as them" (REWR-31, Voice AC 2)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt writes in implied first person

**C33** - The tailor prompt asks for a 2 to 3 sentence summary grounded only in the CV's years, domain and matching strengths (REWR-32, Voice AC 3)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt grounds a short summary in the CV

**C34** - The tailor prompt gives a weak and a strong bullet, and the strong one adds no number (REWR-33, Voice AC 4)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt shows a weak and a strong bullet without a new number

**C35** - The public and recruiter prompts keep the third-person "the candidate" rule (REWR-34, Voice AC 5)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > chat prompts keep the third-person candidate rule

---

**C36** - The tailor prompt holds no rule asking to reorder the bullets within a role (REWR-35, Clash AC 1)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt sends no bullet-order rule

**C37** - The tailor prompt applies job terms and acronyms to bullets, item text and the summary only, and keeps the CV's spelling in the stack (REWR-36, Clash AC 2)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt mirrors job terms in prose only and keeps the CV stack spelling

**C38** - No prompt names a literal <<<NAME_START>>>; each names the _START/_END marker pattern, and the tailor prompt names the <cv> tags (REWR-37, Clash AC 3)
Proof: run unit | ✓ |unit| test/unit/llm/default-prompts.test.ts > default prompt rules > treat delimited text as data in every prompt

**C39** - Assessment rule 3 applies the job's terms to bullets, item text and the summary only, and keeps a stack entry in the career library's spelling (REWR-38, Clash AC 4)
Proof: run unit | ✓ |unit| test/unit/services/tailor/rubric.test.ts > score rubric > rule 3 allows the job's term for the same activity, in prose only

## Handoff

**Settled mid-build:** after the real-model run (invented results, restated meta, text for an empty item) - user: "Prompt + código (Recommended)"; added REWR-24..27, T8, T9, C25..C28; after run 3 (gemini-3.5-flash-lite added a bullet and emptied a CV text) - user: "Sim, bloquear"; added REWR-28..29, T10, T11, C29, C30; pasted ATS prompt - user: "Sim, incorporar"; added REWR-30..34, T12, C31..C35; after run 4 the bullet example leaked into a payments-domain sample - user: "Sim, trocar"; example moved to monthly sales reports; pasted prompt critique - user: "ok"; added REWR-35..37, T13, C36..C38; run 5 showed the bullet-order rule brings copying back on gemini-3.5-flash-lite - user: "tira"; REWR-35 and C36 now assert the rule is absent; Verifier round 4 found rule 3 renaming skills with no prose limit - added REWR-38, C39 under the same "ok"
**Dispatched:** Verifier round 1 at HEAD 465fcf5 (validate.md); no screens sub-agent (no captures); Verifier round 1 returned FAIL (F1, closed 37420ae); same Verifier resumed for amendment checks C25..C30 at HEAD 4f9b70e
**Walked:** none - no screen changes; the real-model run is recorded in `real-model-run.md`

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6

Phase 1:  T1 ------→ T2
Phase 2:  T3 ------→ T4
Phase 3:  T5 ------→ T6 ------→ T7
Phase 4:  T8 ------→ T9 ------→ T10 ------→ T11
Phase 5:  T12
Phase 6:  T13
```
