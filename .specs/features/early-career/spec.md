# Early Career Specification

**Approved**: 2026-11-29 - user: "Approve spec"

## Problem Statement

The tailor keeps and rewrites everything in the Career Library: every role in full, every education, certification, course, skill group and language. The Owner's reference resume (`resume-p1.png`, `resume-p2.png`, made by the `tailor-resume-to-job` skill on the same library) condenses instead: old roles move to a one-line Early Career section, education and certifications become one short list, languages sit on one line, and skills are regrouped for the posting. Owner: "I also want to add the early career section, it's important to create a resume." This version hands more decisions to the model and keeps code checks only where honesty or the Owner's settings demand them.

## Goals

- [ ] A Tailored Resume generated after this feature puts every ended role whose end year is at or before the Settings year in an Early Career section, one line each, in print and in markdown.
- [ ] The default template prints a resume with Early Career, a merged "Education & Certification" list and languages on one line, as `resume-p2.png` draws them; the curriculum print does not change.
- [ ] The model regroups skills for the posting and may drop courses; no skill outside the Career Library reaches a resume.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Server-side length budget (`resume-length-budget`, `tailor-length-budget`) | Deleted by the Owner: "delete both"; length comes from these layout rules and the 2-page note of `print-template-restyle` |
| `job-analysis` screen (must/nice-to-have, keywords, experience mapping) | Later spec; Owner: "analysis is optional" |
| `tailor-chat` (per-resume chat, Confirmed Facts) | Later spec |
| Tailor prompt rewrite (posting verbs in bold, bullet order by responsibilities, summary with numbers, reasoning effort, `TAILOR_MAX_OUTPUT_TOKENS`) | Later spec |
| "Shorten to 2 pages" regenerate button | Only if the layout rules alone do not fit 2 pages |
| Code cap on bullet counts | Owner: "let the model decides... if it picks 5 let five. no code cap" |
| Early Career in the Career Library or the profile print | Resume-only; the curriculum keeps every role in Experience |
| Importing a resume markdown with `## Early Career` into the Career Library | The library parser does not know the section; the download is not meant for import |
| Migrating existing Tailored Resumes | They keep their stored document until regenerated |
| Removing stale budget mentions in `resume-style-checks/spec.md:5` and `tailor-rewrite/spec.md` | Doc cleanup outside this feature's behaviour |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Early Career cutoff is a year in Settings | A role goes to Early Career when it is not current, has an end year, and its end year ≤ the setting | Owner: "it should be a year, and se fix it on settings"; rule confirmed in Specify | y |
| Early Career default and off state | Default `2007`; the Owner can turn it off, and off means no role goes to Early Career | Owner chose "Default 2007, empty = none (Recommended)" | y |
| How "off" is stored | Settings saves the sentinel `off`; clearing the field restores the default `2007` (an empty value deletes an override today, `settings.service.ts:81`) | Same pattern as `REASONING_NOT_SENT`; keeps "default" and "off" distinct | n - code-settled |
| Placement is stored at generation | Code marks roles when the resume is generated; changing the year affects new generations only; the Owner toggles a role in the resume editor | Owner chose "Stored at generation (Recommended)" | y |
| Who writes the Early Career highlight | The model writes one sentence per Early Career role; stored as the role's bullets | Handoff analysis; code decides placement, the model writes text | y |
| Highlight when an Early Career role has several bullets (model returned more, or the Owner toggled a full role) | The print line shows the first bullet only; markdown writes every bullet | The print line is one line by the capture; markdown loses nothing | n - code-settled |
| Older-role bullets | New setting "Max bullets for older roles", empty by default; when set to N (1–10) the prompt asks the model for 1 to N bullets on each role that is neither current nor Early Career; no code cap | Owner: "add a settigns to set how many picks. let the model decides... no code cap"; chose "Max N, empty = no rule" | y |
| 15-year collapse rule | `collapseOldRoles`, `COLLAPSE_YEARS` and rubric rule 6 are removed | Owner chose "Remove it (Recommended)" | y |
| Stack on resumes | Every role keeps its stack in the document; the default template shows Stack lines on a resume print as today | Owner: "keep the stack everywhere... is a template decision"; chose "Show on resume" (AD-019) | y |
| Skill regrouping | The model returns the resume's skill groups with its own titles and entries; code drops every entry not found (trimmed, case-insensitive) in any library skill group or experience/project stack, writes the library spelling, and drops a group left empty | Owner: "let the model decide"; chose "Code drops unknown skills" | y |
| Model returns no skill groups | Code falls back to the library's skill groups unchanged | Never ship a resume without the Skills section by accident | n - code-settled |
| Courses | The model may leave out courses; each one left out is listed as an Omission; code no longer restores courses | Owner chose "Model decides, Omission (Recommended)" | y |
| Items still restored by code | Experience, education, certification and language items the model leaves out are restored as today; skill groups and courses are not | Only the two kinds the Owner handed to the model change | n - code-settled |
| Courses that are kept | Print in their own "Courses" section, as on the profile print, never in "Education & Certification" | User: "Courses do not go to Education & Certification, it has it's own section. in that way the host template can remove it" | y |
| Resume-only layouts in the default template | Early Career section, "Education & Certification", languages on one line - all three | Owner selected all three | y |
| Markdown | `## Early Career` after Experience in the resume markdown download and in the resume Career Body the recruiter chat reads | Owner chose "Yes, both (Recommended)" | y |
| Resume flag for templates | `PrintData` gains a field telling a resume from the curriculum, and `PrintItem` a field marking Early Career; both additive so host `printTemplate` components keep working | `print-template` spec allows adding props | n - code-settled |
| Stored document version | `version` stays `2`; the Early Career marker is an optional field; documents without it parse as before | Old resumes must still parse; no migration | n - code-settled |
| Existing resumes | Unchanged until regenerated; printed as before (no Early Career, since no role is marked), but with the merged education list and one-line languages, which depend only on the resume flag | Placement is stored, layouts are template-side | n - code-settled |

**Open questions:** none - all resolved or logged above.

---

## User Stories

### P1: Early Career on a tailored resume ⭐ MVP

**User Story**: As the Owner, I want old roles condensed into an Early Career section so that my resume fits about 2 pages without hiding where my career started.

**Why P1**: It is the request; the reference resume depends on it.

**Acceptance Criteria** (each line is one EARS pattern):

1. EC-01: The system SHALL offer a Settings value "Early Career up to year" that is `2007` when the Owner has not set it.
2. EC-02: WHEN the Owner saves a year from 1950 to 2100 as "Early Career up to year" THEN the system SHALL store it and show it in Settings.
3. EC-03: IF the Owner saves a value for "Early Career up to year" that is not a whole number from 1950 to 2100 and not "off" THEN the system SHALL reject it with an error naming the setting and keep the previous value.
4. EC-04: WHEN the Owner turns "Early Career up to year" off THEN the system SHALL show it as off in Settings.
5. EC-05: WHEN the Owner clears "Early Career up to year" THEN the system SHALL show `2007` again.
6. EC-06: WHEN a Tailored Resume is generated THEN the system SHALL mark as Early Career every experience item that is not current, has an end year, and whose end year is at or before the "Early Career up to year" setting.
7. EC-07: WHEN a Tailored Resume is generated THEN the system SHALL NOT mark as Early Career an experience item that is current or has no end year.
8. EC-08: WHILE "Early Career up to year" is off, WHEN a Tailored Resume is generated THEN the system SHALL mark no item as Early Career.
9. EC-09: WHEN a Tailored Resume is generated THEN the system SHALL keep every Early Career role in the document with the library's title, organisation, location and dates.
10. EC-10: WHEN a Tailored Resume is generated THEN the system SHALL tell the model which roles are Early Career and ask for one one-sentence highlight bullet for each.
11. EC-11: WHEN the Owner changes "Early Career up to year" THEN the system SHALL leave the Early Career marks of already generated resumes unchanged.
12. EC-12: WHEN the Owner edits an experience item of a Tailored Resume THEN the system SHALL offer an "Early Career" checkbox showing whether the item is marked.
13. EC-13: WHEN the Owner saves an experience item of a Tailored Resume with "Early Career" checked or unchecked THEN the system SHALL store that mark and show the item as marked or unmarked in the resume editor.
14. EC-14: WHEN the Owner opens the Print View of a Tailored Resume with Early Career items THEN the system SHALL render an "Early Career" section after Experience as drawn in `.specs/features/early-career/captures/resume-p2.png`, one bullet per role: the title in bold, then `, Company, City (years): ` and the role's first bullet.
15. EC-15: The system SHALL NOT print Early Career roles inside the Experience section.
16. EC-16: WHERE a Tailored Resume has no Early Career items the system SHALL print no "Early Career" heading.
17. EC-17: WHEN the Owner downloads the markdown of a Tailored Resume with Early Career items THEN the system SHALL write a `## Early Career` section after the Experience section holding those roles in the Experience item format.
18. EC-18: WHEN a recruiter chat is based on a Tailored Resume with Early Career items THEN the system SHALL send the model a Career Body with a `## Early Career` section after Experience holding those roles.
19. EC-19: The system SHALL NOT send any Personal Info Field value to the model when generating Early Career highlights.

**Independent Test**: Set the year to 2007, generate a resume from the dev library, open its print: Crefisa and Y2K appear as two lines under "Early Career" after UOL; download the markdown and find `## Early Career`.

---

### P1: Resume layout in the default template ⭐ MVP

**User Story**: As the Owner, I want the resume print to merge education and certifications and put languages on one line so that it reads like my reference resume.

**Why P1**: AD-017 deferred these binding layouts to this spec.

**Acceptance Criteria**:

1. EC-20: The system SHALL give a print template a value that tells a Tailored Resume print from the profile print, and a value on each item telling whether it is Early Career, without removing or renaming any existing `PrintData` or `PrintItem` field.
2. EC-21: WHEN the Owner opens the Print View of a Tailored Resume THEN the system SHALL print its education and certification items as one "Education & Certification" section, as drawn in `.specs/features/early-career/captures/resume-p2.png`: one bullet per item, the title in bold, then `, Organisation` and ` (years)` when the item has dates.
3. EC-22: WHEN the Owner opens the Print View of a Tailored Resume THEN the system SHALL print its languages as one bulleted line in the "Languages" section, as drawn in `.specs/features/early-career/captures/resume-p2.png`: each language as `Title (level)`, or `Title` when it has no level, joined by ` · `.
4. EC-23: WHEN the Owner opens the profile Print View THEN the system SHALL print Experience, Education, Certifications, Courses and Languages exactly as before this feature.
5. EC-24: WHEN the Owner opens the Print View of a Tailored Resume THEN the system SHALL print a Stack line under each role that has a stack, as the profile print does.
6. EC-39: WHEN the Owner opens the Print View of a Tailored Resume THEN the system SHALL render the header, Professional Summary and Experience as drawn in `.specs/features/early-career/captures/resume-p1.png`, apart from the Stack lines of EC-24.
7. EC-40: WHEN the Owner opens the Print View of a Tailored Resume with course items THEN the system SHALL print them in their own "Courses" section, as the profile print does, and never inside "Education & Certification".
8. EC-41: The system SHALL keep course items as `kind: "course"` in the `PrintData` a print template receives for a Tailored Resume, so a host template can leave the section out.

**Independent Test**: Print a generated resume and the profile: the resume shows "Education & Certification" and one language line; the profile still shows separate Education, Certifications, Courses and one language per line.

---

### P1: Skills and courses decided by the model ⭐ MVP

**User Story**: As the Owner, I want the model to regroup my skills for the posting and drop minor courses so that the resume leads with what the job asks for.

**Why P1**: Part of the requested layout rules; the capture draws regrouped skills and no courses.

**Acceptance Criteria**:

1. EC-25: WHEN a Tailored Resume is generated THEN the system SHALL store the skill groups the model returns, with the model's group titles and order, in place of the library's skill groups.
2. EC-26: IF the model returns a skill entry that matches no entry (trimmed, case-insensitive) of any library skill group or experience or project stack THEN the system SHALL leave that entry out of the resume.
3. EC-27: WHEN the model returns a skill entry that matches a library entry THEN the system SHALL store it with the library's spelling.
4. EC-28: IF every entry of a returned skill group is left out THEN the system SHALL leave that group out of the resume.
5. EC-29: IF the model returns no skill group that keeps an entry THEN the system SHALL store the library's skill groups unchanged.
6. EC-30: WHEN the model leaves a course out of a Tailored Resume THEN the system SHALL NOT restore it.
7. EC-31: WHEN the model leaves a course out of a Tailored Resume THEN the system SHALL list it as an Omission naming the course by title and organisation.
8. EC-32: WHEN the model leaves an experience, education, certification or language item out of a Tailored Resume THEN the system SHALL restore it as it does today.

**Independent Test**: Generate with the mock model returning a group "Leadership" with `Hiring` and `Kubernetes Wizardry`, and no courses: the resume shows "Leadership: Hiring", no courses, and three course Omissions.

---

### P2: Bullet count for older roles

**User Story**: As the Owner, I want to tell the model how many bullets older roles may keep so that I can tune resume length without code changes.

**Why P2**: A tuning knob; resumes work without it.

**Acceptance Criteria**:

1. EC-33: The system SHALL offer a Settings value "Max bullets for older roles" that is empty when the Owner has not set it.
2. EC-34: IF the Owner saves a value for "Max bullets for older roles" that is not a whole number from 1 to 10 THEN the system SHALL reject it with an error naming the setting and keep the previous value.
3. EC-35: WHERE "Max bullets for older roles" is set to N the system SHALL ask the model, in the tailor prompt, for 1 to N bullets on each role that is neither current nor Early Career, chosen for the posting.
4. EC-36: WHILE "Max bullets for older roles" is empty the system SHALL put no bullet-count rule for older roles in the tailor prompt.
5. EC-37: The system SHALL store every bullet the model returns for a role, up to the role's library bullet count, whatever "Max bullets for older roles" says.
6. EC-38: WHEN a Tailored Resume is generated THEN the system SHALL NOT shorten a role to one bullet because of its age.

**Independent Test**: Set N to 2, generate: the recorded prompt asks for 1 to 2 bullets on older roles; a mock reply with 4 bullets on an older role stores 4.

---

## Edge Cases

- IF a stored Tailored Resume has no Early Career field on its items THEN the system SHALL parse it and treat every item as not Early Career.
- WHEN a role's end year equals the "Early Career up to year" setting THEN the system SHALL mark it Early Career (EC-06, boundary).
- IF an Early Career role has no bullet THEN the system SHALL print its line as `**Title**, Company, City (years)` with no colon.
- WHERE an Early Career role has no location the system SHALL leave `, City` out of its line.
- IF a Tailored Resume has no education or certification item THEN the system SHALL print no "Education & Certification" heading.
- WHEN the Owner checks "Early Career" on a current role in the resume editor THEN the system SHALL store the mark (the Owner's edit wins over the generation rule).

---

## Implicit-requirement sweep

| Dimension | Covered by |
| --------- | ---------- |
| Input validation & bounds | EC-02, EC-03, EC-34 |
| Failure / partial-failure states | EC-29; model failures follow today's generate error path (unchanged) |
| Idempotency / retry | N/A because regenerating re-applies the current settings; no new write path |
| Auth boundaries & rate limits | N/A because Settings and the resume editor are admin-only today; no new route outside admin auth |
| Concurrency / ordering | EC-11 (placement fixed at generation) |
| Data lifecycle / expiry | Edge case 1 (old documents parse); no migration |
| Observability | N/A because generation logging is unchanged |
| External-dependency failure | N/A because no new external call |
| State-transition integrity | EC-12, EC-13 (manual toggle), edge case 6 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| EC-01 | P1: Early Career | Design | Pending |
| EC-02 | P1: Early Career | Design | Pending |
| EC-03 | P1: Early Career | Design | Pending |
| EC-04 | P1: Early Career | Design | Pending |
| EC-05 | P1: Early Career | Design | Pending |
| EC-06 | P1: Early Career | Design | Pending |
| EC-07 | P1: Early Career | Design | Pending |
| EC-08 | P1: Early Career | Design | Pending |
| EC-09 | P1: Early Career | Design | Pending |
| EC-10 | P1: Early Career | Design | Pending |
| EC-11 | P1: Early Career | Design | Pending |
| EC-12 | P1: Early Career | Design | Pending |
| EC-13 | P1: Early Career | Design | Pending |
| EC-14 | P1: Early Career | Design | Pending |
| EC-15 | P1: Early Career | Design | Pending |
| EC-16 | P1: Early Career | Design | Pending |
| EC-17 | P1: Early Career | Design | Pending |
| EC-18 | P1: Early Career | Design | Pending |
| EC-19 | P1: Early Career | Design | Pending |
| EC-20 | P1: Resume layout | Design | Pending |
| EC-21 | P1: Resume layout | Design | Pending |
| EC-22 | P1: Resume layout | Design | Pending |
| EC-23 | P1: Resume layout | Design | Pending |
| EC-24 | P1: Resume layout | Design | Pending |
| EC-25 | P1: Skills and courses | Design | Pending |
| EC-26 | P1: Skills and courses | Design | Pending |
| EC-27 | P1: Skills and courses | Design | Pending |
| EC-28 | P1: Skills and courses | Design | Pending |
| EC-29 | P1: Skills and courses | Design | Pending |
| EC-30 | P1: Skills and courses | Design | Pending |
| EC-31 | P1: Skills and courses | Design | Pending |
| EC-32 | P1: Skills and courses | Design | Pending |
| EC-33 | P2: Older-role bullets | Design | Pending |
| EC-34 | P2: Older-role bullets | Design | Pending |
| EC-35 | P2: Older-role bullets | Design | Pending |
| EC-36 | P2: Older-role bullets | Design | Pending |
| EC-37 | P2: Older-role bullets | Design | Pending |
| EC-38 | P2: Older-role bullets | Design | Pending |
| EC-39 | P1: Resume layout | Design | Pending |
| EC-40 | P1: Resume layout | Design | Pending |
| EC-41 | P1: Resume layout | Design | Pending |

**Coverage:** 41 total, 0 mapped to tasks, 41 unmapped ⚠️ (tasks not written yet)

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| ------------ | ------------- | --------- |
| `resume-p1.png`, `resume-p2.png`: no Stack line under resume roles | A Stack line under each role that has a stack (EC-24) | y - AD-019 |
| `resume-p2.png`: skill groups "Data & Messaging", "Cloud & Security" | Whatever groups the model returns for the posting (EC-25); the capture's groups are one possible result, not a fixed layout | y - AD-020 |

## Sources

- ![resume-p1](captures/resume-p1.png) - binding - resume print, page 1: header, Professional Summary, Experience (local only, git-ignored: holds personal data)
- ![resume-p2](captures/resume-p2.png) - binding - resume print, page 2: Experience continued, Early Career, Education & Certification, Skills, Languages on one line (local only, git-ignored)
- `.specs/features/early-career/handoff.md` - why the feature exists, decisions carried from the tailor analysis
- `~/Downloads/SKILL.md` (`tailor-resume-to-job`) - "Writing a resume (tailored)", "Early Career in the resume markdown", "PDF format"
- `.specs/STATE.md` AD-017 (layouts deferred here), AD-019 (stack shown on resumes)
- `.specs/features/print-template-restyle/spec.md` - 2-page note for resumes; shared files `src/print/default-template.tsx`, `src/print/style.ts`

---

## Success Criteria

- [ ] A resume generated from the dev library with the default settings prints Crefisa and Y2K as two Early Career lines and UOL under Experience.
- [ ] The profile print is unchanged byte-for-byte in its Experience, Education, Certifications, Courses and Languages sections.
- [ ] No skill entry on any generated resume is absent from the Career Library.
