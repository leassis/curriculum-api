# tailor-rewrite proofs

**HEAD**: 9e95d77
**Tree**: clean
**Shell**: /bin/sh
**Result**: 42 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt rewrites ever` | pass |
| C2 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt gives the bul` | pass |
| C3 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt drops the acc` | pass |
| C4 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt varies the op` | pass |
| C5 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt uses the job'` | pass |
| C6 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt spells out ac` | pass |
| C7 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt forbids requi` | pass |
| C8 | `run unit / ✓ /unit/ test/unit/services/tailor/rubric.test.ts > score rubric > rule 3 allows the job's term for` | pass |
| C9 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt keeps the no-` | pass |
| C10 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt never adds a ` | pass |
| C11 | `run unit / ✓ /unit/ test/unit/services/tailor/rubric.test.ts > score rubric > keeps rules 1, 2 and 4 to 7 word` | pass |
| C12 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt never adds a ` | pass |
| C13 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt lets Custom I` | pass |
| C14 | `run unit / ✓ /unit/ test/unit/services/tailor/finish.test.ts > finish > replaces this call's ids in omissions ` | pass |
| C15 | `run unit / ✓ /unit/ test/unit/services/tailor/output.test.ts > tailor assessment schema > asks omissions to na` | pass |
| C16 | `run unit / ✓ /unit/ test/unit/services/tailor/finish.test.ts > finish > leaves an id this call did not issue u` | pass |
| C17 | `run unit / ✓ /unit/ test/unit/services/tailor/assemble.test.ts > assemble v2 > keeps exactly the CV stack entr` | pass |
| C24 | `run unit / ✓ /unit/ test/unit/services/tailor/assemble.test.ts > assemble v2 > keeps a CV stack entry repeated` | pass |
| C18 | `run unit / ✓ /unit/ test/unit/services/tailor/assemble.test.ts > assemble v2 > stores the stack in the model's` | pass |
| C19 | `run unit / ✓ /unit/ test/unit/services/tailor/assemble.test.ts > assemble v2 > appends left-out stack entries ` | pass |
| C20 | `run unit / ✓ /unit/ test/unit/services/tailor/assemble.test.ts > assemble v2 > drops a stack entry the CV item` | pass |
| C21 | `run unit / ✓ /unit/ test/unit/services/tailor/assemble.test.ts > assemble v2 > keeps a repeated stack entry on` | pass |
| C22 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt orders each s` | pass |
| C23 | `run unit / ✓ /unit/ test/unit/services/career/markdown.test.ts > library markdown > writes the Stack line afte` | pass |
| C25 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt writes a resu` | pass |
| C26 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt forbids resta` | pass |
| C27 | `run unit / ✓ /unit/ test/unit/services/tailor/assemble.test.ts > assemble v2 > keeps an item's text empty when` | pass |
| C28 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt keeps an empt` | pass |
| C29 | `run unit / ✓ /unit/ test/unit/services/tailor/assemble.test.ts > assemble v2 > never stores more bullets than ` | pass |
| C30 | `run unit / ✓ /unit/ test/unit/services/tailor/assemble.test.ts > assemble v2 > keeps the CV text when the mode` | pass |
| C31 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt sets bullet t` | pass |
| C32 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt writes in imp` | pass |
| C33 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt grounds a sho` | pass |
| C34 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt shows a weak ` | pass |
| C35 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > chat prompts keep the third` | pass |
| C36 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt sends no bull` | pass |
| C37 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > tailor prompt mirrors job t` | pass |
| C38 | `run unit / ✓ /unit/ test/unit/llm/default-prompts.test.ts > default prompt rules > treat delimited text as dat` | pass |
| C39 | `run unit / ✓ /unit/ test/unit/services/tailor/rubric.test.ts > score rubric > rule 3 allows the job's term for` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm lint` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > parses the sample markdown back into the sample library 7ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > keeps the order of the markdown 0ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > reads dates, months and the ongoing end per kind 1ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > reuses ids by kind title and organisation 0ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > gives two parsed items with one key two different existing ids 0ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > reports the line of a convention error 0ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > reports a field rule at the item line 1ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > accepts an empty markdown as an empty library 0ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > round trips generated libraries 106ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > round trips an interleaved library with each kind in its order 0ms

 Test Files  9 passed (9)
      Tests  122 passed (122)
   Start at  00:13:03
   Duration  427ms (import 54%, tests 27%, transform 15%, worker 4%)
```
