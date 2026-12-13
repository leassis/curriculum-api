# Output token limits

**Approved**: 2026-12-13 - user: "sim... e ja inicia um contexto-novo e implementa"
**Settled mid-build:** none
**Review:** sent at ac22241
**Fix pass:** done - `LlmService.generateObject` refuses a reply with `finishReason: "length"`, even with complete JSON (criterion 6)
**Break the plan:** round 1 - critical: 0, high: 0 - nothing changed

## Problem

The output budget of the tailored resume (16000), job analysis (12000) and career import (16000)
calls is fixed in code. Reasoning tokens count against that budget, so an Owner who raises a
reasoning effort, or picks a model that thinks a lot, can get a cut or empty reply and can only fix
it by changing the code and releasing. Public and recruiter chat limits are already configurable.

When this ships the Owner changes each of the three budgets on the Settings page, without a
redeploy.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A value that is not a positive integer reaches the model | `SettingsService.set` and the Settings route reject it; `SettingsService.limit` ignores a bad stored row | 4, 5 |
| Changing one of the three limits changes the budget of another call | one `LimitName` per call | 1, 2, 3 |
| A cut or empty reply replaces stored data | existing: analyze and generate store only a checked reply; import refuses a truncated one | 6 |

## External behavior

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| OpenRouter counts reasoning tokens against `max_tokens` on most providers; if all of it goes to reasoning the reply is `finish_reason: "length"` with empty content | doc | https://openrouter.ai/docs/use-cases/reasoning-tokens (read 2026-12-13) |
| With `max_tokens` set, OpenRouter routes only to providers that support a reply of that length | doc | https://openrouter.ai/docs/guides/routing/provider-selection (read 2026-12-13). The doc does not say what happens when no provider does; the call is expected to fail, which criterion 6 covers |

## Shape

This reuses the `limits.*` mechanism (config default, Settings Override, form field, validation)
instead of adding one. The rules run in `SettingsService` and the three services, all covered by
unit tests.

1. Owner saves the Settings form -> `admin/settings/routes` (exists) - validates each `limits.*` value
2. `SettingsService` (exists) - stores the override, persists `Setting` (door 1)
3. `ResumeService` (exists), `TailorService` (exists), `CareerService` (exists) - ask `SettingsService.limit(name)` on each call
4. out: `LlmService` (exists) sends it as `maxOutputTokens`

```mermaid
sequenceDiagram
    participant R as admin/settings/routes
    participant S as SettingsService
    participant C as ResumeService, TailorService, CareerService
    participant L as LlmService
    R->>S: 1-2. limits.<name> = value
    C->>S: 3. limit(name)
    C->>L: 4. maxOutputTokens
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | nothing changes meaning |
| stored data | nothing to migrate: new keys in the existing settings table |
| readers | Settings page shows three more fields under Limits |
| shared code | `Limits` / `DEFAULT_LIMITS` / config schema gain three names - readers: `SettingsService.limit`, `admin/settings/routes`, `test/unit/config.test.ts`, `test/unit/admin/settings.test.tsx`. `TailorService` constructor gains settings - callers: `src/container.ts`, `test/support/resumes.ts`, `test/integration/routes/resumes.test.ts`. `CareerService` constructor gains settings - callers: `src/container.ts`, `test/support/{career-service,recruiter-chat,resumes,public-chat}.ts`, `test/unit/admin/profile.test.tsx`. `TAILOR_MAX_OUTPUT_TOKENS`, `ANALYZE_MAX_OUTPUT_TOKENS`, `IMPORT_MAX_OUTPUT_TOKENS` are removed; their defaults move to `DEFAULT_LIMITS` |

```mermaid
erDiagram
    settings ||--o| output_limit : "overrides"
```

New: three setting keys. No new entity or relation.

States: none - a setting is a stored value.

## Surface

None - nothing consumed outside changes route or signature. `POST /admin/settings` accepts three
more fields with the same validation and statuses as the other limits.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Names in the public `CurriculumApiConfig.limits` and in stored settings | `tailorMaxOutputTokens`, `analyzeMaxOutputTokens`, `importMaxOutputTokens`; keys `limits.<name>` | Settings-only keys outside `Limits`: a second limit mechanism, and the host could not set a default |

- Nothing else in this change is hard to reverse

## Criteria

### S1: The Owner sets the tailor budget (P1)

A tailored resume generation uses the budget saved on the Settings page.

**Acceptance Criteria**

1. WHEN a tailored resume is generated THEN the system SHALL send as `maxOutputTokens` the `limits.tailorMaxOutputTokens` override, else the host's `limits.tailorMaxOutputTokens`, else 16000
   - override 24000 → 24000; no override, host 20000 → 20000; neither → 16000

### S2: The Owner sets the job analysis and import budgets (P1)

The other two calls read their own limit.

**Acceptance Criteria**

2. WHEN a job is analysed THEN the system SHALL send the `analyzeMaxOutputTokens` limit, resolved in the same order, default 12000
3. WHEN a CV is imported THEN the system SHALL send the `importMaxOutputTokens` limit, resolved in the same order, default 16000

### S3: The Settings page offers the three limits (P1)

**Acceptance Criteria**

4. WHEN the Owner opens Settings THEN the system SHALL show under Limits the fields "Tailor max output tokens", "Job analysis max output tokens" and "Import max output tokens", each with its key and the deployment value as placeholder
5. IF the Owner saves `0`, `-1`, `1.5` or `abc` in one of them THEN the system SHALL answer 400 naming the key and store nothing from that submit
6. IF a reply under the saved limit is cut or empty THEN the system SHALL leave the stored resume, analysis and Career Library as they were
7. WHEN the Owner clears one of the fields and saves THEN the system SHALL delete the override and use the deployment value

## Out of scope

| Excluded | Why |
| --- | --- |
| Changing the three default values | not asked |
| Per-area reasoning defaults | removed by AD-023 |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Upper bound on the three values | none | the other limits have none; a value too large makes the call fail and changes no data | y |
| What must never happen | the three rows above | recommendation | y |
| Branch and the uncommitted reasoning-effort change | new branch `feat/output-token-limits` from the current HEAD; commit the reasoning change first, on its own | `fix/deps-release` is about dependencies | y |

**Open questions:** none - all resolved or logged above.

## Answers

The three were asked in one message that ended "Posso seguir com essas três recomendações e aprovar o plano como está?"; the reply to all: "sim... e ja inicia um contexto-novo e implementa".

- Q1 upper bound on the values (recommended: none): "sim" - criteria 4, 5 / Assumptions
- Q2 what must never happen (recommended: the three rows): "sim" - criteria 1, 2, 3, 4, 5, 6 / Assumptions
- Q3 branch and the uncommitted change (recommended: new branch, separate commit first): "sim" - Assumptions

## Differences from the source

None - the product matches the source

## Sources

- user request, 2026-12-13: "adiciona esses limites em settings tbm, nao esquece de escrever tests.. seguir o que tlc-spec-lean faz"
