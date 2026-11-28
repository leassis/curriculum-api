# Resume Style Checks Specification

**Approved**: [written when the user approves]

**Depends on**: `tailored-resumes`, `structured-resume`, `honest-assessment`. No schema change, no migration. Touches: a new `src/services/tailor/style.ts`, `src/services/resume.service.ts` (system prompt assembly, line 317), `src/admin/resumes/{routes.ts,view.tsx}`, `GLOSSARY.md`, their tests. Shares `src/admin/resumes/view.tsx` and the tailor system prompt with `resume-length-budget`; build after or before it, never in parallel on the same files.

## Problem Statement

The tailor model writes headline, summary, item text and bullets with no check on how they read. Two failures reach the printed resume unseen: wording that recruiters recognise as machine-written (words like "leverage", "spearhead", "robust"; bullets that end in a vague "-ing" phrase such as ", enabling faster delivery"; many em-dashes), and verb upgrades, where a bullet the Career Library states as shared work ("Contributed to the billing migration") comes back as ownership ("Led the billing migration"). The prompt forbids invented facts, but nothing in code catches an inflated verb. Idea taken from claude-resume-kit (`ai_fingerprint_rules.md`, "Verb Discipline").

## Goals

- [ ] Every Style Check hit in a Tailored Resume is listed in the resume editor with where it is and the exact text that matched.
- [ ] A bullet whose leading ownership verb has no support in its source Career Item is flagged.
- [ ] The tailor model receives the same word lists and rules the code checks, from one set of constants.
- [ ] No Style Check changes resume text; the Owner decides every fix.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Code rewriting or swapping words | User chose warn-only (Q1): word swaps break conjugation and could change meaning |
| Retrying the model call on hits | User chose warn-only (Q1); doubles cost and latency |
| Storing hits with the Assessment | User chose live checks (Q2); no migration, warnings follow the Owner's edits |
| Portuguese or other non-English word lists and verb ladder | User chose English lists only (Q4) |
| Detecting the resume's language | User chose to run every check on every resume (Q4) |
| Owner-editable word lists (Settings Overrides) | Lists are code constants; editing them is a later feature |
| Sentence-length variety, "not X, it's Y" reframes, rhetorical questions | Cover-letter prose rules from the source; hard to check without false alarms on bullets |
| Checking the Career Library editor, public chat or Recruiter Chat answers | This feature covers Tailored Resumes only |
| Verb checks on headline, summary or item text | Only bullets carry a leading action verb that maps to one source item |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| What happens on a hit (Q1) | Warn in the editor only; code never changes text | Owner fixes; no grammar breakage, no new facts | y - user: "Warn in editor (Recommended)" |
| When checks run (Q2) | Live on each editor render, as a pure function of the stored Resume Document and the current Career Library | No migration; warnings disappear as the Owner edits | y - user: "Live on each render (Recommended)" |
| What counts as a verb upgrade (Q3) | Ladder per item, as defined in STY-09 | Fewer false alarms than "any new ownership verb" | y - user: "Ladder, per item (Recommended)" |
| Non-English resumes (Q4) | English lists, every check runs on every resume | English lists do not match other languages; em-dash limit still works | y - user: "English lists, run always (Recommended)" |
| Text the Owner wrote in the Career Library that contains a banned word | Flagged like model text | The printed resume is what recruiters read, whoever wrote it; a warning costs nothing | n |
| Context-dependent words ("landscape", "journey", "novel", "innovative") | Not in the word list; "novel approach" stays a banned phrase | Literal uses ("threat landscape") would raise false alarms that code cannot tell apart | n |
| Fields checked by STY-03 to STY-06 | Headline, summary, and each item's text and bullets; never titles, organisations, dates or skills | Code copies those fields from the library; the model writes only the checked ones | n |
| Fields checked for triplet lists (STY-07) | Summary and item text only, not bullets | Bullets often list a tech stack ("Go, Kafka and Postgres"), which is not a style fault | n |
| Panel when there are no hits | Shows "No style issues" | Same pattern as the other three panels | n |
| Panel when the resume has never been generated | Runs anyway on the stored document | Checks need no Assessment; a hand-built resume can be checked too | n |
| Item without a source (`sourceId` null) or whose source was deleted from the library | Skipped by the verb check; style checks still run | No source text to compare against | n |
| Order of hits | Document order: headline, summary, then items as printed, bullets in order | Owner scans top to bottom | n |

**Open questions:** none - Q1 to Q4 answered; the rows marked `n` are defaults for the Owner to correct.

---

## User Stories

### P1: Style checks on a tailored resume ⭐ MVP

**User Story**: As the Owner, I want the editor to list wording that reads as machine-written, so that I fix it before I send the resume.

**Why P1**: The resume is sent to people who reject machine-sounding text on sight.

**Acceptance Criteria**:

1. STY-01: The word lists, the phrase list, the verb ladder and their suggested replacements SHALL be exported constants of `src/services/tailor/style.ts`, and `checkStyle(doc, library)` SHALL be a pure function there that returns the list of Style Check hits.
2. STY-02: Each hit SHALL carry its location label, its rule, the exact matched text, and a suggestion when the rule has one.
3. STY-03: WHEN a checked field contains a word of `BANNED_WORDS` as a whole word in any listed form, ignoring case, THEN `checkStyle` SHALL return one "Banned word" hit per occurrence whose suggestion is that word's listed replacement (for example "leveraged" suggests "used, applied").
4. STY-04: WHEN a checked field contains a phrase of `BANNED_PHRASES`, ignoring case, THEN `checkStyle` SHALL return one "Banned phrase" hit per occurrence.
5. STY-05: WHEN the last clause of a bullet (the text after its last comma) starts with a word ending in "ing" and contains no digit THEN `checkStyle` SHALL return one "Vague -ing ending" hit whose matched text is that clause.
6. STY-06: WHEN the checked fields of a document contain more than 2 em-dashes in total (U+2014 or `--`) THEN `checkStyle` SHALL return one "Too many em-dashes" hit whose matched text states the count, for example "5 em-dashes (limit 2)".
7. STY-07: WHEN the summary and item texts of a document contain more than 2 lists of the form "X, Y and Z" or "X, Y, and Z" in total THEN `checkStyle` SHALL return one "Too many three-item lists" hit whose matched text states the count.
8. STY-08: IF a bullet ends with a clause that starts with an "-ing" word and contains a digit (", cutting p95 latency 40%") THEN `checkStyle` SHALL return no "Vague -ing ending" hit for it.

**Independent Test**: pure unit tests on `checkStyle` with a hand-built Resume Document.

---

### P1: Verb discipline ⭐ MVP

**User Story**: As the Owner, I want a warning when a bullet claims more ownership than my Career Library states, so that no resume says I led what I only contributed to.

**Why P1**: An inflated verb is a false claim that a reference check or an interview exposes.

**Acceptance Criteria**:

1. STY-09: WHEN a bullet's leading verb (its first word, without markdown emphasis or punctuation, ignoring case) is in `OWNERSHIP_VERBS`, AND no bullet of its source Career Item starts with a verb in `OWNERSHIP_VERBS`, AND no form of that verb appears as a whole word in the source item's text or bullets, THEN `checkStyle` SHALL return one "Verb upgrade" hit whose matched text is the bullet's leading verb and whose suggestion names the source item's leading verbs (for example "source says: Contributed, Supported").
2. STY-10: IF the source Career Item has a bullet that starts with any verb in `OWNERSHIP_VERBS` THEN `checkStyle` SHALL return no "Verb upgrade" hit for bullets of that item.
3. STY-11: IF a resume item's `sourceId` is null or names no item of the current Career Library THEN `checkStyle` SHALL return no "Verb upgrade" hit for it.
4. STY-12: WHEN a bullet starts with an ownership verb that its source item uses in any listed form ("Built" in the resume, "building" in the source) THEN `checkStyle` SHALL return no "Verb upgrade" hit for it.

**Independent Test**: unit tests on `checkStyle` with a library item "Contributed to the billing migration" and a resume bullet "Led the billing migration" (hit), and the same bullet against a source "Led the billing migration" (no hit).

---

### P1: Style checks panel in the editor ⭐ MVP

**User Story**: As the Owner, I want the hits next to the other assessment panels, so that I see them where I review the resume.

**Why P1**: A check nobody sees fixes nothing.

**Acceptance Criteria**:

1. STY-13: WHEN the resume editor renders THEN it SHALL show a panel titled "Style checks" listing every hit of `checkStyle` for the stored document and the current Career Library, in document order (headline, summary, then items as printed, bullets in order).
2. STY-14: Each listed hit SHALL show its location label (for example "Senior Engineer at Acme, bullet 3", "Summary", "Headline"), its rule, the matched text, and the suggestion when there is one.
3. STY-15: WHEN `checkStyle` returns no hits THEN the panel SHALL show "No style issues".
4. STY-16: WHEN the Owner saves an edit that removes a hit's text THEN the next editor render SHALL no longer list that hit.
5. STY-17: The Style Check hits SHALL never be stored, printed, downloaded, sent to an LLM or given to a Recruiter Chat.

**Independent Test**: route test on the editor HTML for a resume with hits and one without; a second render after an item edit.

---

### P1: The model receives the rules ⭐ MVP

**User Story**: As the tailor, I want the same rules the code checks, so that fewer hits reach the Owner.

**Why P1**: Prevention is cheaper than a warning.

**Acceptance Criteria**:

1. STY-18: The tailor system prompt SHALL end with a code-owned `TAILOR_STYLE_RULES` section, appended after `SHORT_JD_RULES` like `TAILOR_ASSESSMENT_RULES`, and therefore not removable by a Settings Override of the tailor prompt.
2. STY-19: `TAILOR_STYLE_RULES` SHALL be built from `BANNED_WORDS`, `BANNED_PHRASES` and `OWNERSHIP_VERBS`, and SHALL state the -ing ending rule, the limit of 2 em-dashes and the limit of 2 three-item lists, and that a bullet keeps the source item's level of ownership.

**Independent Test**: unit test on the system string the mock model records: it ends with `TAILOR_STYLE_RULES`, and that text contains every banned word.

---

## Edge Cases

- WHEN the document has an empty headline, an empty summary or no items THEN `checkStyle` SHALL return no hits for the empty fields and no error (STY-01).
- WHEN a banned word is part of a longer word ("leverageable" is not listed, "foster" inside "Fosterville") THEN `checkStyle` SHALL return no hit for it (STY-03).
- WHEN a bullet starts with markdown emphasis ("**Led** the migration") THEN the leading verb SHALL be "led" (STY-09).
- WHEN a bullet has no comma THEN `checkStyle` SHALL return no "Vague -ing ending" hit for it (STY-05).
- WHEN exactly 2 em-dashes or exactly 2 three-item lists are present THEN `checkStyle` SHALL return no count hit (STY-06, STY-07).

## Implicit-requirement sweep

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | Inputs are stored documents already validated by `ResumeDocumentSchema`; empty fields in edge cases |
| Failure / partial-failure states | N/A because `checkStyle` is pure and has no I/O; it cannot fail a render |
| Idempotency / retry | N/A because nothing is stored; the same inputs give the same hits |
| Auth boundaries & rate limits | N/A because the panel sits on the existing admin editor behind admin auth |
| Concurrency / ordering | Hit order fixed by STY-13 |
| Data lifecycle / expiry | Nothing stored (STY-17) |
| Observability | N/A because hits are shown to the Owner, not logged |
| External-dependency failure | N/A because no external call |
| State-transition integrity | N/A because no states |

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| STY-01 | P1: Style checks | - | Pending |
| STY-02 | P1: Style checks | - | Pending |
| STY-03 | P1: Style checks | - | Pending |
| STY-04 | P1: Style checks | - | Pending |
| STY-05 | P1: Style checks | - | Pending |
| STY-06 | P1: Style checks | - | Pending |
| STY-07 | P1: Style checks | - | Pending |
| STY-08 | P1: Style checks | - | Pending |
| STY-09 | P1: Verb discipline | - | Pending |
| STY-10 | P1: Verb discipline | - | Pending |
| STY-11 | P1: Verb discipline | - | Pending |
| STY-12 | P1: Verb discipline | - | Pending |
| STY-13 | P1: Style checks panel | - | Pending |
| STY-14 | P1: Style checks panel | - | Pending |
| STY-15 | P1: Style checks panel | - | Pending |
| STY-16 | P1: Style checks panel | - | Pending |
| STY-17 | P1: Style checks panel | - | Pending |
| STY-18 | P1: Model receives the rules | - | Pending |
| STY-19 | P1: Model receives the rules | - | Pending |

**Coverage:** 19 total, 0 mapped to tasks.

## Word lists (initial values of the constants)

- `BANNED_WORDS` (word → suggestion; each listed with its inflected forms): delve, tapestry, multifaceted, pivotal → key, realm, synergy, paradigm, holistic, nuanced, foster → support, build, embark, leverage → use, apply, utilize → use, harness → use, apply, spearhead → lead, start, cornerstone, cutting-edge, groundbreaking, robust → strong, reliable, comprehensive → thorough, broad, meticulous → careful, precise, facilitate → run, coordinate, showcase → show, underscore → show, bolster → strengthen, meticulously, notably, subsequently → then, later, remarkably, seamlessly, thereby.
- `BANNED_PHRASES`: "proven track record", "passionate about", "demonstrated ability to", "strong foundation in", "well-versed in", "adept at", "at the forefront of", "in today's", "novel approach", "significant contributions to".
- `HEDGED_VERBS` (shown in suggestions): contributed, supported, assisted, helped, participated, collaborated.
- `OWNERSHIP_VERBS` (each with its forms): led, built, designed, developed, architected, created, owned, founded, launched, drove, engineered, established, headed, directed, spearheaded, pioneered, invented.

## Sources

- https://github.com/ARPeeketi/claude-resume-kit - `resume_builder/support/ai_fingerprint_rules.md` (word lists, -ing rule, em-dash and triplet limits) and `CLAUDE.md` "Verb Discipline"; read 2026-11-28.
- Product decisions Q1 to Q4, this session, 2026-11-28: all four recommended options chosen.

## Success Criteria

- Regenerating the Owner's current resume lists every banned word, vague -ing ending and verb upgrade it holds, and none on a hand-cleaned copy.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass.
