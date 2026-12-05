# MCP Server Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/mcp-server/design.md`
**Status**: Approved
**Approved**: 2026-12-05 - user: "Approve both"
**Build**: `pnpm build; pnpm typecheck; pnpm lint`
**Run unit**: `pnpm vitest run --project unit --reporter=verbose test/unit/security/mcp-token.test.ts test/unit/services/tailor/agent.test.ts test/unit/services/tailor/agent-analysis.test.ts test/unit/services/resume.agent.test.ts test/unit/check-architecture.test.ts`
**Run int**: `pnpm vitest run --project integration --reporter=verbose test/integration/repositories/mcp-token.repository.test.ts test/integration/routes/mcp.test.ts test/integration/routes/mcp-bundle.test.ts test/integration/admin/mcp.test.ts`

Test names are contracts: each check's proof line is the `describe > it` its test prints. Integration tests run on the Testcontainers Postgres (AD-013, Docker required). Use `rtk proxy pnpm vitest ...` for raw output. Branch: `feat/mcp-server`. The migration (T1) is a schema change serialized on `main` (AD-003).

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CLAUDE.md` (test commands, Testcontainers, mock LLM), `vitest.config.ts` (unit / integration projects), no coverage threshold - strong defaults applied.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Security service (`src/security/`) | unit | All branches; 1:1 to MCP-05..08 | `test/unit/security/*.test.ts` | `pnpm test:unit` |
| Domain service / tailor (`src/services/`) | unit | All branches; 1:1 to MCP-16..24, MCP-30..32, MCP-34..40; every edge case | `test/unit/services/**/*.test.ts` (fakes in `test/support/*.fake.ts`) | `pnpm test:unit` |
| Repository | integration | Key query paths: replace, get, delete, touch | `test/integration/repositories/*.test.ts` | `pnpm test:int` |
| Route `/mcp` + MCP tools | integration | Every tool: happy + error paths; auth; edge cases | `test/integration/routes/mcp.test.ts` | `pnpm test:int` |
| Admin page | integration | Every control and state | `test/integration/admin/mcp.test.ts` | `pnpm test:int` |
| Architecture rule | unit | New `src/mcp/` rule | `test/unit/check-architecture.test.ts` | `pnpm test:unit` |
| Schema / migration / docs | none | build gate only | - | build gate only |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit tests only | `pnpm test:unit` |
| Full | After tasks with integration tests | `pnpm test:unit && pnpm test:int` |
| Build | After phase completion or schema/docs-only tasks | `pnpm lint && pnpm typecheck && pnpm build && pnpm test` |

---

## Execution Plan

Phases are ordered and run sequentially - each phase completes before the next begins, and tasks within a phase execute in order.

### Phase 1: Token storage and auth

```
T1 → T2 → T3
```

### Phase 2: Resume rules for agent writes

```
T4 → T5 → T6 → T7
```

### Phase 3: MCP endpoint

```
T8 → T9 → T10
```

### Phase 4: Admin page and docs

```
T11 → T12 → T13
```

---

## Task Breakdown

### T1: Add the mcp_tokens table and migration

**What**: `mcpTokens` table in `curriculum_api` (id, token_hash, created_at, last_used_at) and its migration from `pnpm db:generate`.
**Where**: `src/db/schema.ts`
**Depends on**: None
**Reuses**: `adminLoginAttempts` table style
**Requirement**: MCP-01

**Done when**:

- [x] `drizzle/0011_*.sql` creates `curriculum_api.mcp_tokens`; nothing in `public`
- [x] Build gate passes

**Tests**: none
**Gate**: build

**Commit**: `feat(db): add the mcp_tokens table`

---

### T2: McpTokenRepository

**What**: `get`, `replace(hash)` (delete all + insert in one transaction), `delete`, `touch(hash)`.
**Where**: `src/repositories/mcp-token.repository.ts`
**Depends on**: T1
**Reuses**: `settings.repository.ts` style
**Requirement**: MCP-01, MCP-02, MCP-03, MCP-05

**Done when**:

- [x] `replace` twice leaves one row with the second hash
- [x] `touch` sets `last_used_at` only for a matching hash
- [x] Full gate passes; 4+ new integration tests

**Tests**: integration
**Gate**: full

**Commit**: `feat(mcp): store the MCP token hash`

---

### T3: McpTokenService and container wiring

**What**: `generate`, `status`, `revoke`, `verify(header)` with SHA-256 and constant-time compare; `mcpToken` in `Services`.
**Where**: `src/security/mcp-token.ts`
**Depends on**: T2
**Reuses**: Web Crypto as in `src/security/ip.ts`; `test/support/*.fake.ts` pattern for a fake repo
**Requirement**: MCP-01..MCP-08

**Done when**:

- [x] `container.ts` builds it (one-line wiring, covered by `container.test.ts`)
- [x] Unit tests for every branch of `verify` (no header, non-Bearer, mismatch, no stored token, match touches)
- [x] Quick gate passes; 8+ new unit tests

**Tests**: unit
**Gate**: quick

**Commit**: `feat(mcp): generate, revoke and verify the MCP token`

---

### T4: agentDocument - tailor rules for an agent's document

**What**: Pure `agentDocument(library, tailored, { earlyCareer, assessment? })` using an identity ids map, `assemble`, `markEarlyCareer`, and `checkAssessment` only when an assessment is given.
**Where**: `src/services/tailor/agent.ts`
**Depends on**: None (phase order: after Phase 1)
**Reuses**: `assemble.ts`, `finish.ts` (`markEarlyCareer`), `assessment.ts`
**Requirement**: MCP-16, MCP-17, MCP-18, MCP-19, MCP-23

**Done when**:

- [x] Unknown id, failed assembly and failed assessment each return `{ ok: false, reason }`
- [x] Title, organisation, dates and stack come from the library whatever the input says
- [x] Quick gate passes; 7+ new unit tests

**Tests**: unit
**Gate**: quick

**Commit**: `feat(tailor): assemble an agent's tailored document under the tailor rules`

---

### T5: agentAnalysis - Job Analysis and Confirmed Facts from an agent

**What**: Pure `agentAnalysis(library, { analysis?, answers?, stored? }, guards)` that runs `checkAnalysis` with an identity ids map, then `checkAnswers` against the given or stored questions, and the full-name / Personal Info guard over every analysis string; returns the `StoredAnalysis` to write or a reason.
**Where**: `src/services/tailor/agent.ts` (modify)
**Depends on**: T4
**Reuses**: `src/services/tailor/{analysis,answers}.ts`, `findPii`
**Requirement**: MCP-34, MCP-35, MCP-36, MCP-37, MCP-38, MCP-39, MCP-40

**Done when**:

- [x] Unknown evidence id, failed check, bad answer, answers with no analysis and personal data each return a reason or throw the admin's `ValidationError`
- [x] A new analysis with no answers stores `facts: []`
- [x] Quick gate passes; 8+ new unit tests

**Tests**: unit
**Gate**: quick

**Commit**: `feat(tailor): accept an agent's job analysis and confirmed facts`

---

### T6: ResumeService.createFromAgent

**What**: Validate title, Job Description, tracking, Short Job Description, PII and full name, assemble via `agentDocument`, then `agentAnalysis` when an analysis or answers are given, then insert the row, its document and its Job Analysis in one repository call; model `mcp:<client>`; header fields all.
**Where**: `src/services/resume.service.ts` (modify; repo `insertWith` added in `src/repositories/resume.repository.ts` and the fake)
**Depends on**: T5
**Reuses**: `create`, `checkTracking`, `checkShortJobDescription`, `checkedLibrary`, `containsFullName`, `findPii`
**Requirement**: MCP-16, MCP-20, MCP-21, MCP-22, MCP-23, MCP-24, MCP-25, MCP-26, MCP-33 (empty library), MCP-34, MCP-36

**Done when**:

- [x] Every rejection stores nothing (fake repo has no row)
- [x] Quick gate passes; 10+ new unit tests

**Tests**: unit
**Gate**: quick

**Commit**: `feat(resumes): create a resume from an agent's tailored document`

---

### T7: ResumeService.updateFromAgent

**What**: Validate every given field first, then one `update`; a document goes through `agentDocument`, an analysis or answers through `agentAnalysis` (answers alone are checked against the stored analysis); model set when a document is given.
**Where**: `src/services/resume.service.ts` (modify)
**Depends on**: T6
**Reuses**: T6 validation helpers
**Requirement**: MCP-29, MCP-30, MCP-31, MCP-32, MCP-38, MCP-39

**Done when**:

- [x] Fields not given keep their stored values
- [x] One invalid field leaves the whole resume unchanged
- [x] Quick gate passes; 6+ new unit tests

**Tests**: unit
**Gate**: quick

**Commit**: `feat(resumes): update a resume from an agent`

---

### T8: /mcp route with auth and the library tools

**What**: Add `@modelcontextprotocol/sdk@1.32.2`; `src/routes/mcp.ts` (405 for non-POST, 401 + `WWW-Authenticate`, stateless JSON transport); `buildMcpServer` with `get_career_library` and `save_career_library`; mounted in `app.ts`.
**Where**: `src/routes/mcp.ts` (+ `src/mcp/server.ts`, `src/mcp/tools/library.ts`, one line in `src/app.ts`)
**Depends on**: None (phase order: needs T3 and T7 from Phases 1-2)
**Reuses**: `CareerService.markdown/saveMarkdown/library`, `ProfileService.get`, `test/support/test-app.ts`, `test/support/career.ts`
**Requirement**: MCP-05, MCP-06, MCP-07, MCP-10, MCP-11, MCP-12, MCP-13, MCP-14, MCP-15, MCP-33

**Done when**:

- [x] Integration tests drive JSON-RPC over `app.request("/mcp")` with a generated token
- [x] Full gate passes; 12+ new integration tests

**Tests**: integration
**Gate**: full

**Commit**: `feat(mcp): serve the career library over MCP`

---

### T9: Resume tools

**What**: `list_resumes`, `get_resume`, `create_resume`, `update_resume` in `src/mcp/tools/resumes.ts`; client name from `initialize` feeds the model value; `job_analysis` and `answers` inputs; `get_resume` returns the Job Analysis, Confirmed Facts and Keyword Coverage (`TailorService.coverage`); `DomainError` → tool error.
**Where**: `src/mcp/tools/resumes.ts`
**Depends on**: T8
**Reuses**: T6, T7, `ResumeService.list/get`
**Requirement**: MCP-09, MCP-16, MCP-20, MCP-25, MCP-27, MCP-28, MCP-29, MCP-30, MCP-31, MCP-34, MCP-41

**Done when**:

- [x] `tools/list` returns exactly the six tools with descriptions and input schemas
- [x] Full gate passes; 10+ new integration tests

**Tests**: integration
**Gate**: full

**Commit**: `feat(mcp): create and update tailored resumes over MCP`

---

### T10: Architecture rule for src/mcp

**What**: `scripts/check-architecture.ts` fails when `src/mcp/**` imports `db/` or `repositories/`.
**Where**: `scripts/check-architecture.ts`
**Depends on**: T9
**Reuses**: existing routes rule
**Requirement**: MCP-10

**Done when**:

- [x] Unit test feeds a violating import and sees the failure
- [x] Quick gate passes; 1+ new unit test

**Tests**: unit
**Gate**: quick

**Commit**: `build(lint): keep src/mcp off db and repositories`

---

### T11: Admin MCP access page

**What**: `GET /admin/mcp`, `POST /admin/mcp/token`, `POST /admin/mcp/token/revoke`; no-token and active states; token shown once with the Claude Code command and Gemini CLI snippet; `hx-confirm` on regenerate and revoke; nav link.
**Where**: `src/admin/mcp/routes.ts` (+ `src/admin/mcp/view.tsx`, nav link in `src/admin/layout.tsx`, mount in `src/admin/index.tsx`)
**Depends on**: None (phase order: needs T3 from Phase 1)
**Reuses**: `src/admin/settings/{routes.ts,view.tsx}`, `test/support/html.ts`
**Requirement**: MCP-01, MCP-02, MCP-03, MCP-04

**Done when**:

- [x] Integration tests cover each control and state, and that the token never appears on a later GET
- [x] Browser walk: generate, copy, revoke at 1280 px
- [x] Full gate passes; 6+ new integration tests

**Tests**: integration
**Gate**: full

**Commit**: `feat(admin): add the MCP access page`

---

### T12: Glossary and README

**What**: GLOSSARY terms **MCP Token** and **MCP Server**; README section on connecting Claude Code and Gemini CLI.
**Where**: `README.md` (+ `GLOSSARY.md`)
**Depends on**: T11
**Reuses**: existing README env/setup sections
**Requirement**: MCP-01

**Done when**:

- [x] Build gate passes

**Tests**: none
**Gate**: build

**Commit**: `docs(mcp): document connecting an agent over MCP`

### T13: Setup snippets on every visit

**What**: While a token exists, `/admin/mcp` shows the Claude Code command and Gemini snippet with the literal `<your token>` and the `/mcp` URL on every GET; the real token still appears only in the Generate response.
**Where**: `src/admin/mcp/view.tsx` (+ `src/admin/mcp/routes.ts` if the URL needs passing)
**Depends on**: T12
**Reuses**: the snippet markup T11 renders after Generate
**Requirement**: MCP-42

**Done when**:

- [x] Integration test: after Generate, a later GET shows both snippets with `<your token>` and not the token
- [x] No-token state shows no snippets
- [x] Full gate passes; 1+ new integration test

**Tests**: integration
**Gate**: full

**Commit**: `feat(admin): show the MCP setup snippets on every visit`

---

## Checks

**C1** - Generate with no token stores a hash and shows the token once with both config snippets and the `/mcp` URL (MCP-01, AC 1)
Proof: run int | ✓ admin mcp page > generate shows the token once with Claude Code and Gemini snippets

**C2** - Generate while a token exists asks to confirm and the old token then gets 401 (MCP-02, AC 2)
Proof: run int | ✓ admin mcp page > regenerate asks to confirm and the old token gets 401

**C3** - Revoke deletes the hash and shows the no-token state (MCP-03, AC 3)
Proof: run int | ✓ admin mcp page > revoke shows the no-token state

**C4** - The page shows created and last-used ("Never") times and never the token (MCP-04, AC 4)
Proof: run int | ✓ admin mcp page > shows created and last used and never the token

**C5** - A matching bearer is handled and sets last used (MCP-05, AC 5)
Proof: run int | ✓ mcp route > auth > handles a valid token and records last use

**C6** - No header, non-Bearer and wrong token each get 401 with `WWW-Authenticate: Bearer` (MCP-06, AC 6)
Proof: run int | ✓ mcp route > auth > answers 401 with WWW-Authenticate for missing, non-Bearer and wrong tokens

**C7** - With no token stored every request gets 401 (MCP-07, AC 7)
Proof: run int | ✓ mcp route > auth > answers 401 while no token exists

**C8** - Hash comparison is constant-time (MCP-08, AC 8)
Proof: run unit | ✓ mcp token service > verify compares hashes with the constant-time helper

**C9** - initialize then tools/list returns the six tools with descriptions and schemas (MCP-09, AC 9)
Proof: run int | ✓ mcp route > tools > lists the six tools with descriptions and input schemas

**C10** - `src/mcp` cannot import db or repositories (MCP-10, AC 10)
Proof: run unit | ✓ check-architecture > rejects src/mcp importing repositories

**C11** - get_career_library returns headline, summary, Additional Information, markdown and items with id, kind, title, organisation, dates (MCP-11, AC 1)
Proof: run int | ✓ mcp route > get_career_library > returns profile text, markdown and items with ids

**C12** - No tool result holds a Personal Info Field value or the full name (MCP-12, AC 2)
Proof: run int | ✓ mcp route > personal data > no read tool returns personal data that was stored outside the MCP write guards

**C13** - save_career_library replaces items as the admin markdown save does, keeping matched ids (MCP-13, AC 3)
Proof: run int | ✓ mcp route > save_career_library > replaces the items and keeps matched ids

**C14** - Unparseable markdown returns `line <n>: <reason>` and leaves the library unchanged (MCP-14, AC 4)
Proof: run int | ✓ mcp route > save_career_library > returns the parse error and leaves the library unchanged

**C15** - Markdown with the full name or a Personal Info Field value is rejected, library unchanged (MCP-15, AC 5)
Proof: run int | ✓ mcp route > save_career_library > rejects personal data and leaves the library unchanged

**C16** - create_resume stores an assembled document and returns id and editor URL (MCP-16, AC 1)
Proof: run int | ✓ mcp route > create_resume > stores the resume and returns its id and editor URL

**C17** - Title, organisation, dates and stack come from the library whatever the agent sends (MCP-17, AC 2)
Proof: run unit | ✓ agentDocument > copies title, organisation, dates and stack from the library

**C18** - An Experience item ending in or before the Early Career year is marked Early Career (MCP-18, AC 3)
Proof: run unit | ✓ resume agent writes > createFromAgent marks early career by the settings year

**C19** - A failed tailor check returns a tool error naming it and stores nothing (MCP-19, AC 4)
Proof: run unit | ✓ resume agent writes > createFromAgent rejects a failed tailor check and stores nothing

**C20** - Empty title or Job Description is rejected with the admin's message, nothing stored (MCP-20, AC 5)
Proof: run unit | ✓ resume agent writes > createFromAgent rejects an empty title or job description

**C21** - Any stored text with the full name or a Personal Info Field value is rejected, nothing stored (MCP-21, AC 6)
Proof: run unit | ✓ resume agent writes > createFromAgent rejects personal data and stores nothing

**C22** - Company, Job Link, Recruiter Name, Notes stored under the admin's validation (MCP-22, AC 7)
Proof: run unit | ✓ resume agent writes > createFromAgent validates tracking fields like the admin

**C23** - A given Assessment is stored when valid and rejected (nothing stored) when not (MCP-23, AC 8)
Proof: run unit | ✓ resume agent writes > createFromAgent stores a valid assessment and rejects an invalid one

**C24** - A Short Job Description over 2000 characters is rejected, nothing stored (MCP-24, AC 9)
Proof: run unit | ✓ resume agent writes > createFromAgent bounds the short job description at 2000 characters

**C25** - The stored model is `mcp:<client name>`, or `mcp:unknown` (MCP-25, AC 10)
Proof: run int | ✓ mcp route > create_resume > keeps only letters, digits, dots, dashes and underscores of the client name, at most 40

**C26** - A resume created through MCP stores all Personal Info Fields as header fields (MCP-26, AC 11)
Proof: run unit | ✓ resume agent writes > createFromAgent stores every personal info field as header

**C27** - list_resumes returns id, title, company, Fit Score, model and update time, newest first (MCP-27, AC 1)
Proof: run int | ✓ mcp route > list_resumes > returns the resumes newest first

**C28** - get_resume returns every listed field and the document with library ids (MCP-28, AC 2)
Proof: run int | ✓ mcp route > get_resume > returns the resume with its document and library ids

**C29** - get_resume and update_resume with an unknown id return "Resume not found" (MCP-29, AC 3)
Proof: run int | ✓ mcp route > resumes > unknown id returns Resume not found

**C30** - update_resume with a document replaces it under the create rules and sets the model (MCP-30, AC 4)
Proof: run unit | ✓ resume agent writes > updateFromAgent replaces the document under the tailor rules

**C31** - update_resume replaces only the fields given (MCP-31, AC 5)
Proof: run unit | ✓ resume agent writes > updateFromAgent keeps the fields not given

**C32** - One invalid field leaves the whole resume unchanged (MCP-32, AC 6)
Proof: run unit | ✓ resume agent writes > updateFromAgent leaves the resume unchanged on any invalid field

**C33** - GET `/mcp` gets 405 (MCP-33, edge 1)
Proof: run int | ✓ mcp route > edge > answers 405 to GET

**C34** - A body that is not JSON-RPC gets a JSON-RPC error and runs no tool (MCP-33, edge 2)
Proof: run int | ✓ mcp route > edge > answers a JSON-RPC error to an invalid body

**C35** - Tool arguments failing the schema return a tool error naming the field and change nothing (MCP-33, edge 3)
Proof: run int | ✓ mcp route > edge > rejects invalid tool arguments and changes nothing

**C36** - create_resume on an empty library returns "Add Career Items to your profile before generating" (MCP-33, edge 4)
Proof: run unit | ✓ resume agent writes > createFromAgent rejects an empty library

**C37** - Saving markdown that drops an item a resume points at leaves that resume as it was (MCP-33, edge 5)
Proof: run int | ✓ mcp route > save_career_library > leaves resumes that point at removed items unchanged

**C38** - The token hash repository keeps one row and touches only a matching hash (MCP-02, AC 2)
Proof: run int | ✓ mcp token repository > replace keeps one row and touch matches the hash

**C39** - A given Job Analysis is stored as version 1 with model `mcp:<client>` after `checkAnalysis`, evidence read as library ids (MCP-34, Analysis AC 1)
Proof: run unit | ✓ agentAnalysis > stores a checked analysis with library evidence ids

**C40** - A Job Analysis failing the check or naming an unknown evidence id is rejected and nothing stored (MCP-35, Analysis AC 2)
Proof: run unit | ✓ agentAnalysis > rejects an unknown evidence id

**C41** - Confirmed Facts are stored after the admin's answer checks, empty answers skipped (MCP-36, Analysis AC 3)
Proof: run unit | ✓ agentAnalysis > stores checked answers as confirmed facts and skips empty ones

**C42** - A fact over 500 characters, with personal data or an unknown question id is rejected (MCP-37, Analysis AC 4)
Proof: run unit | ✓ agentAnalysis > rejects a long answer, personal data or an unknown question id

**C43** - Facts with no analysis given or stored return "Send a Job Analysis before its answers" (MCP-38, Analysis AC 5)
Proof: run unit | ✓ resume agent writes > updateFromAgent rejects answers without a job analysis

**C44** - A new Job Analysis on update with no facts is stored with no facts (MCP-39, Analysis AC 6)
Proof: run unit | ✓ resume agent writes > updateFromAgent stores a new analysis with no facts

**C45** - A Job Analysis holding the full name or a Personal Info Field value is rejected (MCP-40, Analysis AC 7)
Proof: run unit | ✓ agentAnalysis > rejects personal data in the analysis

**C46** - An MCP resume with analysis and document shows questions, facts and Keyword Coverage in the editor, and get_resume returns them (MCP-41, Analysis AC 8)
Proof: run int | ✓ mcp route > create_resume > with a job analysis the editor shows questions, facts and coverage

**C47** - While a token exists every visit to the MCP access page shows both setup snippets with `<your token>` and the `/mcp` URL, never the token (MCP-42, AC 11)
Proof: run int | ✓ admin mcp page > shows the setup snippets with a token placeholder on every visit

**C48** - `/mcp` is served without the admin bundle ever loading (MCP-10, AC 10)
Proof: run int | ✓ mcp without the admin bundle > serves /mcp and never loads the admin bundle

**C49** - A tool call the SDK rejects (bad arguments, unknown tool) logs the tool name, outcome `rejected` and duration, never the arguments (Observability decision)
Proof: run int | ✓ mcp route > tools > logs a call the SDK rejects as rejected, with the tool name and no argument value

**C50** - An unknown Career Item id returns a tool error naming it and stores nothing (MCP-19, AC 4)
Proof: run unit | ✓ resume agent writes > createFromAgent rejects an unknown library id and stores nothing

---

## Handoff

The feature's live state, written as it happens - a compaction gives no warning.

**Settled mid-build:** 2026-12-05 - user: "we should be able to see again how to configure the token in other agents. now it a single view"; chose "Snippets with placeholder (Recommended)": while a token exists the MCP access page always shows the Claude Code command and Gemini snippet with `<your token>` in place of the token; the real token still shows once. Recorded as MCP-42 (Connect AC 11), C47, T13.
**Dispatched:** batch 1 (T1-T7, sonnet worker) at d6419ca - returned, e87d147..d7d12e0; batch 2 (T8-T12, sonnet worker) at d7d12e0 - returned, e54a245..905fcfc; Verifier at 179e2c2 - returned, 4a8b7d5 (FAIL, F1-F4); fix worker (sonnet) for F1-F3, partly checks and T13
**Walked:** 2026-12-05, dev server `pnpm dev` (localhost:3001, dev DB migrated to 0011), Owner signed in at `/admin/login`, viewport 1280x900. Connect (P1): `/admin/mcp` showed "No token yet" + Generate token; Generate showed the token once with the Claude Code command and Gemini `settings.json` snippet (URL `http://localhost:3001/mcp`) and Created / Last used "Never"; a later GET showed Created and Last used only, no token. With that token over HTTP (User-Agent `claude-code/2.1.0 (cli)`): `initialize` answered protocol 2025-06-18; `tools/list` gave the six tools; no token -> 401; GET -> 405. Library (P1): `get_career_library` returned headline, summary, additionalInformation, markdown and 27 items with ids. Create + Analysis (P1): `create_resume` with tailored document, Job Analysis, answer q1, assessment 70 and short JD returned id + editorUrl; the editor (`/admin/resumes/5b66c8a5-bb18-4ec9-aad0-f88f646c614d`, title "MCP walk test", kept in the dev DB) showed `mcp:claude-code`, Fit 70, two Early Career roles, Questions 1/1 answered, Keyword coverage 1/1. Revoke (P1): Revoke asked "Revoke the token? Agents that use it lose access at once."; confirming showed the no-token state and the old token then got 401 with `WWW-Authenticate: Bearer`. P2 update/list/get not walked by hand (covered by integration tests).

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3 → Phase 4

Phase 1:  T1 ------→ T2 ------→ T3
Phase 2:  T4 ------→ T5 ------→ T6 ------→ T7
Phase 3:  T8 ------→ T9 ------→ T10
Phase 4:  T11 -----→ T12 -----→ T13
```

Execution is strictly sequential. 12 tasks pack into two batches (Phases 1-2: 7 tasks; Phases 3-4: 5 tasks), so Execute starts with the sub-agent offer.
