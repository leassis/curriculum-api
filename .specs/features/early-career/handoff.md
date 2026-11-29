# Handoff: start the `early-career` specification

**Written**: 2026-11-29, from the session that analysed the tailor against the `tailor-resume-to-job` skill and specified `print-template-restyle`.
**Next step**: run the `tlc-spec-driven` skill, **Specify** phase, for feature `early-career`. Do not write code until the spec and the tasks are approved in the user's words.

## Why this feature

The Owner compared the app's Tailored Resume with the output of a Claude skill (`~/Downloads/SKILL.md`, "tailor-resume-to-job") run on the same Career Library. The skill's resume (`~/Downloads/Leandro-Assis-Resume-Tech-Lead.pdf`) is far better. Root cause found: the tailor is built to **keep and rewrite everything**, the skill **condenses**. The prompt and schema forbid condensing:

- `src/llm/default-prompts.ts` `DEFAULT_TAILOR_SYSTEM_PROMPT`: "Keep every role… Never drop or merge a role", "Keep every education, certification, course, skill group and language", "return every stack entry".
- `src/services/tailor/rubric.ts` `TAILOR_ASSESSMENT_RULES` rule 5 (never leave out education/cert/course/skill group/language) and rule 6 (role ended > 15 years ago keeps one bullet).
- `src/services/tailor/output.ts` `TailorOutputSchema`: one entry per library item by `source_id`, every stack entry returned; no way to express Early Career, merged sections or regrouped skills.
- `src/services/tailor/assessment.ts` `collapseOldRoles` + `COLLAPSE_YEARS = 15`: old roles keep 1 bullet but stay full Experience entries.

This feature makes the resume condense the way the skill does. Owner: "I also want to add the early career section, it's important to create a resume."

## Scope of this spec (as the Owner framed it)

"implement early-career, plus the resume layout rules and reconciling the length budget."

1. **Early Career section** in Tailored Resumes.
2. **Resume layout rules** (resume only, never the full curriculum print):
   - older roles: 1–3 bullets, chosen for the posting;
   - Stack line only on the current role (resume PDF shows none at all - ask);
   - Education and Certifications merged into one "Education & Certification" section, as a short list;
   - courses may be dropped (reported as Omissions);
   - languages on one line: `English (C1) · Portuguese (Native) · Dutch (A1)`;
   - skill groups regrouped for the posting (must-haves first, e.g. a "Leadership" group), every skill checked by code against the library so nothing is invented.
3. **Length budget, reconciled**: there is **no** server-side budget. The specs `resume-length-budget` and `tailor-length-budget` were deleted (user: "delete both"; "resume-length-budget spec wont be implemented.. i think this conversations covers that"). Length comes from the layout rules above plus the page note of `print-template-restyle` (resume warns above 2 pages). Stale mentions remain in `.specs/features/resume-style-checks/spec.md:5` and `.specs/features/tailor-rewrite/spec.md`.

## Decisions already made by the Owner (record them in the spec, do not ask again)

| Decision | Owner's words / choice |
| -------- | ---------------------- |
| Early Career cutoff is a **year** set in **Settings** (not "N years ago") | "it should be a year, and se fix it on settings" |
| Proposed rule to confirm in the spec: a role goes to Early Career when it has ended and its end year ≤ the setting; a current role never does; empty setting = no Early Career. Proposed default `2007` (Crefisa, ended 2007, and Y2K go to Early Career; UOL, ended 2013, stays), matching the reference PDF | proposed, **not yet confirmed** - ask, including whether an empty setting is allowed |
| The four resume-only print differences wait for this spec (Early Career section, merged Education & Certification, one-line languages, no Stack lines) | AD-017 in `.specs/STATE.md`, "Defer to Early Career spec (Recommended)" |
| Page target for resumes is 2, a code constant, shown by the Print Chrome page note | "Resumes over 2 (Recommended)" (in `print-template-restyle`) |
| No length budget spec | see Scope 3 |

## Shape proposed in the analysis (to validate in Specify, not decided)

- Early Career keeps `kind: "experience"` and its `sourceId`, so "never drop a role" still holds. The Resume Document item gets a resume-only marker (e.g. `placement: "early_career"`) and a one-sentence highlight; **code** decides placement from the Settings year, the **model** writes only the highlight. `collapseOldRoles` and rubric rule 6 are replaced.
- Print line format (from the resume PDF): `**Title**, Company, City (years): highlight` under an `Early Career` section after Experience. Education & Certification: `**Degree**, School (years)` bullets.
- `PrintData` / `PrintItem` (`src/print/template.ts`) has no resume-vs-curriculum flag today; the template cannot tell them apart (AD-017). The spec must add what the default template needs (and keep host `printTemplate` contracts non-breaking - adding a prop is allowed per the `print-template` spec).
- Markdown download (`/admin/resumes/:id/download.md`, `renderCareerBody` in `src/services/career/body.ts`) gets an `## Early Career` section; the Career Library parser does not know it, which is fine for a download.
- Settings: new key beside `print.pageSize` in `src/services/settings-keys.ts` (`SETTINGS_KEYS`), read in `settings.service.ts`, edited in `src/admin/settings/{routes.ts,view.tsx}`.
- The Resume Document is stored as jsonb `structured` with `version: 2` (`src/services/tailor/document.ts`); a new field needs a schema decision (version bump or optional field) and old resumes must still parse.

## Reference material

- Skill: `~/Downloads/SKILL.md` - sections "Writing a resume (tailored)", "Early Career in the resume markdown", "PDF format".
- Resume PDF (binding look for this spec): `~/Downloads/Leandro-Assis-Resume-Tech-Lead.pdf`; rendered pages already at `.specs/features/print-template-restyle/captures/resume-p1.png`, `resume-p2.png` (git-ignored: they hold the Owner's email and phone; the repo is open source - keep any new captures git-ignored too, Owner chose "Local only").
- Curriculum PDF (full print, no Early Career): `~/Downloads/Leandro-Assis-Curriculum.pdf`, `captures/curriculum-p1..4.png`.
- The Career Library in the dev DB is the same content as the curriculum PDF.

## Related work in flight

- `print-template-restyle` (spec and tasks approved 2026-11-29): Carlito, new header and sections, page note. Its commits are landing on `feat/tailor-rewrite` (e.g. a3f42f2, 626af15). Build `early-career` on top of it; it shares `src/print/default-template.tsx` and `src/print/style.ts` - never in parallel on those files.
- Current branch `feat/tailor-rewrite`; schema changes are serialized on `main` as their own migration (CLAUDE.md). A Settings key needs no migration (settings table is key/value).

## Later specs (out of scope here; listed so the spec's Out of Scope can name them)

1. **job-analysis**: optional screen; structured analysis (must/nice-to-have, keywords, ATS phrases, experience mapping ✅/⚠️/❌, questions). Owner: "analysis is optional".
2. **tailor-chat**: per-resume chat answering the analysis questions; Confirmed Facts stay on that resume, never written to the Career Library; the model writes a facts summary at the end for the Owner to copy by hand. Owner: "do not update the curriculum that is the user responsability, the model can summary at the end".
3. **tailor prompt rewrite**: posting verbs in bold, bullets ordered by the posting's responsibilities, summary with numbers; reasoning effort (`DEFAULT_REASONING_EFFORTS.tailor = "low"`) and `TAILOR_MAX_OUTPUT_TOKENS = 8000` revisited; the skill's resume PDF as the evaluation reference.
4. Possible "Shorten to 2 pages" button that regenerates with the page overflow as feedback - only if the layout rules alone do not fit 2 pages.

## Questions the Specify phase must ask (not yet answered)

- Early Career: confirm "ended and end year ≤ setting", the default year, and the empty-setting behaviour.
- Stack lines on a resume: none at all (as the resume PDF) or the current role only (as the skill text says)?
- Older roles' bullet count: model chooses 1–3, or a code cap by recency?
- Skill regrouping: may the model create new group titles (e.g. "Leadership") from library skills, or only reorder existing groups?
- Courses: always dropped from resumes, or the model decides and reports an Omission?
- Do these rules apply to existing resumes only on regeneration (assumed yes)?
