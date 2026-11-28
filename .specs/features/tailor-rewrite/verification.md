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

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| A CV stack with a repeated entry loses entries, and a case variant takes the last CV spelling: REWR-17 says none removed. Before this feature the CV stack was copied unchanged, so this is a regression. The CV accepts repeats (`validateItem` in `src/services/career/item.ts` has no uniqueness rule; `splitList` does not dedupe) | `src/services/tailor/assemble.ts:25-33` - `byKey` keeps the last spelling per key and `seen` lets each key through once. Throwaway probe at 465fcf5: `orderStack(["Go","Go","Java"], [])` -> `["Go","Java"]`; `orderStack(["Go","GO"], ["go"])` -> `["GO"]` | Match returned entries to unused CV positions (multiset: each CV entry is used at most once, by position), then append unused CV entries in CV order. Or add a new criterion rejecting a repeated stack entry in a Career Item. Either way, add a test with a CV stack holding a repeat and a case variant | 37420ae - returned entries claim unused CV positions; test `keeps a CV stack entry repeated in the CV once per occurrence` (C24) |

Probed without finding: the service sends `profile.tailorSystemPrompt` (`src/services/resume.service.ts:308`), which `seed` overwrites with `DEFAULT_TAILOR_SYSTEM_PROMPT` (`src/db/seed.ts:27,34`, covered by `test/integration/db/seed.test.ts:62`). `finish` is the only builder of a TailorOutput-derived document. Restored items keep their CV stack unchanged. Own omission example `"c1/c2 bullets; C1; c12"` gave `"Eng at Acme/Lead at Globex bullets; C1; c12"`, as REWR-14/16 require. `orderStack([], ["Rust"])` gives `[]`, and `" kafka "` matches CV `Kafka`.

Round 2 (C25-C30, code at 4f9b70e), probed without finding: throwaway probes at 4f9b70e all passed and were deleted. A whitespace-only returned text keeps the CV text, because `cleanText` trims it to `""` before `textOf` sees it. A CV with 0 bullets stores no bullets when the model returns some. An empty returned bullet is filtered before the cap, so `["", "X", "Y", "Z"]` gives `["X", "Y"]`. A project with an empty CV text stays empty. A skill group keeps its CV text and bullets. A restored item keeps its CV text and bullets.


Round 3 (C31-C35, f917f6d), probed without finding. No other test depends on the tailor prompt keeping the third-person line: `test/unit/default-prompts-pii.test.ts` checks only that no PII appears, and `test/integration/db/seed.test.ts` compares with the constant itself. No other `src` text asks for third person. "What the candidate did" in the requirement-wording rule and "the candidate's CV" in the opening sentence are instruction wording, and the voice rule states that the instructions call the person "the candidate", so neither contradicts it. The strong example adds a detail ("card checkout") only under a stated CV condition, which is consistent with REWR-24.
