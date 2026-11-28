# Tailor Rewrite Specification

**Approved**: 2026-11-28 - user: "Aprovo"; amendment REWR-24..27 after the real-model run - user: "Prompt + código (Recommended)"; amendment REWR-28..29 after run 3 - user: "Sim, bloquear"; amendment REWR-30..33 from the pasted ATS prompt - user: "Sim, incorporar"; amendment REWR-35..37 from a pasted prompt critique - user: "ok" (to doing 1, 3 and 4, leaving the "never copy" rule as it is); REWR-35 reversed after run 5 - user: "tira"; REWR-38 from Verifier round 4, under the same "ok" to keeping the stack in the CV's spelling

**Depends on**: `structured-resume`, `honest-assessment` (in `origin/main`). `tailor-length-budget` will not be merged. Touches: `src/llm/default-prompts.ts` (`DEFAULT_TAILOR_SYSTEM_PROMPT`), `src/services/tailor/rubric.ts` (`TAILOR_ASSESSMENT_RULES` rule 3), `src/services/tailor/{finish,output,assemble}.ts` (omission IDs, tech stack order), their tests. The model output schema (`TailorOutputSchema`) gains a per-item `skills` order; the stored Resume Document and assessment schemas do not change; no migration.

## Problem Statement

A Tailored Resume today reads almost like a copy of the Master CV. The tailor prompt tells the model to keep "the candidate's accomplishment voice", forbids the job description's phrasing outright and allows only exact synonyms, and never asks it to rewrite a bullet, so the model reorders and trims but keeps the CV's sentences. The Owner wants each kept bullet rewritten against the job description, in its vocabulary, the way a resume-tailoring coach would, while the no-invention rule stays.

## Goals

- [ ] Every kept bullet of a generated Tailored Resume is rewritten in the shape power verb + what + result + context.
- [ ] Work the Master CV evidences is described in the job description's own terms.
- [ ] Each role's tech stack and each skill group lists the technologies the job asks for first, with nothing added or removed.
- [ ] No skill, tool, employer, title, date, certification or metric absent from the Master CV appears in the resume (unchanged invariant).

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Requirement match table, keyword add/present lists, "changes made", cover letter / LinkedIn / interview suggestions | User: "o formato do output atual é bom" - Resume Document + assessment stay |
| Suggesting metrics the Owner could add to the CV | User chose "Reescreve sem métrica" |
| Resume Document or assessment schema changes | Output format stays |
| Renaming or filtering tech stack entries | User chose "Reordenar pela vaga": all entries stay, under their CV names |
| Asking the Owner follow-up questions during generation | Generation stays one-shot |
| Industry-specific sections (portfolio, licenses) | Sections come from the Master CV |
| Changing the public or recruiter chat prompts | Tailor only |
| Model reordering items | Source order stays (structured-resume) |
| Length budget, page target, per-role bullet caps | User: "Não limitar"; `tailor-length-budget` dropped |
| Changing `TAILOR_MAX_OUTPUT_TOKENS` | Stays 6000 |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Rewrite depth | Every kept bullet is rewritten | User: "Todos, estilo template (Recommended)" | y |
| Reframing in job vocabulary | Allowed for the same activity the CV states; a sibling technology or an unevidenced claim stays forbidden | User: "Sim, reenquadrar (Recommended)" | y |
| Bullet without a metric | Rewritten without a number, using only scale or impact the CV states | User: "Reescreve sem métrica (Recommended)" | y |
| Rewritten bullet length | No limit: a rewritten bullet may be longer than the CV bullet; no per-role bullet quota; `TAILOR_MAX_OUTPUT_TOKENS` stays 6000 | User: "Não limitar"; `tailor-length-budget` (bullet quotas) will not be merged - user: "tailor-length-budget estava tirando tudo do cv" | y |
| Internal item IDs (`c1`…) shown in "What was left out" | Fixed in this feature: code replaces each known per-call ID in a model omission with the item's `describeItem` label | User: "Incluir aqui" | y |
| An ID-shaped token (`c` + digits) that matches no item of this call | Left as is | It may be real text; only IDs this call issued are known to be internal | y - user: "Aprovo" |
| Tech stack in the resume | Every technology of the role (and of each skill group) stays; the ones the job asks for come first | User: "Reordenar pela vaga (Recommended)" | y |
| Who orders the stack | The model returns an order per item; code keeps each returned entry that matches a CV entry (case-insensitive, first occurrence), then appends the CV entries it left out in CV order, and drops anything else | Product rule (nothing added, nothing removed) is enforced in code, not trusted to the model | y - settled by REWR-17..23 |
| Stack entry names | Copied from the CV, never renamed to the job's term | Option chosen promised "nunca adiciona"; a rename is the model's text, not the CV's | y - settled by REWR-17..23 |
| Process | Spec-driven | User: "Spec-driven (tlc) (Recommended)" | y |
| Where the new prompt reaches production | Through `DEFAULT_TAILOR_SYSTEM_PROMPT`; `pnpm db:seed` already overwrites the stored Profile tailor prompt with the default (d7fd365) | The Profile prompt is what the service sends; seed is the existing path that refreshes it | y - user: "Aprovo" |
| Power-verb list | The prompt names verb families (leadership, achievement, technical, communication) as examples, not a closed list | A closed list would make bullets repetitive | y - user: "Aprovo" |
| Item text (summary paragraphs, project text) | Same rewrite rules apply to item text, not only bullets | Copying is the same problem there | y - user: "Aprovo" |
| How the rewrite is proved | Unit tests assert the rules are in the system prompt sent to the model; one real-model run on a sample CV + job description is recorded in `real-model-run.md` as a Success Criterion, not a check | The mock model cannot judge wording; the prompt is the code under change | y - user: "Aprovo" |
| Branch | New branch `feat/tailor-rewrite` from `origin/main` (d42a0b1); `tailor-length-budget` is not in it, so the prompt base has no per-role bullet caps | User: "o branch tem q ser a partir de origin/main" | y |

**Open questions:** none beyond the unconfirmed rows above.

---

## User Stories

### P1: Rewritten bullets ⭐ MVP

**User Story**: As the Owner, I want every kept bullet rewritten against the job description so that the Tailored Resume reads as written for that job, not as my CV reordered.

**Why P1**: This is the whole request.

**Acceptance Criteria**:

1. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that tells the model to rewrite every kept bullet and every item text, never to copy a CV sentence unchanged.  <!-- event-driven -->
2. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that gives the bullet shape "power verb + what + result + context" and names example verbs for leadership, achievement, technical and communication work.  <!-- event-driven -->
3. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that no longer contains "accomplishment voice".  <!-- event-driven -->
4. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that tells the model to open each bullet with a different verb where the role has more than one bullet.  <!-- event-driven -->

**Independent Test**: Generate a resume with the mock model and read the recorded system prompt.

---

### P1: Job vocabulary for evidenced work ⭐ MVP

**User Story**: As the Owner, I want my real experience described in the job description's terms so that recruiters and ATS match it.

**Why P1**: Keyword match is the reason to tailor.

**Acceptance Criteria**:

1. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that tells the model to use the job description's exact terms for work, tools and outcomes the CV states, including describing the same activity in the job's vocabulary.  <!-- event-driven -->
2. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that tells the model to write an acronym the job uses both spelled out and abbreviated once.  <!-- event-driven -->
3. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that no longer contains "Never copy the job description's phrasing" and still forbids the job's requirement wording ("strong experience with", "hands-on") as a claim.  <!-- event-driven -->
4. WHEN a Tailored Resume is generated THEN the system SHALL send assessment rule 3 allowing the job's term for the same activity the career library states, and still forbidding a sibling technology or an inferred skill.  <!-- event-driven -->

**Independent Test**: Generate a resume with the mock model and read the recorded system prompt.

---

### P1: No invention ⭐ MVP

**User Story**: As the Owner, I want the stronger rewrite to stay truthful so that nothing in the resume is false.

**Why P1**: Core honesty invariant.

**Acceptance Criteria**:

1. The system SHALL send a tailor system prompt that keeps the rule "Never introduce a skill, tool, employer, job title, date, certification or metric that is absent from the CV".  <!-- ubiquitous -->
2. IF a CV bullet states no number THEN the system SHALL send a tailor system prompt that tells the model to state only the scale or impact the CV gives and never to add a number, percentage or amount.  <!-- unwanted-behavior -->
3. The system SHALL keep assessment rules 1, 2, 4, 5, 6 and 7 word for word.  <!-- ubiquitous -->

**Independent Test**: Read the recorded system prompt; compare rules against the current text.

---

### P1: Tech stack ordered by the job ⭐ MVP

**User Story**: As the Owner, I want each role's tech stack and each skill group to list the technologies the job asks for first so that a recruiter sees the match at a glance.

**Why P1**: User: "nao podemos esquecer de inserir o tech stack".

**Acceptance Criteria**:

1. WHEN a Tailored Resume is generated THEN the system SHALL store each experience, project and skill-group item with exactly the CV's tech stack entries, none added and none removed.  <!-- event-driven -->
2. WHEN the model returns a stack order for an item THEN the system SHALL store the entries in that order.  <!-- event-driven -->
3. IF the model's stack for an item omits a CV entry THEN the system SHALL append the omitted entries after the returned ones, in CV order.  <!-- unwanted-behavior -->
4. IF the model's stack for an item contains an entry absent from that item's CV stack (case-insensitive) THEN the system SHALL drop that entry.  <!-- unwanted-behavior -->
5. IF the model's stack for an item repeats an entry THEN the system SHALL keep only its first occurrence.  <!-- unwanted-behavior -->
6. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that tells the model to order each item's stack with the technologies the job asks for first.  <!-- event-driven -->
7. WHEN a Tailored Resume is printed or downloaded THEN the system SHALL show each experience and project's stack as the "Stack:" line after its bullets, in the stored order.  <!-- event-driven -->

**Independent Test**: Generate with a mock model that returns a reordered stack plus one extra and one missing entry; the stored item has the CV's entries, returned ones first, the extra gone, the missing one last.

---

### P1: "What was left out" names items, not IDs ⭐ MVP

**User Story**: As the Owner, I want each omission to name the role or item it refers to so that I can tell what was cut.

**Why P1**: The screenshot shows "Remaining 7 bullets from c1", which the Owner cannot read; the IDs are internal to one generation call.

**Acceptance Criteria**:

1. IF a model omission's `what` or `reason` contains a per-call item ID (for example `c1`) issued for this generation THEN the system SHALL store that text with the ID replaced by the item's `describeItem` label.  <!-- unwanted-behavior -->
2. WHEN a Tailored Resume is generated THEN the system SHALL send an `omissions.what` description that tells the model to name the item by its title and organisation, never by its id.  <!-- event-driven -->
3. IF an omission contains a `c` + digits token that is not an ID issued for this generation THEN the system SHALL store that token unchanged.  <!-- unwanted-behavior -->

**Independent Test**: Generate with a mock model whose omission reads "Remaining 7 bullets from c1"; the stored omission names the first item's label and contains no `c1`.

---

### P1: Results only from the CV ⭐ MVP

**User Story**: As the Owner, I want the rewrite to claim no outcome the CV does not state so that every bullet stays true.

**Why P1**: The real-model run (`real-model-run.md`) invented outcomes ("improving deployment speed and reliability"), restated title and employer in item text, and wrote text for a role with none. User: "Prompt + código (Recommended)".

**Acceptance Criteria**:

1. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that tells the model to write the result part of a bullet only when the CV states that result, to otherwise end the bullet at what + context, and never to add an outcome, benefit, purpose or detail the bullet does not state, even one from the role's stack.  <!-- event-driven -->
2. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that tells the model never to restate an item's title, employer, location or dates in its text.  <!-- event-driven -->
3. IF a CV item's text is empty THEN the system SHALL store that item's text empty, whatever text the model returns.  <!-- unwanted-behavior -->
4. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that tells the model an item the CV gives no text keeps an empty text.  <!-- event-driven -->

5. IF the model returns more bullets for an item than its CV item has THEN the system SHALL store only the first returned bullets, as many as the CV item has.  <!-- unwanted-behavior -->
6. IF a CV item's text is not empty and the model returns an empty text for it THEN the system SHALL store the CV text.  <!-- unwanted-behavior -->

**Independent Test**: Mock model returning text for an item whose CV text is empty; the stored text is empty. Then one more real-model run on the same sample.

---

### P1: Resume voice and summary ⭐ MVP

**User Story**: As the Owner, I want the resume written in standard resume voice and tense, with a short grounded summary, so that it reads like a resume and not like a description of me.

**Why P1**: User asked whether a pasted ATS prompt fits the app; its voice, tense, summary and example rules were kept - user: "Sim, incorporar". Its marker names, Markdown section output and synonym-only mirroring were not (they do not match the JSON output or revert REWR-05/07).

**Acceptance Criteria**:

1. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that tells the model to write a current role's bullets in present tense and a past role's bullets in past tense, judged by today's date.  <!-- event-driven -->
2. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that tells the model to write resume text in implied first person, never using "I", "my" or "the candidate", and that no longer contains "in the third person; never speak as them".  <!-- event-driven -->
3. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that tells the model to write the summary in 2 to 3 sentences grounded only in the CV's years of experience, core domain and the strengths that match the job.  <!-- event-driven -->
4. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that gives a weak and a strong bullet example whose strong bullet states no number absent from its weak bullet.  <!-- event-driven -->
5. The system SHALL keep "Refer to the person as \"the candidate\", in the third person; never speak as them." in the public and recruiter chat prompts.  <!-- ubiquitous -->

**Independent Test**: Read the tailor and chat default prompts.

---

### P1: Prompt without clashing rules

**User Story**: As the Owner, I want the tailor prompt free of rules that pull opposite ways, so that the model follows each one instead of picking one at random.

**Why P1**: A pasted critique of the prompt found that the job-term and acronym rules collide with the CV-spelled stack, that the data-marker rule names a literal `<<<NAME_START>>>` no input uses, and that nothing puts the matching bullets first in a role. User: "ok" to fixing those three; the "never copy a CV sentence unchanged" rule stays, since loosening it brings back the copying this feature removes. Run 5 showed the bullet-order rule makes gemini-3.5-flash-lite copy bullets again (2 of 3 runs, 0 before), so REWR-35 now keeps the prompt free of it - user: "tira". Ordering bullets by the job, if wanted later, belongs in code with a schema change, as the stack order does.

**Acceptance Criteria**:

1. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt that holds no rule asking the model to reorder the bullets within a role.  <!-- event-driven -->
2. WHEN a Tailored Resume is generated THEN the system SHALL send a tailor system prompt whose job-term and acronym rules apply to bullets, item text and the summary only, and whose stack rule says each stack entry keeps the CV's spelling, never renamed to the job's term.  <!-- event-driven -->
3. The system SHALL send public, recruiter and tailor prompts whose data rule names the markers by their `_START` and `_END` pattern instead of a literal `<<<NAME_START>>>`, and a tailor prompt that says the CV arrives inside `<cv>` tags.  <!-- ubiquitous -->
4. WHEN a Tailored Resume is generated THEN the system SHALL send assessment rule 3 limited to bullets, item text and the summary, with a stack entry keeping the career library's spelling.  <!-- event-driven -->

**Independent Test**: Read the three default prompts.

---

## Edge Cases

- IF a role keeps zero bullets THEN the system SHALL send a tailor system prompt whose rewrite rule applies only to kept bullets (no bullet is added to reach the shape).
- IF Custom Instructions ask to keep the CV's wording THEN the system SHALL let them control wording, since rule 7 already lets them control tone and emphasis.

Remaining dimensions N/A for this scope: no persistence, auth, concurrency or new external call changes; the prompt is sent through the existing generation path.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| REWR-01 | P1: Rewritten bullets (AC1) | Tasks | Pending |
| REWR-02 | P1: Rewritten bullets (AC2) | Tasks | Pending |
| REWR-03 | P1: Rewritten bullets (AC3) | Tasks | Pending |
| REWR-04 | P1: Rewritten bullets (AC4) | Tasks | Pending |
| REWR-05 | P1: Job vocabulary (AC1) | Tasks | Pending |
| REWR-06 | P1: Job vocabulary (AC2) | Tasks | Pending |
| REWR-07 | P1: Job vocabulary (AC3) | Tasks | Pending |
| REWR-08 | P1: Job vocabulary (AC4) | Tasks | Pending |
| REWR-09 | P1: No invention (AC1) | Tasks | Pending |
| REWR-10 | P1: No invention (AC2) | Tasks | Pending |
| REWR-11 | P1: No invention (AC3) | Tasks | Pending |
| REWR-12 | Edge: zero bullets | Tasks | Pending |
| REWR-13 | Edge: Custom Instructions | Tasks | Pending |
| REWR-14 | P1: Omissions name items (AC1) | Tasks | Pending |
| REWR-15 | P1: Omissions name items (AC2) | Tasks | Pending |
| REWR-16 | P1: Omissions name items (AC3) | Tasks | Pending |
| REWR-17 | P1: Tech stack (AC1) | Tasks | Pending |
| REWR-18 | P1: Tech stack (AC2) | Tasks | Pending |
| REWR-19 | P1: Tech stack (AC3) | Tasks | Pending |
| REWR-20 | P1: Tech stack (AC4) | Tasks | Pending |
| REWR-21 | P1: Tech stack (AC5) | Tasks | Pending |
| REWR-22 | P1: Tech stack (AC6) | Tasks | Pending |
| REWR-23 | P1: Tech stack (AC7) | Tasks | Pending |

| REWR-24 | P1: Results only from the CV (AC1) | Tasks | Pending |
| REWR-25 | P1: Results only from the CV (AC2) | Tasks | Pending |
| REWR-26 | P1: Results only from the CV (AC3) | Tasks | Pending |
| REWR-27 | P1: Results only from the CV (AC4) | Tasks | Pending |
| REWR-28 | P1: Results only from the CV (AC5) | Tasks | Pending |
| REWR-29 | P1: Results only from the CV (AC6) | Tasks | Pending |
| REWR-30 | P1: Resume voice and summary (AC1) | Tasks | Pending |
| REWR-31 | P1: Resume voice and summary (AC2) | Tasks | Pending |
| REWR-32 | P1: Resume voice and summary (AC3) | Tasks | Pending |
| REWR-33 | P1: Resume voice and summary (AC4) | Tasks | Pending |
| REWR-34 | P1: Resume voice and summary (AC5) | Tasks | Pending |
| REWR-35 | P1: Prompt without clashing rules (AC1) | Tasks | Pending |
| REWR-36 | P1: Prompt without clashing rules (AC2) | Tasks | Pending |
| REWR-37 | P1: Prompt without clashing rules (AC3) | Tasks | Pending |
| REWR-38 | P1: Prompt without clashing rules (AC4) | Tasks | Pending |

**Coverage:** 38 total, 38 mapped to tasks

---

## Sources

- User request (2026-11-28): Resume Tailor template - settles rewrite shape, power verbs, quantification formula, ATS keyword and acronym tips.
- User-pasted ATS resume prompt (2026-11-28) - settles voice, tense, summary length and the weak/strong example; its CV markers, Markdown section output and synonym-only mirroring are not adopted.
- User-pasted critique of the tailor prompt (2026-11-29) - settles bullet order within a role, prose-only job terms, CV-spelled stack and the marker wording; its "do not leave weak phrasing unchanged" rewording is not adopted.
- User: "nao podemos esquecer de inserir o tech stack" - settles the tech stack story.
- User: "o formato do output atual é bom, mas o que esse prompt faz é melhorar o curriculum pra ter um resume mais proximo ao job description... hj era quase copia e cola" - settles scope (wording, not format).

---

## Success Criteria

- [ ] One real-model run on a sample Master CV + job description, recorded in `real-model-run.md`: no kept bullet matches its CV sentence word for word, and no fact absent from the CV appears.
- [ ] All existing tailor tests still pass.
