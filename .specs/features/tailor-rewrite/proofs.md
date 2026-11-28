# tailor-rewrite proofs

**HEAD**: 054a81d
**Tree**: clean
**Shell**: /bin/sh
**Result**: 27 pass, 0 fail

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
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm lint` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > parses the sample markdown back into the sample library 10ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > keeps the order of the markdown 0ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > reads dates, months and the ongoing end per kind 1ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > reuses ids by kind title and organisation 0ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > gives two parsed items with one key two different existing ids 0ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > reports the line of a convention error 0ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > reports a field rule at the item line 1ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > accepts an empty markdown as an empty library 0ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > round trips generated libraries 103ms
 ✓ |unit| test/unit/services/career/markdown.test.ts > library markdown parsing > round trips an interleaved library with each kind in its order 0ms

 Test Files  9 passed (9)
      Tests  109 passed (109)
   Start at  22:11:03
   Duration  442ms (import 59%, tests 22%, transform 15%, worker 4%)
```
