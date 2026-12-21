# Read-Only Services Export

**Approved**: 2026-12-21 - user: "/tlc-spec-lean implement .specs/features/readonly-services"
**Settled mid-build:** none
**Review:** sent at 6a0fe5b
**Fix pass:** done - no changes needed
**Break the plan:** round 1 - critical: 0, high: 0 - nothing critical or high-impact found

## Problem

Host applications that embed `curriculum-api` (such as `curriculum-lassis`) cannot read the Owner's Profile, Career Library, or Tailored Resumes in-process. `src/index.ts` only exports `createApp`, `migrate`, `seed`, print helpers, and error classes; `createContainer` is internal and requires every runtime secret (`OPENROUTER_API_KEY`, `SESSION_SECRET`, `TURNSTILE_SECRET`, `ADMIN_PASSWORD_HASH`, `IP_HASH_SALT`, `PII_ENCRYPTION_KEY`). As a result, a host app that needs curriculum data for static prerendering or server rendering is forced either to duplicate static data or to make unnecessary HTTP calls to its own embedded server.

When this ships, any host application importing `curriculum-api` can construct a read-only service handle with only `databaseUrl`, read sanitized Profile, Career Library, and Tailored Resume data in-process without HTTP calls or LLM/auth/PII secrets, and cleanly close the database pool when done.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| Expose write methods, raw Drizzle `db`, or mutate any table | `createReadServices` returns plain read-only objects (`profile`, `career`, `resumes`, `close`, `[Symbol.asyncDispose]`) backed only by read repository methods; no write method or `db` reference is attached | 1, 2, 13 |
| Read, decrypt, or return `personal_info` (PII), `mcp_tokens`, `recruiter_chats`, or `admin_login_attempts` | Read services never instantiate `PersonalInfoRepository`, `McpTokenRepository`, `RecruiterChatRepository`, or `AdminLoginAttemptRepository` and never accept `piiEncryptionKey` | 2, 4, 11 |
| Leak internal LLM system prompts (`publicSystemPrompt`, `recruiterSystemPrompt`, `tailorSystemPrompt`) from `profile` | `ReadOnlyProfileService.get()` projects an explicit allowlist (`fullName`, `headline`, `summary`, `additionalInformation`, `lookingForwardNext`, `updatedAt`) | 4 |
| Leak private admin/tracking fields (`recruiterName`, `notes`, `jobLink`, `customInstructions`, `headerFields`, `jobDescription`, `jobAnalysis`) from `resumes` | `ReadOnlyResumeService` projects an explicit allowlist (`id`, `title`, `company`, `model`, `document`, `invalid`, `assessment`, `jobDescriptionShort`, `createdAt`, `updatedAt`) | 10, 11 |
| Require LLM/auth/PII secrets or perform I/O on construction | `createReadServices` validates only `{ databaseUrl }` via Zod and builds a lazy `pg` Pool via `createDb` without connecting until first query | 1, 2 |
| Leave a hanging Postgres pool in short-lived scripts (prerender/CLI) | `close()` and `[Symbol.asyncDispose]()` call `closeDb(db)` idempotently and mark the handle closed | 3, 5 |
| Crash `resumes.list()` on a single invalid `structured` jsonb row | Reuse the shared resume row parser (`parseDocument` + `StoredOmissions.safeParse`), returning `{ document: null, invalid: true }` for invalid rows | 12 |

## External behavior

None - no third-party HTTP or external API is called; reads go only to the host's own Postgres database via `pg` and Drizzle.

## Shape

This reuses `createDb`/`closeDb` (`src/db/client.ts`), `ProfileRepository`, `CareerRepository`, `ResumeRepository`, `CareerLibrarySchema`, `renderItemsMarkdown`, `parseDocument`, and `DomainError`/`ConfigError`/`NotFoundError` instead of duplicating database access or validation. All projection, filtering, validation, and lifecycle rules live in `src/services/` (unit-tested with fake repos in `test/unit/` and DB-tested in `test/integration/` via `pnpm test`).

1. host calls `createReadServices({ databaseUrl })` -> `src/read-services.ts` (door 1) validates `databaseUrl` (throws `ConfigError(["databaseUrl"])` if blank/missing) and lazily creates `PooledDb` via `src/db/client.ts` (exists), returning `{ profile, career, resumes, close, [Symbol.asyncDispose] }`.
2. `reader.profile.get()` -> `src/services/read-only.service.ts` (new) checks closed state, calls `ProfileRepository` (exists), throws `NotFoundError` when null, projects `ReadOnlyProfile`.
3. `reader.career.library()` / `items(filter?)` / `markdown()` -> `src/services/read-only.service.ts` (new) checks closed state, calls `CareerRepository` (exists), parses with `src/services/career/item.ts` (exists), optionally filters by `kind`, or renders with `src/services/career/markdown.ts` (exists).
4. `reader.resumes.list()` / `get(id)` -> `src/services/read-only.service.ts` (new) checks closed state, calls `ResumeRepository` (exists) after UUID validation, parses `structured` and `omissions` via shared parser extracted from `src/services/resume.service.ts` (exists), projects `ReadOnlyResume`.
5. `reader.close()` / `await using` -> `src/read-services.ts` (door 1) calls `src/db/client.ts` (exists) to close the pool once idempotently and transitions the reader to `closed`.

```mermaid
sequenceDiagram
    participant Host as Embedded Host
    participant Factory as src/read-services.ts
    participant Db as src/db/client.ts
    participant Svc as src/services/read-only.service.ts
    participant ProfileRepo as ProfileRepository
    participant CareerRepo as CareerRepository
    participant CareerSchema as src/services/career/item.ts
    participant CareerMd as src/services/career/markdown.ts
    participant ResumeRepo as ResumeRepository
    participant ResumeParser as src/services/resume.service.ts
    Host->>Factory: 1. createReadServices({ databaseUrl })
    Factory->>Db: 1. createDb(databaseUrl) (lazy, no I/O)
    Factory-->>Host: 1. ReadServices handle
    Host->>Svc: 2. profile.get()
    Svc->>ProfileRepo: 2. find()
    ProfileRepo-->>Svc: 2. ProfileRow | null
    Svc-->>Host: 2. ReadOnlyProfile
    Host->>Svc: 3. career.library() / items() / markdown()
    Svc->>CareerRepo: 3. get()
    Svc->>CareerSchema: 3. parse CareerLibrarySchema
    Svc->>CareerMd: 3. renderItemsMarkdown()
    Svc-->>Host: 3. CareerLibrary / CareerItem[] / string
    Host->>Svc: 4. resumes.list() / get(id)
    Svc->>ResumeRepo: 4. list() / find(id)
    Svc->>ResumeParser: 4. parse structured + omissions
    Svc-->>Host: 4. ReadOnlyResume[] / ReadOnlyResume
    Host->>Factory: 5. close() / Symbol.asyncDispose
    Factory->>Db: 5. closeDb(db)
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | None - existing domain terms unchanged |
| stored data | Nothing to migrate - reads existing tables only |
| readers | Embedded host apps (e.g. `curriculum-lassis`) consume `createReadServices` from `curriculum-api` |
| shared code | Extract pure resume row parser helper (`parseResumeDocument` / `parseAssessment`) from `src/services/resume.service.ts` so `ResumeService` and `ReadOnlyResumeService` share one parser - callers (`grep -rn "ResumeService"`): `src/container.ts`, `src/services/tailor.service.ts`, `test/unit/resume.service.test.ts`, `test/integration/*`; `ResumeService` public signature and behaviour stay identical |

```mermaid
erDiagram
    PROFILE ||--o{ CAREER_LIBRARY : "owner"
    PROFILE ||--o{ TAILORED_RESUMES : "owner"
```

New: nothing - read only.

```mermaid
stateDiagram-v2
    [*] --> Open : createReadServices({ databaseUrl })
    Open --> Open : profile.get / career.* / resumes.*
    Open --> Closed : close() / Symbol.asyncDispose
    Closed --> Closed : close() (no-op)
```

## Surface

None - no HTTP route is added or changed; the exported TypeScript package API (`createReadServices` and its return/error contracts) is specified in `Landing` and `Criteria`.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Public npm package root export `createReadServices` and its TypeScript interfaces (`ReadServicesConfig`, `ReadServices`, `ReadOnlyProfile`, `ReadOnlyResume`, `CareerItem`, `CareerLibrary`, `Kind`, `ResumeDocument`, `ResumeItem`, `Assessment`) | Exported from `src/index.ts` (`package.json` `"."` entry): `export { createReadServices } from "./read-services.js"` plus `export type { ... }` | Subpath export (`curriculum-api/services`) rejected to keep one root entry point matching `createApp`, `migrate`, and `seed` (confirmed by user) |
| Explicit allowlist DTOs for `ReadOnlyProfile` and `ReadOnlyResume` | `ReadOnlyProfile` omits `id` and `*SystemPrompt`; `ReadOnlyResume` omits `recruiterName`, `notes`, `jobLink`, `customInstructions`, `headerFields`, `jobDescription`, `jobAnalysis` | Returning raw `ProfileRow` / full `Resume` rejected to prevent leaking internal LLM prompts and private admin/recruiter notes into host apps |

- Nothing else in this change is hard to reverse.

## Criteria

### S1: Factory lifecycle and Profile read service (P1)

A host can construct `createReadServices({ databaseUrl })` with no other secrets, read the sanitized `ReadOnlyProfile`, and close the pool cleanly.

**Acceptance Criteria**

1. WHEN a host calls `createReadServices({ databaseUrl })` with a non-empty `databaseUrl` THEN the system SHALL return a `ReadServices` object with `profile`, `career`, `resumes`, `close`, and `[Symbol.asyncDispose]` without opening a database connection or requiring any other config fields.
   - valid `DATABASE_URL` string → returns handle synchronously with 0 DB queries; `{}` or `{ databaseUrl: "" }` or `{ databaseUrl: "   " }` → throws `ConfigError` with `fields: ["databaseUrl"]`.
2. The `ReadServices` object and its sub-services SHALL expose only read methods and lifecycle cleanup (`close`, `[Symbol.asyncDispose]`), with no write methods, no `db` reference, and no access to `personal_info`, `mcp_tokens`, `recruiter_chats`, or `admin_login_attempts`.
3. WHEN a host calls `await reader.close()` (or exits an `await using reader = createReadServices(...)` block) THEN the system SHALL end the underlying `pg` pool once; calling `close()` a second time SHALL resolve without error.
4. WHEN a host calls `reader.profile.get()` on a seeded database THEN the system SHALL return `{ fullName, headline, summary, additionalInformation, lookingForwardNext, updatedAt }` and SHALL NOT include `id`, `publicSystemPrompt`, `recruiterSystemPrompt`, or `tailorSystemPrompt`.
   - Seeded profile row → object with exact 6 keys; unseeded DB (`find()` returns `null`) → throws `NotFoundError`.
5. IF a host calls any read method (`profile.get`, `career.*`, `resumes.*`) after `reader.close()` has been called THEN the system SHALL reject with an `Error` stating the reader is closed rather than querying a closed pool.

### S2: Career Library read service (P1)

A host can read the validated Career Library, filter items by one or more kinds, or read its rendered markdown in-process.

**Acceptance Criteria**

6. WHEN a host calls `reader.career.library()` THEN the system SHALL return the `CareerLibrary` (`{ version: 1, items }`) parsed through `CareerLibrarySchema`.
   - Empty library → `{ version: 1, items: [] }`; invalid stored jsonb → throws Zod validation error rather than returning unvalidated data.
7. WHEN a host calls `reader.career.items(filter?)` THEN the system SHALL return `CareerItem[]` in stored order, filtered by `filter.kind` when provided.
   - `items()` or `items({})` → all items; `items({ kind: "experience" })` → only `experience` items; `items({ kind: ["experience", "project"] })` → items matching either kind in stored order; `items({ kind: [] })` → `[]`.
8. WHEN a host calls `reader.career.markdown()` THEN the system SHALL return the markdown string produced by `renderItemsMarkdown(items)`, identical to `CareerService.markdown()`.
   - Empty library → `""`; populated library → same markdown output as `CareerService.markdown()`.

### S3: Tailored Resumes read service (P1)

A host can list and fetch sanitized Tailored Resumes with parsed documents and assessments, while keeping private tracking fields out and tolerating invalid stored documents.

**Acceptance Criteria**

9. WHEN a host calls `reader.resumes.list()` THEN the system SHALL return `ReadOnlyResume[]` in the same order as `ResumeRepository.list()` (newest first).
   - No resumes → `[]`; multiple resumes → ordered newest-first.
10. WHEN a host calls `reader.resumes.get(id)` with an existing resume UUID THEN the system SHALL return a `ReadOnlyResume` with exact keys `{ id, title, company, model, document, invalid, assessment, jobDescriptionShort, createdAt, updatedAt }`.
    - Valid existing UUID → sanitized object; non-UUID string (e.g. `"not-a-uuid"`) → throws `NotFoundError` without hitting DB; valid UUID not in DB → throws `NotFoundError`.
11. The `ReadOnlyResume` objects returned by `resumes.list()` and `resumes.get(id)` SHALL NOT include `recruiterName`, `notes`, `jobLink`, `customInstructions`, `headerFields`, `jobDescription`, or `jobAnalysis`.
12. IF a stored resume has invalid `structured` jsonb THEN `resumes.list()` and `resumes.get(id)` SHALL NOT throw, and SHALL return that resume with `document: null` and `invalid: true` (and `document: null, invalid: false` when `structured` is `null`).
13. The system SHALL preserve all existing `ResumeService` behavior and pass `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`, with `dist/index.d.ts` exporting `createReadServices` and its public types.

## Out of scope

| Excluded | Why |
| --- | --- |
| Sharing a pool between `createApp` and `createReadServices` | `createDb` uses a small pool (max 5) and build/prerender callers run standalone without `createApp`; can be added later without breaking `createReadServices` |
| Reading `personal_info` (public contact links) via `createReadServices` | `personal_info` is encrypted with `PII_ENCRYPTION_KEY`; keeping PII out of the read-only client preserves zero-secret construction and zero-PII guarantees |
| Exposing write methods or admin/recruiter/MCP services | Request explicitly scopes this export to read-only services for career-library, profile, and tailored resumes |
| Building the `/timeline` page in `curriculum-lassis` | Next feature after this `curriculum-api` service export ships |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Package export path | Root export (`curriculum-api`) via `src/index.ts` | Matches `createApp`, `migrate`, `seed` | y |
| `profile` fields returned | Omit `id` and `*SystemPrompt` columns | Prevents internal prompts from leaking into host pages | y |
| `career` methods exposed | `library()`, `items(filter?)`, `markdown()` | Covers full library, filtered views (e.g. work timeline), and markdown | y |
| `resumes` fields returned | Sanitized `ReadOnlyResume` omitting admin/tracking fields | Prevents recruiter names, notes, and full JDs from leaking into host pages | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1–Q5 (factory shape & root export, sanitized `profile`, `career` methods, sanitized `resumes`, and `Must never` list): "all recommended" - criteria 1–13, Assumptions, Must never.
- Initial scope decision: "let's spec lean a service layer export in curriculum-api first. because we need to export carrer-library, profile and tailord resumes as read only services. does not make sense to call a http service if you running the app embedded" - Problem, Surface, criteria 1–13.

## Differences from the source

None - no visual capture or external spec; the plan matches the user's request verbatim.

## Sources

- User request in conversation - binding - scopes read-only service layer export in `curriculum-api` for career-library, profile, and tailored resumes.
