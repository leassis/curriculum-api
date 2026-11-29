# Early Career Design

**Spec**: `.specs/features/early-career/spec.md`
**Status**: Approved - 2026-11-29 - user: "keep the flag, approve design"

---

## Approaches considered

All three deliver the same spec; they differ in where the Early Career mark lives.

| # | Approach | Trade-off |
| - | -------- | --------- |
| **A (recommended)** | Optional `earlyCareer: boolean` on the **Resume Document item** only (`DocumentItemSchema` in `tailor/document.ts`). `kind` stays `"experience"`; `version` stays `2`; a missing field parses as `false`. The Career Library item schema does not change. | Smallest change; old resumes parse; library, import parser and profile print never see the field. The resume editor must carry the field through `editItem`/`addItem`. |
| B | Same, but an enum `placement: "experience" \| "early_career"` | Room for other placements later; nothing in the spec needs another one. More words for the same thing. |
| C | New kind `early_career` in `KINDS` | Breaks "keep `kind: experience` and its `sourceId`" (handoff); every `KIND_META`, form, parser and `groupByKind` user changes; the library would offer a kind it must never hold. Rejected. |

The rest of this design assumes **A**.

---

## Architecture Overview

Code decides placement and checks skills; the model writes text, picks courses and regroups skills; the template decides layout.

```mermaid
flowchart TD
    S[SettingsService<br/>earlyCareerYear, olderRoleBullets] --> G
    L[Career Library items] --> G[ResumeService.generate]
    G --> P[layoutRules<br/>Early Career ids c8,c9 + max bullets]
    P --> M[LlmService.generateObject<br/>TailorOutputSchema + skill_groups]
    M --> F[finish]
    F --> A[assemble<br/>restore exp/edu/cert/lang<br/>courses not restored]
    F --> K[checkSkillGroups<br/>library-only entries]
    F --> E[markEarlyCareer<br/>end year ≤ setting]
    F --> O[course Omissions]
    F --> D[(Resume Document v2<br/>item.earlyCareer?)]
    D --> PR[buildPrint → PrintData<br/>document: resume, item.earlyCareer]
    PR --> T[defaultTemplate<br/>Early Career / Education & Certification / one-line Languages]
    D --> MD[renderItemsMarkdown<br/>## Early Career]
    MD --> DL[download.md]
    MD --> RC[recruiter chat body]
    D --> ED[Resume editor<br/>Early Career checkbox]
```

Every rule the Owner sees (placement, skill check, course omissions, section grouping, line format) runs in services or in the template's pure functions, all reached by unit tests; the integration suite drives `generate` with the mock model.

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| `annotate` (per-call ids `c1..`) | `src/services/tailor/output.ts:86` | Map Early Career library ids to tags for the prompt |
| `assemble`, `orderStack`, `RESTORED_KINDS` | `src/services/tailor/assemble.ts` | Drop `course` and `skill_group` from `RESTORED_KINDS`; skip `skill_group` entries in `items`; append checked skill groups |
| `finish` | `src/services/tailor/finish.ts` | Replace `collapseOldRoles` with `markEarlyCareer`; add course notes; drop `collapsed` |
| `filterMissingSkills` known-skill set | `src/services/tailor/assessment.ts:46` | Same lowercase lookup, extracted as `librarySkills(library)` → `Map<lower, spelling>` |
| `describeItem` | `src/services/tailor/assessment.ts:59` | Course Omission `what` |
| `REASONING_NOT_SENT` sentinel pattern | `src/services/settings-keys.ts:30`, `settings.service.ts:67` | `EARLY_CAREER_OFF = "off"` |
| `PAGE_SIZE_KEY` row in Settings view | `src/admin/settings/{routes.ts:65,view.tsx:129}` | Same row shape for the two new keys |
| `groupByKind`, `metaLine`, `dateRange` | `src/services/career/display.ts` | Section grouping and `(years)` text |
| `ItemForm`, `FormView` | `src/admin/career/view.tsx:72` | Optional `earlyCareer` checkbox, shown only when the view sets it |
| `TAILOR_ASSESSMENT_RULES` (code-owned, appended to the stored prompt) | `src/services/tailor/rubric.ts` | Pattern for a code-owned `layoutRules()` block |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| Settings table (key/value) | Two new keys; no migration |
| `tailored_resumes.structured` jsonb | Optional item field; `version` stays `2`; no migration |
| Host `printTemplate` | Additive `PrintData.document` and `PrintItem.earlyCareer` |
| Recruiter chat | `resumeMarkdown` already calls `renderCareerBody(doc, doc.items)`; gets `## Early Career` for free |
| Stored `profile.tailorSystemPrompt` | `DEFAULT_TAILOR_SYSTEM_PROMPT` updated; `pnpm db:seed` overwrites the stored copy (`src/db/seed.ts:29`) |

---

## Components

### Settings: Early Career year and older-role bullets

- **Purpose**: Store and read the two resume settings (EC-01..05, EC-33..34).
- **Location**: `src/services/settings-keys.ts`, `src/services/settings.service.ts`
- **Interfaces**:
  - `EARLY_CAREER_YEAR_KEY = "resume.earlyCareerYear"`, `EARLY_CAREER_OFF = "off"`, `DEFAULT_EARLY_CAREER_YEAR = 2007`
  - `OLDER_ROLE_BULLETS_KEY = "resume.olderRoleBullets"`
  - `earlyCareerYear(): Promise<number | null>` - override `off` → `null`; no override → `2007`; else the stored year
  - `olderRoleBullets(): Promise<number | null>` - no override → `null`
  - `set(key, value)` - rejects a year outside `MIN_YEAR..MAX_YEAR` (1950..2100) that is not `off`, and bullets outside 1..10, with `ValidationError` naming the setting; empty deletes the override (existing behaviour)
- **Reuses**: `MIN_YEAR`, `MAX_YEAR` from `career/item.ts`; `SETTINGS_KEYS` list.

### Settings view

- **Purpose**: Show and edit both values (EC-01..05, EC-33).
- **Location**: `src/admin/settings/{routes.ts,view.tsx}`
- **Interfaces**: two rows beside Page size. Early Career: a year input plus an "Off" option (select `Default (2007)` / `Off` / custom year input), showing `2007` when unset and "Off" when off. Bullets: number input, placeholder "No limit".
- **Reuses**: the page-size `Row` (`key`, `override`, `fallback`).

### Layout rules for the prompt

- **Purpose**: Code-owned block appended to the tailor system prompt (EC-10, EC-35, EC-36, EC-25, EC-30).
- **Location**: `src/services/tailor/layout.ts` (new)
- **Interfaces**:
  - `earlyCareerIds(library: CareerItem[], year: number | null): Set<string>` - library ids with `kind === "experience" && !current && endYear !== null && endYear <= year`; empty when `year === null` (EC-06..08)
  - `layoutRules(opts: { earlyCareerTags: string[]; maxOlderBullets: number | null }): string` - lists the Early Career tags (one one-sentence highlight bullet each), the 1..N rule only when `maxOlderBullets` is set, skill groups returned in `skill_groups` with any titles, and courses optional
- **Reuses**: `annotate` tags.

### Tailor output and assembly

- **Purpose**: Accept regrouped skills; stop restoring courses and skill groups; mark Early Career; note left-out courses (EC-06..09, EC-25..32, EC-37, EC-38).
- **Location**: `src/services/tailor/{output.ts,assemble.ts,finish.ts,assessment.ts,rubric.ts}`
- **Interfaces**:
  - `TailorOutputSchema.skill_groups: { title: string; skills: string[] }[]` (required, described)
  - `checkSkillGroups(groups, library): ResumeItem[]` - each entry kept when its trimmed lowercase form is in `librarySkills(library)`, written in the library spelling, duplicates within a group dropped; empty groups dropped; result empty → the library's `skill_group` items copied with their `sourceId` (EC-26..29); new groups get `sourceId: null`, `id: randomUUID()`
  - `markEarlyCareer(doc, ids: Set<string>): ResumeDocument` - sets `earlyCareer: true` on items whose `sourceId` is in `ids`
  - `courseNotes(library, doc): Omission[]` - one `{ what: describeItem(course), reason: "Left out for this job." }` per library course absent from the document (EC-31)
  - `finish(library, ids, out, opts: { earlyCareer: Set<string> })` - drops `today` and `collapsed`
  - Removed: `collapseOldRoles`, `COLLAPSE_YEARS`, rubric rule 6; rule 5 becomes "Never leave out an experience, education, certification or language item"
- **Reuses**: `assemble` bullet slicing to the library count (EC-37 unchanged).

### Resume Document

- **Purpose**: Hold the mark (EC-09, EC-11, edge case 1).
- **Location**: `src/services/tailor/document.ts`
- **Interfaces**: `DocumentItemSchema = CareerItemObject.extend({ sourceId, earlyCareer: z.boolean().optional() })`; `ResumeItem.earlyCareer?: boolean`.

### Print data and default template

- **Purpose**: Resume flag and resume-only layouts (EC-14..16, EC-20..24, EC-39..41).
- **Location**: `src/print/template.ts`, `src/services/resume.service.ts` (`toPrintItem`, `buildPrint`), `src/print/default-template.tsx`, `src/print/style.ts`
- **Interfaces**:
  - `PrintData.document: "resume" | "profile"`; `PrintItem.earlyCareer: boolean` (`false` on the profile print)
  - `resumeSections(items: PrintItem[]): Section[]` (pure, in `src/print/sections.ts`) - `groupByKind` order, with Early Career inserted after Experience and Education & Certification (education then certification items) in Education's place; empty sections dropped
  - `earlyCareerLine(item)` → `**Title**, Company, City (years): first bullet` (no `: …` when no bullet, no `, City` when no location)
  - `educationLine(item)` → `**Title**, Organisation (years)`; `languagesLine(items)` → `English (C1) · Portuguese (Native)`
  - Profile print keeps `groupByKind` and today's `ItemView` (EC-23)
- **Reuses**: `dateRange`/year text from `career/display.ts`, `Inline` for the highlight.

### Markdown

- **Purpose**: `## Early Career` in the download and recruiter body (EC-17, EC-18).
- **Location**: `src/services/career/markdown.ts`
- **Interfaces**: `renderItemsMarkdown(items: (CareerItem & { earlyCareer?: boolean })[], ids?)` - when any item has `earlyCareer`, emits `## Early Career` right after `## Experience` with those items in the Experience item format; Experience omits them. Library markdown is unchanged (no item carries the field).

### Resume editor

- **Purpose**: Toggle the mark (EC-12, EC-13, edge case 6).
- **Location**: `src/admin/career/view.tsx` (`FormView.earlyCareer?: boolean`, `RowView.note?: string`), `src/admin/resumes/routes.ts`, `src/services/resume.service.ts` (`editItem`, `addItem`)
- **Interfaces**: checkbox `name="earlyCareer" value="on"`, label "Early Career", rendered only when `form.earlyCareer !== undefined` (resume experience items); card row meta shows `Early Career` for marked items; `editItem` stores `earlyCareer: body.earlyCareer === "on"` for experience, omits it otherwise.

---

## Data Models

```typescript
// tailor/document.ts - stored jsonb, version stays 2
type ResumeItem = CareerItem & { sourceId: string | null; earlyCareer?: boolean };

// print/template.ts - additive
interface PrintData { /* existing */ document: "resume" | "profile" }
interface PrintItem { /* existing */ earlyCareer: boolean }

// tailor/output.ts - model reply
type TailorOutput = { /* existing */ skill_groups: { title: string; skills: string[] }[] };
```

Settings rows: `resume.earlyCareerYear` = `"off"` | `"1950".."2100"`; `resume.olderRoleBullets` = `"1".."10"`.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| Invalid settings value | `ValidationError` naming the setting; override unchanged | Settings shows the error toast; previous value stays |
| Model omits `skill_groups` or returns only unknown skills | `checkSkillGroups` falls back to library groups | Resume still has a Skills section |
| Model returns a `skill_group` entry in `items` | Ignored; `skill_groups` is the only source | None |
| Model returns several bullets for an Early Career role | Stored as returned (capped at library count) | Print shows the first bullet; markdown shows all |
| Stored resume without `earlyCareer` | Parses; treated as `false` | Prints with no Early Career section |
| Schema rejection of the new reply shape | Existing retry-once then `LlmUnavailableError` | Existing error toast |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| Stored tailor prompt still says "Keep every… course, skill group" and "return every stack entry" | `src/llm/default-prompts.ts` (DEFAULT_TAILOR_SYSTEM_PROMPT), `src/db/seed.ts:29` | Model keeps all courses and ignores regrouping | Update the default prompt; code-owned `layoutRules` block states it overrides earlier rules; README/handoff note to run `pnpm db:seed` |
| `CUSTOM_INSTRUCTIONS_PREAMBLE` says "never drop a role" | `src/services/resume.service.ts:71` | Still true (Early Career keeps the role); no conflict | None needed; keep wording |
| Implementation note: `editItem` builds the saved item only from posted form fields | `src/services/resume.service.ts` `editItem` | A field the form does not post is not kept, so the flag must travel through the form | Checkbox always rendered (pre-ticked when marked) for resume experience items; `editItem` reads it; a test edits a marked role and asserts it stays marked |
| `default-template.tsx` is shared with `print-template-restyle` work in flight | `src/print/default-template.tsx`, `src/print/style.ts` | Merge conflicts | Build on top of the restyle commits on `feat/tailor-rewrite`; never in parallel on those files (handoff) |
| `finish` returns `collapsed`, logged in `generate` | `src/services/resume.service.ts:338` | Dead field after removal | Remove `collapsed`; log `restored` only |
| Tests asserting the 15-year collapse and course/skill-group restore | `test/unit/services/resume.service.test.ts`, tailor unit tests | Fail after the change | Update with the spec's new outcomes, never delete coverage of restored kinds |
| Mock model fixtures lack `skill_groups` | `test/support/mock-llm.ts`, `test/support/resumes.ts` | Schema rejection in integration tests | Add `skill_groups` to the default fixture |

---

## Tech Decisions

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Mark storage | Optional `earlyCareer` on the document item (approach A) | Old resumes parse; library untouched |
| Where Early Career roles are told to the model | Code-owned `layoutRules` block appended to the system prompt, listing tags | Settings-dependent; survives an outdated stored prompt |
| Skills source of truth for the check | Union of library skill-group skills and experience/project stacks | Same set `filterMissingSkills` uses today |
| Section order on a resume print | Today's `KINDS` order, with Early Career inserted right after Experience and Education & Certification in Education's place (Certifications no longer a section of its own) | Matches `resume-p2.png` without reordering sections the spec does not touch; courses keep their own section (spec) |
| Course Omission text | Code-written `"Left out for this job."` | Deterministic; model omissions about courses are already filtered out |
