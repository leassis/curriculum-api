# Early Career verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 1aeb932
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `settings.service.test.ts` `early career year defaults to 2007` | yes |
| C2 | `settings.service.test.ts` `stores an early career year from 1950 to 2100` | yes - both bounds and 2013 |
| C3 | `settings.service.test.ts` `rejects an early career year outside 1950 to 2100` | yes - 1949, 2101, abc, 2007.5, previous value kept |
| C4 | `admin/settings.test.tsx` `shows the early career year as off` | yes |
| C4b | `settings.service.test.ts` `early career year off returns null` | yes |
| C5 | `settings.service.test.ts` `clearing the early career year restores 2007` | yes |
| C6 | `tailor/layout.test.ts` `picks ended roles whose end year is at or before the setting` | yes - 2003, 2007 in, 2013 out |
| C7 | `tailor/layout.test.ts` `never picks a current role or one without an end year` | yes |
| C8 | `tailor/layout.test.ts` `picks nothing while the setting is off` | yes |
| C9 | `tailor/finish.test.ts` `keeps early career roles with the library title, organisation, location and dates` | yes - model-supplied title ignored |
| C10 | `tailor/layout.test.ts` `lists the early career tags and asks one highlight bullet each` | yes |
| C10b | `resume.service.test.ts` `sends the early career tags in the tailor system prompt` | yes |
| C11 | `integration/routes/resumes.test.ts` `keeps early career marks after the year setting changes` | yes - UOL would be marked if recomputed |
| C12 | `admin/resumes.test.tsx` `offers an Early Career checkbox on a resume experience item` | yes |
| C13 | `resume.service.test.ts` `stores the early career mark from the item form` | yes |
| C13b | `resume.service.test.ts` `keeps the early career mark when a marked item is edited` | yes |
| C13c | `admin/resumes.test.tsx` `shows Early Career on a marked row` | yes |
| C14 | `browser captures/resume-p2.running.png` `not judged here (screens agent)` | n/a - not judged |
| C14b | `print/sections.test.ts` `writes an early career line with the first bullet` | no - year-only data; at HEAD a role with months prints `(Feb 2003 - May 2007)`, EC-14 fixes years |
| C15 | `print/default-template.test.tsx` `leaves early career roles out of Experience on a resume` | yes |
| C16 | `print/default-template.test.tsx` `prints no Early Career heading without early career items` | yes |
| C17 | `services/career/markdown.test.ts` `writes an Early Career section after Experience for marked items` | yes |
| C18 | `recruiter-chat.resume-context.test.ts` `sends an Early Career section after Experience` | yes |
| C19 | `resume.service.test.ts` `keeps personal info out of a request with early career roles` | yes |
| C20 | `resume.print-data.test.ts` `tells a resume from the profile and marks early career items` | yes |
| C21 | `browser captures/resume-p2.running.png` `not judged here (screens agent)` | n/a - not judged |
| C21b | `print/sections.test.ts` `writes education and certification lines` | no - year-only data; HEAD prints `(Jun 2021 - No expiry)` for a current certification (print-baseline.txt at HEAD shows it), EC-21 fixes years |
| C22 | `browser captures/resume-p2.running.png` `not judged here (screens agent)` | n/a - not judged |
| C22b | `print/sections.test.ts` `joins languages on one line` | yes |
| C23 | `print/default-template.test.tsx` `prints the profile sections as before` | yes - loose: asserts headings and two fragments, not certification or course markup |
| C24 | `print/default-template.test.tsx` `prints Stack lines on a resume` | yes |
| C25 | `tailor/skills.test.ts` `keeps the model's group titles and order` | yes |
| C26 | `tailor/skills.test.ts` `drops an entry the library does not hold` | yes |
| C27 | `tailor/skills.test.ts` `writes the library spelling` | yes |
| C28 | `tailor/skills.test.ts` `drops a group left empty` | yes |
| C29 | `tailor/skills.test.ts` `falls back to the library groups when none survive` | yes |
| C30 | `tailor/assemble.test.ts` `does not restore a course the model left out` | yes |
| C31 | `tailor/finish.test.ts` `lists each left-out course as an omission by title and organisation` | yes |
| C32 | `tailor/assemble.test.ts` `restores experience, education, certification and language items` | yes |
| C33 | `settings.service.test.ts` `older role bullets is empty by default` | yes |
| C33b | `admin/settings.test.tsx` `shows older role bullets as no limit` | yes |
| C34 | `settings.service.test.ts` `rejects older role bullets outside 1 to 10` | yes |
| C35 | `tailor/layout.test.ts` `asks for 1 to N bullets on older roles when set` | yes |
| C35b | `resume.service.test.ts` `sends the older role bullet rule when set` | yes |
| C36 | `tailor/layout.test.ts` `adds no older role bullet rule when unset` | yes |
| C37 | `tailor/assemble.test.ts` `keeps every returned bullet up to the library count` | yes |
| C38 | `tailor/finish.test.ts` `never shortens a role because of its age` | yes |
| C39 | `browser captures/resume-p1.running.png` `not judged here (screens agent)` | n/a - not judged |
| C40 | `print/default-template.test.tsx` `prints courses in their own Courses section on a resume` | yes |
| C41 | `resume.print-data.test.ts` `keeps courses as kind course` | yes |
| C42 | `tailor/document.test.ts` `parses items without an early career mark` | yes |
| C43 | `tailor/layout.test.ts` `picks a role ending in the setting year` | yes - also 2006 excluded |
| C44 | `scripts/verify-tailor.test.ts` `checks the old role is marked early career` | yes |
| C45 | `print/sections.test.ts` `writes an early career line without a colon when it has no bullet` | yes |
| C46 | `print/sections.test.ts` `leaves the city out of an early career line without location` | yes |
| C47 | `print/default-template.test.tsx` `prints no Education & Certification heading without those items` | yes |
| C48 | `resume.service.test.ts` `stores the early career mark on a current role` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| Early Career and Education & Certification lines print months and "No expiry" at HEAD, and no test fails | EC-14/EC-21 fix `(years)`; `src/print/sections.ts` `years()` calls `dateRange`, so a role with months prints `Feb 2003 - May 2007` and a current certification `(Jun 2021 - No expiry)` (`test/unit/admin/__fixtures__/print-baseline.txt` at HEAD). C14b and C21b only use year-only items. resume-p2.png draws `(2008)` | print years only; assert months, current and same-year cases in C14b/C21b. An uncommitted working-tree edit of `sections.ts`, `sections.test.ts` and `print-baseline.txt` already does this and needs a commit | faae3ce; C14b and C21b now assert months, current and same-year cases (`resume print sections > writes years only, without months or No expiry`) |
| Working tree is not clean | `git status` shows ` M` on `src/print/sections.ts`, `test/unit/print/sections.test.ts`, `test/unit/admin/__fixtures__/print-baseline.txt` (not written by this Verifier); `proofs.md` ran at a clean HEAD without them | commit or discard, then rerun proofs | faae3ce commits them; proofs rerun after the fix |
| C23 asserts less than "same markup as before" | `default-template.test.tsx` "prints the profile sections as before" checks headings, one education fragment and the language line; certification and course markup is not asserted (older profile tests in the file cover it indirectly) | assert the full certification and course fragments | faae3ce; C23 (`default print template > prints the profile sections as before`) asserts them |

Probes at HEAD that held: a title with `( ) [ ] < >`, `&` and `_` prints as written in an Early Career line; an experience-less resume with a language still gets Early Career; markdown with only Early Career roles puts the section first then Education; `earlyCareer` on a non-experience item is ignored in markdown; settings reject `OFF`, ` 2007`, `Off` (accept `02007` as 2007, harmless).

## Gate waiver

**Waived by the user, 2026-11-29** ("waive the gate, mark it done"). `validate_verification.py` still reports 8 errors: the four screen proofs (C14, C21, C22, C39) and both pictures read `diverges` after round 2, and both pictures are 800x1131 against the captures' 892x1262. The causes are the certification title stored in the dev library and the browser tool scaling its screenshots; see `screens.md`. All other checks and findings are closed.
