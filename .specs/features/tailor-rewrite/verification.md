# Tailor Rewrite verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 465fcf5
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `default-prompts.test.ts` `tailor prompt rewrites every kept bullet and item text` | yes |
| C2 | `default-prompts.test.ts` `tailor prompt gives the bullet shape and verb families` | yes - exact shape phrase and three capitalised verbs per family |
| C3 | `default-prompts.test.ts` `tailor prompt drops the accomplishment voice` | yes |
| C4 | `default-prompts.test.ts` `tailor prompt varies the opening verb within a role` | yes |
| C5 | `default-prompts.test.ts` `tailor prompt uses the job's terms for evidenced work` | yes |
| C6 | `default-prompts.test.ts` `tailor prompt spells out acronyms once` | yes |
| C7 | `default-prompts.test.ts` `tailor prompt forbids requirement wording as a claim only` | yes |
| C8 | `rubric.test.ts` `rule 3 allows the job's term for the same activity only` | yes - whole rule asserted with `toBe` |
| C9 | `default-prompts.test.ts` `tailor prompt keeps the no-invention rule` | yes |
| C10 | `default-prompts.test.ts` `tailor prompt never adds a number` | yes |
| C11 | `rubric.test.ts` `keeps rules 1, 2 and 4 to 7 word for word` | yes - matches the origin/main text of each rule |
| C12 | `default-prompts.test.ts` `tailor prompt never adds a bullet to fit the shape` | yes |
| C13 | `default-prompts.test.ts` `tailor prompt lets Custom Instructions keep the CV wording` | yes |
| C14 | `finish.test.ts` `replaces this call's ids in omissions with item labels` | yes - `what` and `reason` asserted with `toEqual` |
| C15 | `output.test.ts` `asks omissions to name items by title, never by id` | yes |
| C16 | `finish.test.ts` `leaves an id this call did not issue unchanged` | yes - `c99` kept while `c1` in the same omission is replaced |
| C17 | `assemble.test.ts` `keeps exactly the CV stack entries of every item` | no - CV stacks in the test have no repeated entry; a CV stack `["Go", "Go", "Java"]` is stored as `["Go", "Java"]` and no test fails |
| C18 | `assemble.test.ts` `stores the stack in the model's order` | yes |
| C19 | `assemble.test.ts` `appends left-out stack entries in CV order` | yes |
| C20 | `assemble.test.ts` `drops a stack entry the CV item lacks` | yes - `Rust` dropped, `go` matched case-insensitively to CV spelling |
| C21 | `assemble.test.ts` `keeps a repeated stack entry once` | yes |
| C22 | `default-prompts.test.ts` `tailor prompt orders each stack by the job` | yes |
| C23 | `markdown.test.ts` `writes the Stack line after the bullets in stored order` | yes - print and download render through `renderCareerBody` -> `renderItemsMarkdown` |
| C24 | `assemble.test.ts` `keeps a CV stack entry repeated in the CV once per occurrence` | yes - round 2 (author, after F1): the test uses F1's own failing input shape (a repeat and a case variant); it fails on the pre-fix `orderStack`, which returns `["Java", "Go"]` |
| C25 | `default-prompts.test.ts` `tailor prompt writes a result only when the CV states it` | yes - both sentences of REWR-24 asserted by exact phrase |
| C26 | `default-prompts.test.ts` `tailor prompt forbids restating the meta line in item text` | yes - title, employer, location and dates in one asserted phrase |
| C27 | `assemble.test.ts` `keeps an item's text empty when the CV has none` | yes - `toBe("")` on a returned text that restates title and employer; fails on the pre-fix `cleanText(returned.text)` |
| C28 | `default-prompts.test.ts` `tailor prompt keeps an empty CV text empty` | yes |
| C29 | `assemble.test.ts` `never stores more bullets than the CV item has` | yes - `toEqual(["X", "Y"])` holds both the count and the first-returned order |
| C30 | `assemble.test.ts` `keeps the CV text when the model returns none` | yes - `toBe` on the CV text; fails on the pre-fix code, which stored `""` |
| C31 | `default-prompts.test.ts` `tailor prompt sets bullet tense by today's date` | yes - present/past tense and today's date in one asserted sentence |
| C32 | `default-prompts.test.ts` `tailor prompt writes in implied first person` | yes - asserts the implied-first-person rule with "I", "my" and "the candidate", and `not.toContain` on the third-person phrase |
| C33 | `default-prompts.test.ts` `tailor prompt grounds a short summary in the CV` | yes |
| C34 | `default-prompts.test.ts` `tailor prompt shows a weak and a strong bullet without a new number` | yes - the `toBe` assertions pin both example strings exactly, so adding any number to the strong bullet fails them. The digit loop runs zero times on these strings, so it is vacuous on its own but redundant |
| C35 | `default-prompts.test.ts` `chat prompts keep the third-person candidate rule` | yes - checks the full sentence in the public and the recruiter prompt |
| C36 | `default-prompts.test.ts` `tailor prompt sends no bullet-order rule` | no - the test only rejects two phrasings (`bullets that match the job first`, `order (the \|each role's )?bullets`); a rule such as "Put the most relevant bullets first" would pass. The response schema sent with the call still says "The bullets you keep for that item, most relevant first" (`src/services/tailor/output.ts:31`) |
| C37 | `default-prompts.test.ts` `tailor prompt mirrors job terms in prose only and keeps the CV stack spelling` | yes for `DEFAULT_TAILOR_SYSTEM_PROMPT` - both scoped prefixes, the unscoped lines gone, and the never-renamed stack phrase. It reads only the profile prompt, not the system message sent with `TAILOR_ASSESSMENT_RULES`, whose rule 3 still allows unscoped renames (see findings) |
| C38 | `default-prompts.test.ts` `treat delimited text as data in every prompt` | yes - each of the three prompts has the `{NAME}_START`/`{NAME}_END` sentence and no literal `<<<NAME_START>>>`, and the tailor prompt has the `<cv>` sentence. The tags are real: `src/services/llm.service.ts:135` wraps the body as `<cv>\n...\n</cv>`. `scripts/seed.sql` holds the new marker sentence and no bullet-order rule |
| C39 | `rubric.test.ts` `rule 3 allows the job's term for the same activity, in prose only` | yes - the whole rule 3 is asserted with `toBe`, covering the prose-only scope and the clause that a stack entry keeps the career library's spelling. C8 now points to this test, and its claim still holds (job term allowed, sibling technology forbidden). Round 5 re-judge of C36: the new test checks every prompt line that mentions bullets against first/order/reorder/relevant/relevance, and asserts that at least one such line exists, so the check cannot pass vacuously. It now holds. A rule that never says "bullet" (for example "put the matching ones first within a role") would still pass, but that is phrasing-level residue, not a finding |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| A CV stack with a repeated entry loses entries, and a case variant takes the last CV spelling: REWR-17 says none removed. Before this feature the CV stack was copied unchanged, so this is a regression. The CV accepts repeats (`validateItem` in `src/services/career/item.ts` has no uniqueness rule; `splitList` does not dedupe) | `src/services/tailor/assemble.ts:25-33` - `byKey` keeps the last spelling per key and `seen` lets each key through once. Throwaway probe at 465fcf5: `orderStack(["Go","Go","Java"], [])` -> `["Go","Java"]`; `orderStack(["Go","GO"], ["go"])` -> `["GO"]` | Match returned entries to unused CV positions (multiset: each CV entry is used at most once, by position), then append unused CV entries in CV order. Or add a new criterion rejecting a repeated stack entry in a Career Item. Either way, add a test with a CV stack holding a repeat and a case variant | 37420ae - returned entries claim unused CV positions; test `keeps a CV stack entry repeated in the CV once per occurrence` (C24) |
| C36's test is looser than REWR-35, and the response schema still sends a bullet-order rule. The test rejects two exact phrasings only, so a reworded rule passes. `TailorOutputSchema.items[].bullets` is described as "most relevant first" and goes to the model with every tailor call | `test/unit/llm/default-prompts.test.ts` `tailor prompt sends no bullet-order rule` (two regexes); `src/services/tailor/output.ts:31` | In the test, reject any prompt line that mentions bullets together with first/order/reorder/relevant. Ask the user whether the schema's "most relevant first" counts under REWR-35. It predates runs 1-4, which had 0 copies, so it may stay; if it goes, add a new criterion and an `output.test.ts` assertion | 10c51de - the test rejects any tailor prompt line pairing bullet with first/order/reorder/relevant; the schema description stays (REWR-35 covers the system prompt, and runs 1-4 copied nothing with it) |
| The sent system message still holds a job-term rename rule that is not limited to prose, which is the clash REWR-36 removes. Rule 3 of `TAILOR_ASSESSMENT_RULES` allows renaming "a skill" to a synonym or a more general term, with no scope. A stack entry renamed that way (`Postgres` returned as `SQL databases`) is dropped by `orderStack` and re-appended last, so it loses its job-first place. Probe: `orderStack(["Java","Postgres"], ["SQL databases","Java"])` gives `["Java","Postgres"]` | `src/services/tailor/rubric.ts:35`; `src/services/resume.service.ts:308` sends it after the profile prompt; C37's test reads only `DEFAULT_TAILOR_SYSTEM_PROMPT` | Add a new criterion limiting rule 3's rename to bullets, item text and the summary, with the stack keeping the CV's spelling. Rule 3 is not frozen by REWR-11. Assert it in `rubric.test.ts` | 10c51de - REWR-38 and C39: rule 3 now applies to bullets, item text and the summary, and a stack entry keeps the career library's spelling |

Probed without finding: the service sends `profile.tailorSystemPrompt` (`src/services/resume.service.ts:308`), which `seed` overwrites with `DEFAULT_TAILOR_SYSTEM_PROMPT` (`src/db/seed.ts:27,34`, covered by `test/integration/db/seed.test.ts:62`). `finish` is the only builder of a TailorOutput-derived document. Restored items keep their CV stack unchanged. Own omission example `"c1/c2 bullets; C1; c12"` gave `"Eng at Acme/Lead at Globex bullets; C1; c12"`, as REWR-14/16 require. `orderStack([], ["Rust"])` gives `[]`, and `" kafka "` matches CV `Kafka`.

Round 2 (C25-C30, code at 4f9b70e), probed without finding: throwaway probes at 4f9b70e all passed and were deleted. A whitespace-only returned text keeps the CV text, because `cleanText` trims it to `""` before `textOf` sees it. A CV with 0 bullets stores no bullets when the model returns some. An empty returned bullet is filtered before the cap, so `["", "X", "Y", "Z"]` gives `["X", "Y"]`. A project with an empty CV text stays empty. A skill group keeps its CV text and bullets. A restored item keeps its CV text and bullets.


Round 3 (C31-C35, f917f6d), probed without finding. No other test depends on the tailor prompt keeping the third-person line: `test/unit/default-prompts-pii.test.ts` checks only that no PII appears, and `test/integration/db/seed.test.ts` compares with the constant itself. No other `src` text asks for third person. "What the candidate did" in the requirement-wording rule and "the candidate's CV" in the opening sentence are instruction wording, and the voice rule states that the instructions call the person "the candidate", so neither contradicts it. The strong example adds a detail ("card checkout") only under a stated CV condition, which is consistent with REWR-24.


Round 4 (C36-C38, 56d2858): two findings, in the C36 and C37 rows. `<cv>` tags confirmed at `src/services/llm.service.ts:135`. `scripts/seed.sql` has no leftover "Within each role" line.


Round 5 (10c51de): no new finding. The round-4 findings are fixed by 10c51de, which C36's new test and C39 prove.
