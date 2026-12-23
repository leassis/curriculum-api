# Multiple MCP Tokens

**Approved**: 2026-12-22 - user: "approved, implement in a new context using helium model with medium"
**Settled mid-build:** none
**Review:** sent at 1437e41
**Fix pass:** done - no changes needed
**Break the plan:** round 1 - critical: 0, high: 0 - nothing critical; atomic verify/revoke, migration backfill, HTMX error/confirm handling, and all callers verified against codebase

## Problem

Today the deployment allows at most one MCP Token in `curriculum_api.mcp_tokens`: generating a token deletes the previous row, and revoking deletes the row altogether. The Owner cannot issue separate tokens for different agents or machines (for example, Claude Code on a laptop and Gemini CLI on a workstation), cannot revoke a single compromised or retired agent without disconnecting every other agent, and loses all usage history (`last_used_at`, and there is no request count at all) as soon as a token is revoked or replaced. (Source: user request; no external ticket or screenshot.)

When this ships, the Owner can create multiple labelled MCP Tokens, see each token's non-secret prefix hint, `last_used_at`, and total request count, revoke any single token without affecting the others, and keep inspecting every revoked token's usage history in a separate "Revoked" section on `/admin/mcp`.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| A revoked token is never accepted on `POST /mcp` | `McpTokenRepository.recordUse` runs a single atomic `UPDATE curriculum_api.mcp_tokens SET last_used_at = now(), use_count = use_count + 1 WHERE token_hash = $1 AND revoked_at IS NULL RETURNING id`; `mcpHandler` returns `401` when `verify` returns `false` | 11, 12 |
| Raw token secrets are never stored in Postgres, logged, or shown again after creation | `McpTokenService.create` stores only `sha256Hex(token)` and the 9-char `tokenPrefix` (`cmcp_` + 4 chars); `McpTokenSummary` omits `tokenHash`; `POST /admin/mcp/tokens` sets `Cache-Control: no-store` and subsequent `GET /admin/mcp` never renders the raw token | 3, 4, 7 |
| Creating or revoking one token never affects other active tokens | `create` inserts a new row without deleting existing rows; `revoke(id)` updates only `WHERE id = $1` | 2, 13 |
| Revoking a token never erases its usage history | `revoke(id)` sets `revoked_at = COALESCE(revoked_at, now())` and never deletes rows; `recordUse` does not match rows with `revoked_at IS NOT NULL`; UI has no delete action | 11, 14, 16 |
| Any existing pre-migration token keeps working on upgrade | Drizzle migration adds `label` (`DEFAULT 'Default'`), `token_prefix` (`DEFAULT ''`), `use_count` (`DEFAULT 0`), and nullable `revoked_at` in-place without deleting or altering `token_hash`, `created_at`, or `last_used_at` | 5 |

## External behavior

None - MCP Tokens are issued, verified, and revoked solely against the local Postgres database; no third-party service is called.

## Shape

This reuses the existing `curriculum_api.mcp_tokens` table, `McpTokenRepository`, `McpTokenService`, `POST /mcp` (`mcpHandler`), `src/admin/mcp/` HTMX routes/view, `formatDateTime` (`admin.timezone` per ADR 0004), and `data-swap-errors` HTMX error swapping instead of adding a parallel auth system. All validation, token generation, hashing, active/revoked partitioning, ordering, and atomic usage/revocation rules run in `McpTokenService` and `McpTokenRepository`, which unit and integration tests exercise directly.

1. Owner submits create-token form -> `mcpRouter` (`src/admin/mcp/routes.ts`, exists) parses `label` and calls `McpTokenService.create(label)`
2. `McpTokenService` (`src/security/mcp-token.ts`, exists) validates trimmed `label` (1..80 chars), generates `cmcp_<43 base64url chars>`, derives `tokenPrefix` (first 9 chars) and SHA-256 hex, and calls `McpTokenRepository.create`
3. `McpTokenRepository` (`src/repositories/mcp-token.repository.ts`, exists) inserts the row into `curriculum_api.mcp_tokens` (door 1, door 2) and returns it
4. `mcpRouter` (`src/admin/mcp/routes.ts`, exists) sets `Cache-Control: no-store` and renders `McpPanel`/`McpPage` (`src/admin/mcp/view.tsx`, exists) with the one-time raw token, setup snippets, and partitioned active/revoked lists
5. Agent sends bearer auth -> `mcpHandler` (`src/routes/mcp.ts`, exists) calls `McpTokenService.verify`, which hashes the token and runs `McpTokenRepository.recordUse(hash)` (atomic `WHERE token_hash = $1 AND revoked_at IS NULL`, incrementing `use_count` and setting `last_used_at`)
6. Owner submits revoke form -> `mcpRouter` (`src/admin/mcp/routes.ts`, exists) calls `McpTokenService.revoke(id)` -> `McpTokenRepository.revoke(id)` (door 3) sets `revoked_at = COALESCE(revoked_at, now())` and re-renders `McpPanel`/`McpPage`

```mermaid
sequenceDiagram
    participant Admin as Owner (/admin/mcp)
    participant Router as mcpRouter
    participant Svc as McpTokenService
    participant Repo as McpTokenRepository
    participant Mcp as mcpHandler (/mcp)

    Admin->>Router: 1. POST /admin/mcp/tokens (label)
    Router->>Svc: 2. create(label)
    Svc->>Repo: 3. create({ label, tokenHash, tokenPrefix })
    Repo-->>Svc: McpTokenRow
    Svc-->>Router: { token, record }
    Router-->>Admin: 4. 200 HTML (no-store, token once + lists)

    Mcp->>Svc: 5. verify(Authorization)
    Svc->>Repo: recordUse(sha256(token))
    Repo-->>Svc: boolean (revoked_at IS NULL)
    Svc-->>Mcp: true (200) / false (401)

    Admin->>Router: 6. POST /admin/mcp/tokens/:id/revoke
    Router->>Svc: revoke(id)
    Svc->>Repo: revoke(id) (COALESCE revoked_at)
    Repo-->>Svc: McpTokenRow | null
    Svc-->>Router: McpTokenSummary
    Router-->>Admin: 200 HTML (active + revoked lists)
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | **MCP Token** in `GLOSSARY.md` meant "the one bearer token ... generating again or revoking stops the old one at once"; now means "a labelled bearer token ... the Owner may create multiple tokens, revoke any token individually while preserving its usage history". Branches on single-row assumption today: `McpTokenRepository`, `McpTokenService`, `src/admin/mcp/routes.ts`, `src/admin/mcp/view.tsx` |
| stored data | In-place migration on `curriculum_api.mcp_tokens`: adds `label` (backfilled to `'Default'` for any existing row, then default dropped), `token_prefix` (default `''`), `use_count` (default `0`), nullable `revoked_at`, `CHECK (char_length(label) BETWEEN 1 AND 80)`, and unique index `mcp_tokens_token_hash_idx`. Existing `token_hash`, `created_at`, and `last_used_at` are untouched |
| readers | `src/admin/mcp/routes.ts` and `src/admin/mcp/view.tsx` (render active and revoked token lists with label, prefix hint, created, last used, use count, and revoked date in `admin.timezone`) |
| shared code | `McpTokenRepo` (`get`/`replace`/`delete`/`touch` -> `list`/`create`/`revoke`/`recordUse`) and `McpTokenService` (`generate`/`status`/`revoke` -> `create`/`list`/`revoke`; `verify` signature unchanged) - callers (`grep -rn "mcpToken"`): `src/routes/mcp.ts` (uses `verify` - criterion 5, 11), `src/admin/mcp/routes.ts` (criteria 6-10, 15-17), `src/container.ts` (wires `McpTokenService(repos.mcpTokens)` - unchanged), `test/support/mcp.ts`, `test/support/mcp-token.fake.ts`, `test/unit/security/mcp-token.test.ts`, `test/unit/admin/timezone-display.test.tsx`, `test/integration/repositories/mcp-token.repository.test.ts`, `test/integration/admin/mcp.test.ts`, `test/integration/routes/mcp.test.ts` |

```mermaid
erDiagram
    OWNER ||--o{ MCP_TOKEN : "issues and revokes"
```

New: columns `label`, `token_prefix`, `use_count`, `revoked_at` on `curriculum_api.mcp_tokens` (no new tables). One-way constraints: `token_hash` unique (`mcp_tokens_token_hash_idx`, door 1), `label` non-null with length 1..80 check (door 2), `revoked_at` soft-revocation preserving rows (door 3).

```mermaid
stateDiagram-v2
    [*] --> Active : Owner creates token (revoked_at IS NULL, use_count = 0)
    Active --> Active : Valid POST /mcp (use_count + 1, last_used_at = now())
    Active --> Revoked : Owner revokes token (revoked_at = now())
    Revoked --> Revoked : Repeat revoke (idempotent, revoked_at unchanged)
    Revoked --> Revoked : POST /mcp rejected 401 (use_count and last_used_at unchanged)
```

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `GET /admin/mcp` | none | HTML (`McpPage` or `McpPanel` when `HX-Request: true`) with active and revoked tokens | `200`, `302`/`401` (unauthenticated admin) | Admin session only; others redirected/rejected by admin auth middleware |
| `POST /admin/mcp/tokens` | form `label` (1..80 chars after trim) | HTML (`McpPage` or `McpPanel`) with `Cache-Control: no-store` and one-time token + snippets on 200; inline validation error on 400 | `200`, `400`, `302`/`401` | Admin session only |
| `POST /admin/mcp/tokens/:id/revoke` | path `id` (UUID) | HTML (`McpPage` or `McpPanel`) with updated active and revoked lists | `200`, `404`, `302`/`401` | Admin session only |
| `POST /mcp` | header `Authorization: Bearer <token>` + JSON-RPC body | JSON-RPC response (unchanged) | `200`, `401` (`WWW-Authenticate: Bearer`), `405` | Any active (non-revoked) MCP Token; missing, unknown, or revoked tokens get `401` |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Unique hash lookup on `curriculum_api.mcp_tokens` | `uniqueIndex("mcp_tokens_token_hash_idx").on(t.tokenHash)` in `src/db/schema.ts` + Drizzle migration | Scanning all rows and running `timingSafeEqual` in JS; disqualified because it breaks atomic revoke-vs-verify serialization and degrades with token count |
| 2. Token metadata & usage columns with safe backfill | `label text NOT NULL` (migrated with `DEFAULT 'Default'` then `DROP DEFAULT`, `CHECK (char_length(label) BETWEEN 1 AND 80)`), `token_prefix text NOT NULL DEFAULT ''`, `use_count integer NOT NULL DEFAULT 0` | Adding `label` without a backfill default (breaks upgrades with an existing token) or storing a separate `mcp_token_events` table (disqualified: user chose last-used + request count, not a per-request audit log) |
| 3. Soft revocation via `revoked_at` | `revoked_at timestamptz` nullable column; `revoke` sets `COALESCE(revoked_at, now())`, never `DELETE` | Hard-deleting revoked tokens; disqualified because the Owner explicitly requires preserving usage history after revocation |

- Nothing else in this change is hard to reverse

## Criteria

### S1: Create and use multiple labelled MCP Tokens with usage tracking (P1)

The Owner can create multiple labelled MCP Tokens, authenticate `POST /mcp` with any of them, and see each token's label, prefix hint, timestamps, and request count on `/admin/mcp`.

**Acceptance Criteria**

1. WHEN `McpTokenService.create(label)` is called with a trimmed non-empty label of 1 to 80 characters THEN the system SHALL insert a new row in `curriculum_api.mcp_tokens` with a `cmcp_` + 43-character base64url token, store only its SHA-256 hex in `token_hash` and its first 9 characters (`cmcp_` + 4 chars) in `token_prefix`, initialize `use_count` to `0` and `last_used_at` and `revoked_at` to `null`, and return the raw token once alongside the summary.
   - `"  Claude Code  "` → stored with label `"Claude Code"`, `tokenPrefix` length 9 (`/^cmcp_[A-Za-z0-9_-]{4}$/`); `"a".repeat(80)` → accepted; `""`, `"   "`, or `"a".repeat(81)` → throws `ValidationError` (400) and inserts no row.
2. WHEN the Owner creates a second MCP Token while an earlier token is active THEN the system SHALL keep the earlier token active and accept both tokens on `POST /mcp` independently.
   - create token A and token B → `POST /mcp` with A returns 200 and increments only A's `use_count`; `POST /mcp` with B returns 200 and increments only B's `use_count`; duplicate labels (e.g. two tokens named `"Laptop"`) are both allowed with distinct IDs and prefixes.
3. The system SHALL never store the raw token in `curriculum_api.mcp_tokens` and SHALL never include `tokenHash` in `McpTokenService.list()` or `create()` summaries.
   - `JSON.stringify(row)` does not contain the raw token; summary keys are strictly `id`, `label`, `tokenPrefix`, `createdAt`, `lastUsedAt`, `useCount`, `revokedAt`.
4. WHEN `POST /mcp` receives `Authorization: Bearer <token>` matching an active token THEN the system SHALL atomically increment that token's `use_count` by 1 and update `last_used_at` to the current timestamp before handling the MCP request.
   - 3 valid requests with token A → A has `useCount === 3` and non-null `lastUsedAt`; missing, non-Bearer, or unknown token → `401` with `WWW-Authenticate: Bearer` and no token's `useCount` or `lastUsedAt` changes.
5. WHEN the database migration runs on a database that already contains a pre-migration row in `curriculum_api.mcp_tokens` THEN the system SHALL preserve that row's `token_hash`, `created_at`, and `last_used_at`, backfill `label` to `"Default"`, `token_prefix` to `""`, `use_count` to `0`, and `revoked_at` to `null`, and continue accepting that token on `POST /mcp`.
   - pre-migration row with known hash → after migration, `POST /mcp` with that token returns 200 and increments `use_count` to 1; UI displays it with label `"Default"` and prefix fallback `cmcp_…`.
6. WHEN the Owner opens `GET /admin/mcp` with no active tokens THEN the system SHALL show the create-token form (required label input and submit button), an empty-state message for active tokens, and no setup snippets (`#claude-command`, `#gemini-config`).
7. WHEN the Owner submits `POST /admin/mcp/tokens` with a valid label THEN the system SHALL answer `200` with `Cache-Control: no-store`, display the raw token once (`#mcp-token`) with its label and pre-filled Claude Code (`#claude-command`) and Gemini CLI (`#gemini-config`) snippets respecting `basePath`, and list the token under active tokens; a subsequent `GET /admin/mcp` SHALL never contain the raw token and SHALL show the setup snippets with `<your token>` placeholder while at least one active token exists.
8. IF the Owner submits `POST /admin/mcp/tokens` with a blank label or a label longer than 80 characters THEN the system SHALL answer `400` without creating a token, swap the error message into `#mcp-panel` (for HTMX) or render the full page (for plain POST), and preserve the submitted label input.
9. WHEN the Owner views `GET /admin/mcp` with active tokens THEN the system SHALL list active tokens ordered by `createdAt` descending, showing each token's label, prefix hint (`<tokenPrefix>…` or `cmcp_…` when empty), `Created` and `Last used` (or `"Never"`) formatted in `admin.timezone` (falling back to UTC on invalid zone), and `useCount`.
10. WHEN an unauthenticated request hits `GET /admin/mcp` or `POST /admin/mcp/tokens` THEN the system SHALL reject it via admin auth middleware (non-200).

### S2: Revoke individual tokens while preserving usage history (P1)

The Owner can revoke any active token individually; it stops working immediately on `POST /mcp`, other active tokens keep working, and the revoked token remains visible in a separate "Revoked" section with its full usage history.

**Acceptance Criteria**

11. WHEN `McpTokenService.revoke(id)` is called for an active token THEN the system SHALL set `revoked_at` on that row without deleting it or modifying `last_used_at` or `use_count`; any subsequent `POST /mcp` with that token SHALL answer `401` with `WWW-Authenticate: Bearer` and SHALL leave `use_count` and `last_used_at` unchanged.
    - token A used twice (`useCount === 2`, `lastUsedAt = t1`), then revoked → `POST /mcp` with A returns 401, and A still has `useCount === 2`, `lastUsedAt = t1`, and non-null `revokedAt`.
12. IF `McpTokenService.revoke(id)` is called for an already-revoked token THEN the system SHALL succeed idempotently and keep the original `revoked_at` timestamp unchanged.
13. WHEN the Owner revokes token A while token B is active THEN token B SHALL remain active and continue returning `200` on `POST /mcp`.
14. IF `POST /admin/mcp/tokens/:id/revoke` is called with an unknown UUID or a non-UUID `id` THEN the system SHALL answer `404` without modifying any row.
    - `id = "not-a-uuid"` → `404` (not 500); `id = "00000000-0000-4000-8000-000000000000"` → `404`.
15. WHEN the Owner clicks "Revoke" on an active token in `/admin/mcp` THEN the form SHALL request confirmation (`hx-confirm`) naming the token's label, post to `/admin/mcp/tokens/:id/revoke` (respecting `basePath`), and re-render `#mcp-panel` (or full page on plain POST) with the token moved from the active list to the separate "Revoked" section.
16. WHEN at least one revoked token exists THEN `/admin/mcp` SHALL render a separate "Revoked" section below active tokens, ordered by `revokedAt` descending then `createdAt` descending, showing each token's label, prefix hint, `Created`, `Last used` (or `"Never"`), `useCount`, and `Revoked` date formatted in `admin.timezone`, with no delete control; when all tokens are revoked, the active section SHALL show the empty state and hide setup snippets while keeping the "Revoked" section visible.
17. WHEN an unauthenticated request hits `POST /admin/mcp/tokens/:id/revoke` THEN the system SHALL reject it via admin auth middleware (non-200).
18. The `GLOSSARY.md` entry for **MCP Token** SHALL be updated to reflect multiple labelled tokens, per-token revocation, and preserved usage tracking.

## Out of scope

| Excluded | Why |
| --- | --- |
| Token expiration dates / TTL | Not requested; tokens stay active until explicitly revoked |
| Per-request audit log (individual tool calls / timestamps) | User chose last-used timestamp + total request count per token |
| Permanent deletion of revoked tokens | User chose to never delete revoked tokens so usage history is preserved |
| Per-token scopes or permissions | All MCP Tokens grant the same Owner MCP Server access |
| New REST API key surface outside `/mcp` | User confirmed this is specifically for MCP Tokens (`/admin/mcp` and `POST /mcp`) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Duplicate token labels | Allowed (no uniqueness constraint on `label`) | Owner may revoke `"Laptop"` and create a new `"Laptop"` without being blocked; prefix hint and created date distinguish them | y |
| Pre-migration existing token backfill | Label `"Default"`, `token_prefix` `""` (displayed as `cmcp_…`), `use_count` `0`, preserving `token_hash`, `created_at`, `last_used_at` | Keeps existing agents working seamlessly on upgrade (confirmed in Q5 guardrail 5) | y |
| Replacing "Regenerate token" | Removed in favor of "Create token" + per-token "Revoke" | With multiple tokens, rotation is non-disruptive: create new token, update agent, revoke old token | y |
| Token count limit | No artificial cap on number of tokens | Single-Owner deployment; dozens of tokens at most | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 Which API keys is this feature for?: "(Recommended) MCP Tokens (/admin/mcp and POST /mcp)" - criteria 1-18, Out of scope
- Q2 What usage data should be tracked per token?: "(Recommended) Last used timestamp + total request count per token, kept after revocation" - criteria 1, 4, 9, 11, 16, Landing door 2
- Q3 How should multiple tokens be identified in the admin UI?: "(Recommended) Required label (max 80 chars) + non-secret prefix hint (e.g. cmcp_ab12…)" - criteria 1, 7, 8, 9, 16, Landing door 2
- Q4 How should revoked tokens appear on the MCP access page?: "(Recommended) Separate \"Revoked\" section below active tokens showing created, last used, use count, and revoked date (never deleted)" - criteria 15, 16, Landing door 3, Out of scope
- Q5 What must never happen?: "(Recommended) Confirmed — these 5 guardrails cover it" - Must never (all 5 rows), criteria 2, 3, 4, 5, 11, 13, 14, 16
- Q6 Confirm assumptions and approve plan: "approved, implement in a new context using helium model with medium" - Assumptions (all confirmed y), Approved

## Sources

- User request: "I want to be able to add mutiple api keys. be able to revoke it . still keep track of the use"
- `GLOSSARY.md` - domain terminology (**MCP Server**, **MCP Token**, **Owner**)
- `docs/adr/0004-admin-timezone.md` - `admin.timezone` display convention for all admin timestamps
