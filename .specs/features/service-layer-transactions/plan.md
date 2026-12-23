# Service-Layer Transactions

**Approved**: 2026-12-22 - user: "approved, implement in a new context window using helium model, with medium effort and a new worktree based on main"
**Settled mid-build:** none
**Review:** pending
**Fix pass:** pending
**Break the plan:** round 1 - critical: 0, high: 2 - (1) preloaded outer-pool reads before `tx.run` in `CareerService.write` and `ResumeService.updateFromAgent` (`Must never` #3, S2-1, S3-3) to prevent `POOL_MAX=5` self-deadlock; (2) added `pg_advisory_xact_lock` in `McpTokenService.generate` (S1-1) so concurrent regenerations serialize and leave at most one token row

## Problem

Today, database transactions are opened inside four repository classes (`ApplicationRepository`, `CareerRepository`, `McpTokenRepository`, `ResumeRepository`) instead of the service layer. Because repositories own transaction boundaries, business rules and orchestration leak into repositories (such as status reordering in `ApplicationRepository.swapActiveStatuses`, archive-state checks in `ApplicationRepository.archiveStatus`/`unarchiveStatus`, and callback-driven read-modify-write in `CareerRepository.update` and `ResumeRepository.change`), services cannot compose multi-repository operations atomically, and several multi-step service operations (`ApplicationService.renameStatus`, `ApplicationService.archiveStatus`, `ResumeService.updateFromAgent`) run read-then-write sequences outside any transaction.

Evidence: `grep -rn "transaction" src/` shows `db.transaction` called only in `src/repositories/{application,career,mcp-token,resume}.repository.ts` (8 call sites), while `src/services/` and `src/security/` have no transaction runner.

When this ships, services own every transaction boundary through a typed Unit-of-Work `TransactionRunner`, repositories contain only single-responsibility query/lock primitives with no `.transaction(` calls, multi-step service writes are atomic with row-level or advisory locking where needed, and `pnpm lint` (`scripts/check-architecture.ts`) prevents repository-owned transactions or direct `src/db/` imports in services from returning.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| Partial writes left behind when a multi-step service write fails midway | Every multi-step write runs inside `TransactionRunner.run(...)` backed by `db.transaction(...)`; any thrown error rolls back the whole transaction | S1-1, S1-2, S2-1, S3-1, S3-2, S3-3, S4-1, S4-2, S4-3, S4-4, S4-5 |
| Lost updates under concurrent writes to Career Library, Resume documents, Application Statuses, or MCP token regeneration | Transactions acquire row locks (`SELECT ... FOR UPDATE`) or transaction-scoped advisory lock (`pg_advisory_xact_lock` for `mcp_tokens`) before mutating | S1-1, S2-2, S3-2, S3-3, S4-2, S4-3, S4-4, S4-5 |
| LLM calls, slow external I/O, or outer-pool DB queries executed inside an open DB transaction (exhausting or self-deadlocking `POOL_MAX = 5`) | `TransactionRunner.run(...)` callbacks only perform validation, pure transforms, and queries on the yielded `repos.*`; services preload outer-pool dependencies (`personalInfo`, `profile`, `career`, `settings`) before calling `tx.run(...)`, and `LlmService`/`TailorService` never wrap model calls in a transaction | S2-1, S3-1, S3-2, S3-3 |
| Repository-owned transactions creeping back or Drizzle/`src/db/` leaking into services | `scripts/check-architecture.ts` (run by `pnpm lint`) fails if any file in `src/repositories/` contains `.transaction(` or any file in `src/services/` or `src/security/` imports `src/db/` | S5-1, S5-2 |

## External behavior

None - no third-party service is touched; all changes are internal to Postgres (`drizzle-orm/node-postgres`, ADR 0003) and local architecture checks.

## Shape

This reuses the existing Drizzle `Db` (`PgDatabase<PgQueryResultHKT>`) and repository constructor pattern (`new XRepository(tx)`), introducing one generic `TransactionRunner<R>` interface instead of duplicating transaction wrappers per repository. All orchestration, validation, sorting/reordering, and state-transition rules run in `McpTokenService`, `CareerService`, `ResumeService`, and `ApplicationService` (`src/services/` and `src/security/`), where both unit tests (with fake repos + fake runner) and Postgres integration tests cover them.

1. At startup, `src/container.ts` (exists) builds one `TransactionRunner` via `src/db/transaction.ts` (new) and injects it into `Service` (exists).
2. Request enters `Service` (exists) - validates inputs and preloads any outer-pool prerequisites (`personalInfo`, `profile`, `career`, `settings`) before opening a transaction (no LLM calls or outer-pool reads inside tx).
3. `Service` calls `this.tx.run(async (repos) => ...)` on `TransactionRunner` (door 1, `src/repositories/transaction.ts`) - implemented by `src/db/transaction.ts` (new), which runs `db.transaction` on `src/db/client.ts` (exists) and binds transaction-scoped `Repository` instances to `txDb`.
4. Inside the callback, `Service` invokes single-responsibility lock/read/write methods on the yielded `Repository` (`repos.*`, exists, refactored) - all business rules and domain errors run in `Service`.
5. On normal return, Postgres commits and `Service` returns its domain result; on any thrown error, Postgres rolls back all writes in the transaction and propagates the error.

```mermaid
sequenceDiagram
    participant C as src/container.ts
    participant S as Service
    participant TR as TransactionRunner
    participant DB as src/db/transaction.ts + src/db/client.ts
    participant R as Repository
    C->>S: 1. inject TransactionRunner
    S->>S: 2. validate & preload outer-pool reads
    S->>TR: 3. tx.run(async (repos) => ...)
    TR->>DB: 3. db.transaction(txDb => bindRepos(txDb))
    DB->>R: 3. bindRepos(txDb)
    S->>R: 4. lock / read / write queries
    R-->>S: 4. rows
    DB-->>S: 5. commit & return (or rollback on throw)
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | None - domain terms and HTTP/API behavior stay identical |
| stored data | Nothing to migrate - no schema or column changes |
| readers | None - stored shapes are unchanged |
| shared code | `McpTokenRepo` (`replace` removed; `lockForReplace`/`delete`/`insert` used inside tx) - callers (`grep -rn "McpTokenRepository\|\.replace("`): `src/security/mcp-token.ts`, `src/container.ts`, `test/support/mcp-token.fake.ts`, `test/unit/security/mcp-token.test.ts`, `test/integration/repositories/mcp-token.repository.test.ts` (covered by S1). `CareerRepo` (`update(fn)` replaced by `ensureRow`, `getForUpdate`, `save`) - callers (`grep -rn "CareerRepository\|careerRepo"`): `src/services/career.service.ts`, `src/container.ts`, `src/read-services.ts`, `test/support/career.ts`, `test/support/career-service.ts`, `test/support/resumes.ts`, `test/support/public-chat.ts`, `test/support/recruiter-chat.ts`, `test/unit/admin/profile.test.tsx`, `test/integration/repositories/career.repository.test.ts` (covered by S2). `ResumeRepo` (`insertWith` and `change` removed; `findForUpdate` added) - callers (`grep -rn "insertWith\|\.change(\|ResumeRepository"`): `src/services/resume.service.ts`, `src/container.ts`, `src/read-services.ts`, `test/support/resume.fake.ts`, `test/support/resumes.ts`, `test/unit/services/read-only.service.test.ts`, `test/integration/repositories/resume.repository.test.ts`, `test/integration/services/read-services.test.ts`, `test/integration/routes/{resumes,recruiter-chat,application-statuses,application-timeline}.test.ts` (covered by S3). `ApplicationRepo` (`insertStatus`, `swapActiveStatuses`, `archiveStatus`, `unarchiveStatus` replaced by primitive query/lock/write methods) - callers (`grep -rn "ApplicationRepository\|ApplicationService"`): `src/services/application.service.ts`, `src/container.ts`, `test/support/application.fake.ts`, `test/support/resumes.ts`, `test/unit/services/application.service.test.ts`, `test/unit/admin/{settings,timezone-display,toast}.test.*`, `test/integration/routes/{application-statuses,application-timeline}.test.ts` (covered by S4). |

```mermaid
erDiagram
    CAREER_LIBRARY ||--o{ CAREER_LIBRARY : "singleton id=1"
    MCP_TOKENS ||--o{ MCP_TOKENS : "at most one row"
    TAILORED_RESUMES ||--o{ APPLICATION_UPDATES : "has"
    APPLICATION_STATUSES ||--o{ APPLICATION_UPDATES : "categorizes"
```

New: nothing - schema unchanged. One-way constraints: none added to DB.

States: none - no entity state machine changes; `application_statuses` active/archived transitions remain the same, now executed inside service transactions.

## Surface

None - nothing consumed outside changes (no HTTP routes, CLI flags, or public package exports in `src/index.ts` change signature).

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| Service-layer Unit of Work (`TransactionRunner<R>`) | `export interface TransactionRunner<R> { run<T>(fn: (repos: R) => Promise<T>): Promise<T>; }` in `src/repositories/transaction.ts`, implemented by `createTransactionRunner(db, bind)` in `src/db/transaction.ts` and wired once in `src/container.ts` | (1) `AsyncLocalStorage` ambient context — rejected because it hides transaction boundaries in implicit Node async state and risks accidental transaction leakage across unawaited work. (2) Optional `tx?` parameter on every repository method — rejected because callers can silently omit `tx` inside a transaction callback, running queries outside the transaction. |
| Architecture lint boundary for transactions | `scripts/check-architecture.ts` forbids `.transaction(` in `src/repositories/**` and forbids `src/services/**` and `src/security/**` from importing `src/db/**` | Convention-only without lint — rejected because future contributors or agents can reintroduce repo-level transactions or direct Drizzle imports in services unnoticed. |

- Nothing else in this change is hard to reverse

## Criteria

### S1: TransactionRunner foundation and McpTokenService (P1)

`TransactionRunner<R>` is introduced, wired in `container.ts`, and `McpTokenService.generate` owns its advisory-locked delete+insert transaction while `McpTokenRepository` exposes only single-statement primitives.

**Acceptance Criteria**

1. WHEN `McpTokenService.generate()` runs THEN the system SHALL acquire a transaction-scoped advisory lock (`pg_advisory_xact_lock`), delete existing token rows, and insert the new hash inside a single `TransactionRunner.run` transaction so at most one token row exists after commit — including under concurrent `generate()` calls
   - existing token present → old hash deleted and new hash stored; no prior token → new hash stored; two concurrent `generate()` calls → serialized so exactly one row exists after both commit
2. IF the insert step fails during `McpTokenService.generate()` THEN the transaction SHALL roll back so the previous token row remains intact in Postgres
   - failing insert after delete → previous token hash still verifies
3. The `McpTokenRepository` SHALL contain no `.transaction(` call and `McpTokenService` SHALL NOT import `src/db/`

### S2: CareerService transactions (P1)

`CareerService.write` preloads PII/profile dependencies before the transaction, then owns the transaction and `FOR UPDATE` row lock for Career Library mutations (`add`, `edit`, `move`, `remove`, `saveMarkdown`), while `CareerRepository` exposes only single-statement primitives (`get`, `ensureRow`, `getForUpdate`, `save`).

**Acceptance Criteria**

1. WHEN `CareerService` executes `add`, `edit`, `move`, `remove`, or `saveMarkdown` THEN the system SHALL preload `personalInfo` and `profile` outside the transaction, then run `ensureRow`, `getForUpdate`, validation/PII guard, and `save` inside a single `TransactionRunner.run` transaction with no LLM calls or outer-pool DB queries inside the transaction
   - valid add/edit/move/remove/saveMarkdown → persisted atomically; PII or full-name violation or invalid schema or missing item → throws `ValidationError`/`NotFoundError` and rolls back with stored library unchanged
2. WHEN two concurrent `CareerService.add` calls (or 5+ concurrent writes matching `POOL_MAX = 5`) execute against Postgres THEN `getForUpdate` inside the service transaction SHALL serialize them without pool self-deadlock or lost updates
   - two concurrent `add` calls → both items present in `career.library()`; 5 concurrent `add` calls → all 5 items persisted without connection timeout
3. The `CareerRepository` SHALL contain no `.transaction(` call and `CareerService` SHALL NOT import `src/db/`

### S3: ResumeService transactions (P1)

`ResumeService` owns the transactions for `createFromAgent`, `changeDocument`, and `updateFromAgent`, while `ResumeRepository` removes `insertWith` and `change` and exposes `findForUpdate`.

**Acceptance Criteria**

1. WHEN `ResumeService.createFromAgent` runs THEN the system SHALL preload all validation inputs outside the transaction, then insert the resume row and apply the generated document/assessment/analysis patch inside a single `TransactionRunner.run` transaction
   - valid payload → row persisted with all patched fields; DB error on patch step → transaction rolls back and no orphan resume row exists in Postgres
2. WHEN `ResumeService.changeDocument` runs (via item/headline/summary/markdown edits) THEN the system SHALL preload `personalInfo` and `profile` outside the transaction, then lock the resume row via `findForUpdate`, validate and PII-guard the mutated document, and persist via `update` inside one `TransactionRunner.run` transaction
   - two concurrent document edits on the same resume → serialized by `FOR UPDATE` without lost updates; validation/PII error → rolled back, stored document unchanged; missing or non-UUID id → `NotFoundError`
3. WHEN `ResumeService.updateFromAgent` runs THEN the system SHALL preload `personalInfo`, `profile`, `checkedLibrary`, and `settings` outside the transaction, then lock the resume row via `findForUpdate`, validate assessment/analysis/answers against the locked row, and persist via `update` inside one `TransactionRunner.run` transaction with no LLM calls or outer-pool DB queries inside the transaction
   - valid patch → updated atomically; invalid patch or PII → `ValidationError` and row unchanged; concurrent `updateFromAgent` and `changeDocument` → serialized without lost updates
4. The `ResumeRepository` SHALL contain no `.transaction(` call and `ResumeService` SHALL NOT import `src/db/`

### S4: ApplicationService transactions (P1)

`ApplicationService` owns the transactions and business logic for `addStatus`, `renameStatus`, `moveStatus`, `archiveStatus`, and `unarchiveStatus`, while `ApplicationRepository` exposes only single-responsibility query/lock/write primitives.

**Acceptance Criteria**

1. WHEN `ApplicationService.addStatus` runs THEN the system SHALL check uniqueness, read `maxActiveSortOrder`, and insert the new status at `max + 1` inside one `TransactionRunner.run` transaction
   - duplicate name (case-insensitive) or DB `23505` unique violation → `ValidationError` on `name` ("already exists") and transaction rolled back; valid name → appended at `max + 1`
2. WHEN `ApplicationService.moveStatus` runs THEN the system SHALL lock active statuses via `listActiveStatusesForUpdate`, check existence/archived state, compute the swapped order in `ApplicationService`, and persist updated `sortOrder` values inside one `TransactionRunner.run` transaction
   - active status moved up/down → swaps with neighbor and renumbers `0..n-1`; already at boundary → no-op; archived status → `ValidationError` ("cannot reorder an archived status"); missing id → `NotFoundError`
3. WHEN `ApplicationService.unarchiveStatus` runs THEN the system SHALL lock the status via `findStatusForUpdate`, and if archived, read `maxActiveSortOrder` and clear `archivedAt` with `sortOrder = max + 1` inside one `TransactionRunner.run` transaction
   - archived status → becomes active at end of list; already active status → unchanged; missing id → `NotFoundError`
4. WHEN `ApplicationService.renameStatus` runs THEN the system SHALL lock the status via `findStatusForUpdate`, validate name uniqueness, and update the name inside one `TransactionRunner.run` transaction
   - missing id → `NotFoundError`; duplicate name (other id) → `ValidationError`; same id different casing → updated atomically
5. WHEN `ApplicationService.archiveStatus` runs THEN the system SHALL lock the status via `findStatusForUpdate` and set `archivedAt` if not already archived inside one `TransactionRunner.run` transaction
   - active status → `archivedAt` set; already archived status → original `archivedAt` preserved; missing id → `NotFoundError`
6. The `ApplicationRepository` SHALL contain no `.transaction(` call and `ApplicationService` SHALL NOT import `src/db/`

### S5: Architecture lint enforcement and ADR (P1)

`scripts/check-architecture.ts` enforces service-layer transaction ownership, tests verify the new lint rules, and `docs/adr/0005-service-layer-transactions.md` documents the decision.

**Acceptance Criteria**

1. IF any file under `src/repositories/` contains `.transaction(` THEN `checkArchitecture(root)` SHALL report a violation naming that file
   - repo calling `this.db.transaction(...)` → violation reported; repo with plain queries → no violation
2. IF any file under `src/services/` or `src/security/` imports from `src/db/` THEN `checkArchitecture(root)` SHALL report a violation naming that file
   - `src/services/foo.ts` importing `../db/client.js` → violation reported; `src/services/foo.ts` importing `../repositories/transaction.js` → no violation
3. WHEN `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` run on the repository THEN all four SHALL exit 0, and `docs/adr/0005-service-layer-transactions.md` SHALL document the Unit-of-Work pattern and rules

## Out of scope

| Excluded | Why |
| --- | --- |
| Wrapping LLM-calling flows (`TailorService`, `PublicChatService`, `RecruiterChatService.ask`, `ResumeService.generate`) in DB transactions | Violates Must-Never #3: holding a pooled `pg` connection across OpenRouter network/stream I/O risks exhausting `POOL_MAX = 5` |
| Wrapping single-statement atomic operations (`RecruiterChatService.update`, `ProfileService.update`, `SettingsService.set`, `AdminAuthService.login`) | Single SQL statements are already atomic in Postgres (ADR 0003); `AdminAuthService.login` also runs bcrypt + 500ms sleep |
| Changing `ApplicationService` timeline methods (`add`, `update`, `remove`) | Single-table timeline writes after FK checks; not read-modify-write state transitions like status management |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Unit test fakes for `TransactionRunner` | A shared `test/support/transaction.fake.ts` helper `fakeTransactionRunner(repos)` executes `fn(repos)` directly, while real Postgres ACID rollback, `FOR UPDATE`, and advisory locking are verified in integration tests | Keeps unit tests fast and dependency-free while Postgres integration tests prove real concurrency and rollback guarantees | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 Transaction pattern in services: "(Recommended) Unit of Work / TransactionRunner yielding transaction-scoped repos — explicit, impossible to miss tx, easy to fake in unit tests, keeps Drizzle out of services" - criteria S1-1, S2-1, S3-1, S4-1, AD-005
- Q2 Scope of operations: "Migrate the 4 existing flows and also audit/wrap other multi-step service operations (e.g. renameStatus, archiveStatus, updateFromAgent)" - criteria S1-1, S2-1, S3-3, S4-4, S4-5, Out of scope
- Q3 Architecture lint enforcement: "(Recommended) Forbid .transaction( in src/repositories/ and forbid src/services/ & src/security/ from importing src/db/" - criteria S5-1, S5-2, AD-005
- Q4 What must never happen: "(Recommended) All 4: (1) no partial writes on failure, (2) keep FOR UPDATE locking against concurrent lost updates, (3) no LLM or external I/O inside a transaction (protects the 5-conn pool), (4) no repo-owned transactions or Drizzle imports in services" - criteria S1-1, S1-2, S2-1, S2-2, S3-1, S3-2, S3-3, S4-1, S5-1, S5-2
- Q5 Assumption 1 (fakeTransactionRunner in unit tests + real ACID rollback/locking in Postgres integration tests): "approved, implement in a new context window using helium model, with medium effort and a new worktree based on main" - Assumptions

## Differences from the source

None - no visual capture or external design source.

## Sources

- User request in conversation: "that is wrong.. they should be handled at service layer."
- [docs/adr/0003-node-postgres-driver.md](../../../docs/adr/0003-node-postgres-driver.md) - existing ADR establishing `drizzle-orm/node-postgres` with `POOL_MAX = 5` and generic `PgDatabase` repositories
