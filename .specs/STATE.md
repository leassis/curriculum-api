# STATE

## Decisions

### AD-001
- **Decision**: All database objects live in the Postgres schema `curriculum_api` (underscore); the Drizzle migrations table lives there too. Nothing is created in `public`.
- **Reason**: User asked for a non-public schema; underscore avoids quoting the identifier in raw SQL, psql and docs (`"curriculum-api"` would need quotes everywhere). User: "agree" to Q3 recommendation.
- **Trade-off**: Schema name is fixed in code (Drizzle `pgSchema` is static); consumers cannot rename it.
- **Scope**: all features; `src/db/schema.ts`, `drizzle.config.ts`, raw SQL in repositories and docs.
- **Date**: 2026-11-22
- **Status**: active

### AD-002
- **Decision**: `drizzle-orm/neon-http` is the only driver in prod, dev, tests and CI. Local dev and tests run Docker Compose `postgres:17` + `local-neon-http-proxy`; repositories are typed against Drizzle's generic `PgDatabase` so a pooled driver can be swapped in later without touching repositories.
- **Reason**: Same driver everywhere means tests exercise the production query path; HTTP has no connection setup per cold start. User: "agree" to Q4 option (a).
- **Trade-off**: No interactive transactions (only `db.batch`); every atomic rule must be a single statement. Docker required for local dev.
- **Scope**: `src/db/client.ts`, all repositories, test setup, CI.
- **Date**: 2026-11-22
- **Status**: superseded by AD-005 (ADR 0003, `node-postgres`)

### AD-003
- **Decision**: Work is split into five features: `foundation` first (sequential), then `public-chat`, `admin-core`, `recruiter-chat`, `tailored-resumes` in parallel worktrees. `foundation` owns every table and the single initial migration, the container wiring, every route/admin mount point (as empty routers), `LlmService` + PII guard, and the shared services (profile, settings, personal info). Tracks only fill files they own; no track generates a migration.
- **Reason**: Parallel branches that each generate Drizzle migrations collide on `drizzle/meta/_journal.json`; parallel edits to one `tasks.md`, `app.ts` or `container.ts` collide on merge. User: "agree" to Q2.
- **Trade-off**: `foundation` is large and blocks everything; a schema change found during a track is serialized as its own change on `main`, then rebased into the tracks.
- **Scope**: all features; `.specs/features/*`.
- **Date**: 2026-11-22
- **Status**: active

### AD-004
- **Decision**: Admin login throttling is stored in a DB table `admin_login_attempts (ip_hash, window_start, count)` updated by one atomic upsert; 5 failed attempts per IP hash per 15 minutes.
- **Reason**: In-memory throttling does not hold across serverless instances. Adds a table the source data model (01-curriculum-api.md §4) does not list. User: "agree" to Q8.
- **Trade-off**: One extra DB write per failed login; one more table to clean up.
- **Scope**: `foundation` (table), `admin-core` (behaviour).
- **Date**: 2026-11-22
- **Status**: active

### AD-005
- **Decision**: Local development runs on Neon Local (`neondatabase/neon_local`, an ephemeral branch of `PARENT_BRANCH_ID`); integration tests run on a throwaway Neon branch created per run by Vitest `globalSetup` and deleted in teardown. The Docker `postgres:17` + `local-neon-http-proxy` stack is removed. `drizzle-orm/neon-http` stays the only driver (AD-002).
- **Reason**: Dev and tests shared one Postgres and were kept apart only by database name; `.env` pointed dev at `curriculum_test`, which the suite wipes. User chose "Neon for dev and tests", then 1a (branch per run), 2a (remove local Postgres), 3a (fold in `DATABASE_URL_UNPOOLED`); same strategy as curriculum-ai.
- **Trade-off**: Dev and integration tests need network and Neon credentials; no offline database.
- **Scope**: `docker-compose.yml`, `src/db/client.ts`, `test/support/`, RUNNING.md, CLAUDE.md, `.env.example`.
- **Date**: 2026-11-22
- **Status**: superseded by AD-014 for dev and CI; superseded for integration tests by AD-013

### AD-006
- **Decision**: The tailor model works on CV items parsed from the Master CV markdown per generation: every `### ` heading is an item whose heading line is fixed and copied by code; text before the first `## ` and between a `## ` and its first `###` are droppable items. Items in sections titled Experience/Education (English or Portuguese variants) are never dropped; code restores any the model omits. Ids `i1..in` live only for one call.
- **Reason**: Question: "The brief's safety net needs CV items with ids, but the Master CV is one free markdown text. How should items exist?" User chose "Parse markdown headings (Recommended)" over a structured CV editor or no ids.
- **Trade-off**: The Master CV must follow a heading convention (a CV with no `## ` heading cannot be generated); section names are matched from a fixed list.
- **Scope**: `honest-assessment`; `src/services/tailor/`, `resume.service.ts`.
- **Date**: 2026-11-23
- **Status**: superseded by AD-009

### AD-007
- **Decision**: Custom Instructions in the tailor input are wrapped in `<custom_instructions>` … `</custom_instructions>` under the existing preamble, with both tags removed from the text first. Supersedes the input format of `resume-custom-instructions` AC 2 (plain text under the preamble).
- **Reason**: Question: "Rule 7 says Custom Instructions go in a delimited block … What now?" User chose "Own delimiter (Recommended)": a tag distinct from the `<<<…>>>` data markers, which the shared rules declare never instructions.
- **Trade-off**: The existing input-format test for Custom Instructions changes.
- **Scope**: `honest-assessment`; `tailorInput` in `resume.service.ts`.
- **Date**: 2026-11-23
- **Status**: active

### AD-008
- **Decision**: Tailored Resumes are stored only as JSON (`structured jsonb`, a versioned Resume Document of sections and items); the markdown `content` column is dropped and existing generated content is discarded (rows, inputs and recruiter links kept). The Owner edits the JSON through a structured form. Print View, markdown download and recruiter-chat context are rendered from the JSON. The Master CV stays markdown and is parsed into items (AD-006). Built as its own feature `structured-resume`, before `honest-assessment`.
- **Reason**: User: "at resumes we are phasing out markdowns. it should be only JSON and we edit the JSON" — opens custom PDF versions. Then chose "Split: structured-resume first", "Structured form", "Drop them" for old resumes, and Print View, markdown download, recruiter context rendered from JSON.
- **Trade-off**: Existing tailored resume texts are lost (regenerate); dropping a column is a production schema change that needs its own go-ahead at deploy.
- **Scope**: `structured-resume`, `honest-assessment`; `tailored_resumes`, `resume.service.ts`, `src/admin/resumes/`, recruiter chat context, print.
- **Date**: 2026-11-23
- **Status**: active

### AD-009
- **Decision**: The Master CV becomes a structured Career Library: typed Career Items (experience, education, certification, course, skill_group, language, publication, honour) with title, organisation, location, start/end year and month, current, text, bullets, skills, level. The Career Body sent to an LLM is rendered from it by code. Resume Document v2 holds flat items copied from Career Items with a `sourceId`; the model only selects, orders and rewrites text/bullets/headline/summary. `profile.master_cv` and v1 documents are dropped with no import. Supersedes AD-006.
- **Reason**: Competitor JSON is richer (typed dates, kinds, source link). Question: "Como fica o Master CV no v2?" User chose "Biblioteca estruturada" over "Markdown com parser"; then "nao estamos em producao entao os dados locais podem ser ignorados sem problema".
- **Trade-off**: The Owner re-enters the CV item by item; `honest-assessment` spec must be rewritten.
- **Scope**: `career-library`, `honest-assessment`; `profile`, new `career_items`, `tailored_resumes.structured`, `src/services/tailor/`, chats, print, `src/admin/profile/`, `src/admin/resumes/`.
- **Date**: 2026-11-23
- **Status**: active (AD-009)

### AD-010
- **Decision**: The Career Library has a `project` kind (Project, Client or organisation, start/end year and month, Ongoing, Details), shown as a Projects card after Experience with the form of `career-library/captures/project-form.png`. Its tech stack is a list field (AD-011).
- **Reason**: Question: "Tipos de item além dos 8?" User: "temos q ter project", then sent the competitor's Projects form capture.
- **Trade-off**: One more kind to validate, render and tailor.
- **Scope**: `career-library`.
- **Date**: 2026-11-23
- **Status**: active (AD-010)

### AD-011
- **Decision**: Experience and project items have an optional "Tech stack" (stored as the item's `skills` list), entered comma-separated under Details, rendered as "Stack: a, b", copied from the Career Item by code when tailoring (the model never changes it). Departs from the competitor project form, which has no such field.
- **Reason**: Question: "é melhor adicionar um campo tech stack?" Recommended on project and experience so the stack is a code-owned fact and `honest-assessment` can match Job Description skills without the model. User: "boa...entao adiciona".
- **Trade-off**: One field more than the capture; can repeat what the Skills groups list.
- **Scope**: `career-library`, `honest-assessment`.
- **Date**: 2026-11-23
- **Status**: active (AD-011)

### AD-012
- **Decision**: The Resume Document v2 holds only `headline` and `summary` of the header; the Tailored Resume Header card reads the name from the Profile and contact data from Personal Info Fields. Departs from the competitor capture/JSON, whose header carries name, email, phone and links.
- **Reason**: Core invariant: personal data never reaches an LLM. Question: approve the Header card departure with the other pending defaults. User: "Aprovar todos".
- **Trade-off**: The document alone cannot print a full header; print joins it with the Personal Header as today.
- **Scope**: `career-library`; `src/services/tailor/`, `src/admin/resumes/`.
- **Date**: 2026-11-23
- **Status**: active (AD-012)

### AD-013
- **Decision**: Integration tests run on one Testcontainers `postgres:18` container started per run by Vitest `globalSetup` (`test/support/postgres-container.ts`) and stopped in teardown, locally and in CI. The Neon test-branch setup (`test/support/neon-branch.ts`) and `TEST_PARENT_BRANCH_ID` are removed. Dev keeps Neon Local (AD-005).
- **Reason**: CI queries crossed the Atlantic to the Neon project in Frankfurt: tests ran about 7x slower than locally, the suite took about 460s, and `owner-notes-migration.test.ts` hit the 10s hook limit. Question: where to use the container. User: "Everywhere". Question: the uncommitted `hookTimeout: 30_000`. User: "Revert it".
- **Trade-off**: No test runs against real Neon; Docker is required wherever integration tests run.
- **Scope**: `test/support/`, `package.json` (`@testcontainers/postgresql`), RUNNING.md, CLAUDE.md, `.env.example`; supersedes TEST-01..11 of `neon-dev-test-db` with TC-01..11.
- **Date**: 2026-11-25
- **Status**: active

### AD-014
- **Decision**: Dev (`pnpm db:up`) and CI run a plain `postgres:18-alpine` container from `docker-compose.yml` (service `db`, `localhost:5432`, user, password and database `postgres`/`postgres`/`curriculum`, named volume `pgdata`, `pg_isready` healthcheck). The integration-test container uses the same `postgres:18-alpine` image. Neon Local, `NEON_API_KEY`, `NEON_PROJECT_ID` and `PARENT_BRANCH_ID` are removed from compose, CI, `.env.example` and the docs. Production stays on Neon; `DATABASE_URL_UNPOOLED` stays for it. Supersedes AD-005.
- **Reason**: Integration tests no longer need Neon (AD-013), so Neon Local was the only non-production use of the Neon API key, which was exposed in a session transcript on 2026-11-25. User: "I will replace non local to postgres 18 alpine as well".
- **Trade-off**: Dev and CI no longer run on real Neon (no branching, no Neon-specific behaviour); dev data lives in the `pgdata` volume until `docker compose down -v`.
- **Scope**: `docker-compose.yml`, `package.json` db scripts, `.github/workflows/ci.yml`, `.env.example`, `test/support/postgres-container.ts`, RUNNING.md, CLAUDE.md. Removing the `NEON_*` GitHub secrets and rotating the key are the user's own account actions.
- **Date**: 2026-11-25
- **Status**: active

### AD-015
- **Decision**: `print-template` PT-38 expects `a<br/>b`: Hono JSX serialises void elements as `<br/>`, which browsers read as `<br>`.
- **Reason**: Verifier round 1 F3. Question: "Should PT-38 be changed to expect `a<br/>b`?" Option chosen: yes. User: "Yes, both".
- **Trade-off**: none; same DOM.
- **Scope**: `.specs/features/print-template/spec.md` PT-38, `src/print/text.tsx` tests.
- **Date**: 2026-11-28
- **Status**: active

### AD-016
- **Decision**: `printTemplate: null` is treated as unset (default template); any other non-function value throws `TypeError` at `resolveConfig`.
- **Reason**: Verifier round 1 F5. Question: "Should `null` mean the same as unset, giving the default template?" Option chosen: yes. User: "Yes, both".
- **Trade-off**: none; JavaScript hosts passing `x ?? null` keep working.
- **Scope**: `src/config.ts`, `test/unit/config.test.ts`, `print-template` PT-44 (appended; PT-02 unchanged).
- **Date**: 2026-11-28
- **Status**: active

### AD-017
- **Decision**: `print-template-restyle` restyles the default Print Template after the curriculum PDF for both the profile print and the resume print. Four things the resume PDF draws wait for the Early Career spec: the Early Career section, a merged "Education & Certification" section, languages on one line, and no Stack lines.
- **Reason**: The four need tailor output or a resume-vs-curriculum flag the template does not have. Question: "For this restyle, what should the resume print show for those four?" Option chosen: "Defer to Early Career spec (Recommended)".
- **Trade-off**: Until the Early Career spec lands, a printed tailored resume shows separate Education, Certifications and Courses sections, one language per line and Stack lines, unlike the resume capture.
- **Scope**: `.specs/features/print-template-restyle/spec.md` (Differences from the source); the later `early-career` spec.
- **Date**: 2026-11-29
- **Status**: active (AD-017)

### AD-018

- **Decision**: A course prints its title and meta line only; its text is left out of the print. Certifications keep title, meta line and text. The print pages' CSP adds `font-src 'self' data:` so the inlined Carlito loads.
- **Reason**: User: "remove the course details from the template" (2026-11-29), after the spec drew course text under the meta line (`curriculum-p4.png`). The CSP change: the browser walk showed `default-src 'self'` blocking the `data:` fonts, so Carlito never loaded.
- **Trade-off**: Course text is stored but never printed.
- **Scope**: `src/print/default-template.tsx`, `src/middleware/security-headers.ts`, `print-template-restyle` PRS-15, PRS-36.
- **Date**: 2026-11-29
- **Status**: active (AD-018)

### AD-019

- **Decision**: A Tailored Resume keeps every role's stack in its document, and the default Print Template shows Stack lines on a resume print as it does on the curriculum print. Whether a resume shows stacks is a template decision; host templates receive a resume flag in `PrintData` and may hide them.
- **Reason**: The binding resume capture (`resume-p1.png`, `resume-p2.png`) draws no Stack line. Question: "Stack lines on a tailored resume (print and markdown): none at all, as the resume PDF, or only the current role, as the skill text?" User: "keep the stack everywhere... is a template decision to show or not". Follow-up: "What should the DEFAULT template do on a tailored resume print?" Option chosen: "Show on resume".
- **Trade-off**: A printed resume is longer than the capture; the 2-page note of `print-template-restyle` may warn more often.
- **Scope**: `early-career` spec (Differences from the source); `src/print/default-template.tsx`; closes the "no Stack lines" item of AD-017.
- **Date**: 2026-11-29
- **Status**: active (AD-019)

### AD-020

- **Decision**: On a Tailored Resume the model returns the skill groups (titles, order, entries) for the posting; code keeps only entries found in the Career Library (any skill group or experience/project stack, case-insensitive, library spelling) and drops empty groups. The groups drawn in `resume-p2.png` ("Data & Messaging", "Cloud & Security") are one possible result, not a fixed layout.
- **Reason**: Question: "Skills section on a resume: how far may the model regroup?" User: "let the model decide.. this version is less deterministic and let the model takes more decisions. for that reason we have less test to ensure..". Follow-up: "Should code still drop a skill the library does not contain?" Option chosen: "Code drops unknown skills".
- **Trade-off**: Skill group titles vary per generation; tests assert the library check, not the grouping.
- **Scope**: `early-career` EC-25..EC-29; `src/services/tailor/{output,assemble}.ts`; rubric rule 5 no longer covers skill groups or courses.
- **Date**: 2026-11-29
- **Status**: active (AD-020)

### AD-021
- **Decision**: The `analyze` model area sends no temperature unless the Owner or host sets one, like every other area; its reasoning effort defaults to `low`, like `tailor`. `tailor-pipeline` AREA-02 is amended to say so.
- **Reason**: The approved spec said temperature 0.1, but no area has a code default temperature and some models reject one when routed with `require_parameters`. Question: "Corrijo a spec?" Option chosen: "Sem temperatura padrão".
- **Trade-off**: An unset `analyze` temperature uses the model's own default.
- **Scope**: `tailor-pipeline` AREA-02; `src/services/settings-keys.ts`.
- **Date**: 2026-12-04
- **Status**: active (AD-021)

### AD-022
- **Decision**: A resume written through MCP stores its model as `mcp:<product token of the User-Agent>` (`claude-code/2.1.0 (cli)` gives `mcp:claude-code`; characters outside `[A-Za-z0-9_.-]` removed, at most 40), or `mcp:unknown` without a User-Agent. Amends `mcp-server` MCP-25, which read the name from the MCP `initialize` request.
- **Reason**: `/mcp` is stateless, so a `tools/call` never sees the `initialize` that carried `clientInfo`, and the SDK rejects an `initialize` batched with other messages. Question: "Accept that as the spec?" Option chosen: "Accept User-Agent (Recommended)".
- **Trade-off**: A client that sends no or a generic User-Agent shows as `mcp:unknown` or under that generic name.
- **Scope**: `mcp-server`; `src/mcp/server.ts` (`clientNameOf`).
- **Date**: 2026-12-05
- **Status**: active

## Handoff

- **Feature**: `owner-notes` on branch `feat/owner-notes` (local, not pushed): T1-T12 done and marked in tasks.md (2f560ca..c1ef0f6, migration `drizzle/0008_lazy_ben_urich.sql`). Verifier F1-F5 closed: b8444f6 (F2, F5), bdcbf85 (F3, F4; new checks C42-C44, C23 narrowed to the tailor), 685b625 (F1: OWN-22 narrowed, user: "Allow model wording (Recommended)"). Proofs 47/47 at 0ed1010. Commit 3ae7e12 on this branch is another session's chat-list UI work, not owner-notes.
- **Next**: `validate_verification.py owner-notes` fails only because the untracked `scripts/seed.sql` (the user's) makes the tree dirty; once the user commits, moves or ignores it, rerun `check_proofs.py owner-notes` then `validate_verification.py owner-notes`. `proofs.md` stays uncommitted (it names HEAD). Then user review and merge into `main`.
- **Before deploy**: migration `0008` (five `text not null default ''` columns) in production needs the Owner's go-ahead.
- **Notes**: Lessons L-005..L-009 recorded as candidates. The Verifier's verdict line still reads FAIL (round 1); its round-2 rows judge every check `yes` except C39 (partly; proved by C43, C44).
- **Blockers**: `scripts/seed.sql` untracked (user decision).
- **Stale**: the `honest-assessment` spec must be rewritten before approval (career-library replaced its base).

### AD-005
- **Decision**: `drizzle-orm/node-postgres` (`pg` Pool, max 5) replaces `neon-http` everywhere (supersedes AD-002; ADR 0003). Production uses Neon's pooled (`-pooler`) string; `migrate` uses `DATABASE_URL_UNPOOLED` when set. Docker Compose runs plain `postgres:17` at `localhost:5432`; the `neon-proxy` service and the `db.localtest.me` host are gone.
- **Reason**: Vercel's Node runtime has TCP, PgBouncer bounds connections, and interactive transactions are now possible.
- **Trade-off**: Per-instance pool and connection handshake on cold start.
- **Scope**: `src/db/*`, `src/cli.ts`, compose, CI, test support.
- **Date**: 2026-11-22
- **Status**: active

> Note: older feature specs under `.specs/features/` and `curriculum-specs/` still mention `db.localtest.me` / the Neon proxy; that is historical, read it as `localhost` + `pg`.
