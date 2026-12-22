# Service-layer transactions via `TransactionRunner`

Services (`src/services/` and `src/security/`) own all database transaction boundaries through an explicit Unit-of-Work `TransactionRunner<R>` interface (`src/repositories/transaction.ts`). Repositories (`src/repositories/`) expose only single-statement query, row-lock (`SELECT ... FOR UPDATE`), and write primitives and never open transactions themselves.

## Considered Options

- **Keep `db.transaction` inside repositories**: leaks business rules and state-transition logic into repositories, prevents services from composing multi-repository work atomically, and leaves multi-step service operations running read-then-write sequences outside any transaction.
- **`AsyncLocalStorage` ambient transaction context**: hides transaction boundaries in implicit Node async state and risks leaking a transaction across unawaited work.
- **Optional `tx?` parameter on repository methods**: callers inside a transaction callback can silently omit `tx` and execute queries on the outer pool, risking partial writes and self-deadlock on `POOL_MAX = 5`.

## Consequences

- `createTransactionRunner(db, bind)` in `src/db/transaction.ts` implements `TransactionRunner<R>` over `db.transaction` and is wired once per service in `src/container.ts`.
- Callbacks passed to `tx.run(async (repos) => ...)` must only perform validation, pure transforms, and queries on the yielded `repos.*`. Outer-pool reads (`personalInfo`, `profile`, `career`, `settings`) are preloaded before opening the transaction, and LLM calls or slow external I/O never run inside a transaction (protecting `POOL_MAX = 5` established in [0003](0003-node-postgres-driver.md)).
- Single-statement writes remain valid without an explicit transaction because Postgres executes them atomically.
- Unit tests inject `fakeTransactionRunner(repos)` from `test/support/transaction.fake.ts`; Postgres integration tests verify real ACID rollback and `FOR UPDATE` serialization.
- `scripts/check-architecture.ts` (run by `pnpm lint`) fails if any file in `src/repositories/` contains `.transaction(` or if any file in `src/services/` or `src/security/` imports from `src/db/`.
