# early-career proofs

**HEAD**: faae3ce
**Tree**: clean
**Shell**: /bin/sh
**Result**: 56 pass, 4 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run unit / ✓ SettingsService > early career year defaults to 2007` | pass |
| C2 | `run unit / ✓ SettingsService > stores an early career year from 1950 to 2100` | pass |
| C3 | `run unit / ✓ SettingsService > rejects an early career year outside 1950 to 2100` | pass |
| C4 | `run unit / ✓ admin settings > shows the early career year as off` | pass |
| C4 | `run unit / ✓ SettingsService > early career year off returns null` | pass |
| C5 | `run unit / ✓ SettingsService > clearing the early career year restores 2007` | pass |
| C6 | `run unit / ✓ early career layout > picks ended roles whose end year is at or before the setting` | pass |
| C7 | `run unit / ✓ early career layout > never picks a current role or one without an end year` | pass |
| C8 | `run unit / ✓ early career layout > picks nothing while the setting is off` | pass |
| C9 | `run unit / ✓ finish > keeps early career roles with the library title, organisation, location and dates` | pass |
| C10 | `run unit / ✓ early career layout > lists the early career tags and asks one highlight bullet each` | pass |
| C10 | `run unit / ✓ resume service > sends the early career tags in the tailor system prompt` | pass |
| C11 | `run int / ✓ resumes with database > keeps early career marks after the year setting changes` | pass |
| C12 | `run unit / ✓ admin resumes > offers an Early Career checkbox on a resume experience item` | pass |
| C13 | `run unit / ✓ resume service > stores the early career mark from the item form` | pass |
| C13 | `run unit / ✓ resume service > keeps the early career mark when a marked item is edited` | pass |
| C13 | `run unit / ✓ admin resumes > shows Early Career on a marked row` | pass |
| C14 | `browser captures/resume-p2.running.png` | **diverges** (screens.md) |
| C14 | `run unit / ✓ resume print sections > writes an early career line with the first bullet` | pass |
| C15 | `run unit / ✓ default print template > leaves early career roles out of Experience on a resume` | pass |
| C16 | `run unit / ✓ default print template > prints no Early Career heading without early career items` | pass |
| C17 | `run unit / ✓ library markdown > writes an Early Career section after Experience for marked items` | pass |
| C18 | `run unit / ✓ recruiter chat service resume context > sends an Early Career section after Experience` | pass |
| C19 | `run unit / ✓ resume service pii > keeps personal info out of a request with early career roles` | pass |
| C20 | `run unit / ✓ resume print data > tells a resume from the profile and marks early career items` | pass |
| C21 | `browser captures/resume-p2.running.png` | **diverges** (screens.md) |
| C21 | `run unit / ✓ resume print sections > writes education and certification lines` | pass |
| C22 | `browser captures/resume-p2.running.png` | **diverges** (screens.md) |
| C22 | `run unit / ✓ resume print sections > joins languages on one line` | pass |
| C23 | `run unit / ✓ default print template > prints the profile sections as before` | pass |
| C24 | `run unit / ✓ default print template > prints Stack lines on a resume` | pass |
| C25 | `run unit / ✓ resume skill groups > keeps the model's group titles and order` | pass |
| C26 | `run unit / ✓ resume skill groups > drops an entry the library does not hold` | pass |
| C27 | `run unit / ✓ resume skill groups > writes the library spelling` | pass |
| C28 | `run unit / ✓ resume skill groups > drops a group left empty` | pass |
| C29 | `run unit / ✓ resume skill groups > falls back to the library groups when none survive` | pass |
| C30 | `run unit / ✓ assemble v2 > does not restore a course the model left out` | pass |
| C31 | `run unit / ✓ finish > lists each left-out course as an omission by title and organisation` | pass |
| C32 | `run unit / ✓ assemble v2 > restores experience, education, certification and language items` | pass |
| C33 | `run unit / ✓ SettingsService > older role bullets is empty by default` | pass |
| C33 | `run unit / ✓ admin settings > shows older role bullets as no limit` | pass |
| C34 | `run unit / ✓ SettingsService > rejects older role bullets outside 1 to 10` | pass |
| C35 | `run unit / ✓ early career layout > asks for 1 to N bullets on older roles when set` | pass |
| C35 | `run unit / ✓ resume service > sends the older role bullet rule when set` | pass |
| C36 | `run unit / ✓ early career layout > adds no older role bullet rule when unset` | pass |
| C37 | `run unit / ✓ assemble v2 > keeps every returned bullet up to the library count` | pass |
| C38 | `run unit / ✓ finish > never shortens a role because of its age` | pass |
| C39 | `browser captures/resume-p1.running.png` | **diverges** (screens.md) |
| C40 | `run unit / ✓ default print template > prints courses in their own Courses section on a resume` | pass |
| C41 | `run unit / ✓ resume print data > keeps courses as kind course` | pass |
| C42 | `run unit / ✓ resume document v2 > parses items without an early career mark` | pass |
| C43 | `run unit / ✓ early career layout > picks a role ending in the setting year` | pass |
| C44 | `run unit / ✓ verify tailor > checks the old role is marked early career` | pass |
| C45 | `run unit / ✓ resume print sections > writes an early career line without a colon when it has no bullet` | pass |
| C46 | `run unit / ✓ resume print sections > leaves the city out of an early career line without location` | pass |
| C47 | `run unit / ✓ default print template > prints no Education & Certification heading without those items` | pass |
| C48 | `run unit / ✓ resume service > stores the early career mark on a current role` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm lint` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| test/unit/services/tailor/skills.test.ts > resume skill groups > drops a group left empty 0ms
 ✓ |unit| test/unit/services/tailor/skills.test.ts > resume skill groups > falls back to the library groups when none survive 0ms
 ✓ |unit| test/unit/print/fonts.test.ts > print fonts > vendors Carlito latin and latin-ext at 400 and 700, normal and italic 2ms
 ✓ |unit| test/unit/services/errors.test.ts > domain errors > each class carries its code and status 2ms
 ✓ |unit| test/unit/services/errors.test.ts > domain errors > PiiLeakError names the field key and ConfigError lists every field 0ms
 ✓ |unit| test/unit/print/package.test.ts > print package > exports the print api without importing admin 3ms
 ✓ |unit| test/unit/print/package.test.ts > print package > lists hono as a peer and dev dependency only 0ms
 ✓ |unit| test/unit/print/package.test.ts > print package > documents the print template api in the readme 1ms
 ✓ |unit| test/unit/print/package.test.ts > print package > shows the jsx pragma for react apps in the readme 0ms
 ✓ |unit| test/unit/print/package.test.ts > print package > defines Print Template and Print Chrome in the glossary 1ms

 Test Files  68 passed (68)
      Tests  771 passed (771)
   Start at  17:51:45
   Duration  5.92s (import 67%, tests 28%, transform 4%, worker 1%)
```

`Run int` - exit 0

```
 ✓ |integration| test/integration/routes/resumes.test.ts > resumes with database > deletes a resume linked to a recruiter chat 53ms
 ✓ |integration| test/integration/routes/resumes.test.ts > admin resumes career routes > edits the resume copy and leaves the library unchanged 97ms
 ✓ |integration| test/integration/routes/resumes.test.ts > admin resumes career routes > saves the header on the resume only 143ms
 ✓ |integration| test/integration/routes/resumes.test.ts > admin resumes left out routes > lists a deleted item under left out 86ms
 ✓ |integration| test/integration/routes/resumes.test.ts > admin resumes left out routes > lists each left out item on its own kind's card 99ms
 ✓ |integration| test/integration/routes/resumes.test.ts > admin resumes left out routes > adds back a left out item and leaves the library unchanged 122ms
 ✓ |integration| test/integration/routes/resumes.test.ts > admin resumes left out routes > keeps every item when several different items are added back at the same time 109ms
 ✓ |integration| test/integration/routes/resumes.test.ts > admin resumes left out routes > keeps both items when two different items are added back at the same time 85ms
 ✓ |integration| test/integration/routes/resumes.test.ts > admin resumes left out routes > answers every one of more simultaneous changes than the pool holds without a pool timeout 75ms
 ✓ |integration| test/integration/routes/resumes.test.ts > admin resumes left out routes > stores one copy and answers 400 to the second of two simultaneous add backs of one item 83ms

 Test Files  1 passed (1)
      Tests  13 passed (13)
   Start at  17:51:51
   Duration  4.00s (tests 78%, import 19%, transform 3%)
```
