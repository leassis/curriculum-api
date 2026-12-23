verified_sha: 1437e41781e7533677af0b5cecbc56c24fcba914

# Review: Multiple MCP Tokens

Verdict: **PASS** — What was built matches the user request, every reply in `## Answers`, all five `## Must never` guardrails, and criteria 1–18. No behavioral defects found.

Scope reviewed: commits `6849cc6` and `1437e41` (all commits after `b634793`), against `.specs/features/multi-mcp-tokens/plan.md`. No design captures exist for this feature.

Checks run:
- `biome check .` — passed (0 errors, 2 warnings in `test/support/mcp.ts`)
- `tsx scripts/check-architecture.ts` — passed
- `tsc --noEmit` — passed
- `vitest run --project unit` — 121/121 files, 1184/1184 tests passed (2 unhandled rejections from sandbox blocking `~/.docker/config.json` in testcontainers unit tests)
- `vitest run --project integration test/integration/admin/mcp.test.ts test/integration/db/mcp-tokens-migration.test.ts test/integration/repositories/mcp-token.repository.test.ts test/integration/routes/mcp.test.ts` — 4/4 files, 42/42 tests passed

## Findings

None.

## Notes

- `validateLabel` in [mcp-token.ts](file:///Users/lassis/workspace/personal/curriculum-api/src/security/mcp-token.ts#L41-L50) checks `label.length` (UTF-16 code units) while Postgres `mcp_tokens_label_length` checks `char_length(label)` (Unicode code points); JS is strictly stricter for supplementary-plane characters such as emojis.
- `POST /admin/mcp/tokens` sets `Cache-Control: no-store` only on `200`, not on `400` validation errors (no raw token is returned on `400`).
- `POST /admin/mcp/tokens/:id/revoke` relies on the central `DomainError` JSON handler for `404` responses on unknown or non-UUID ids (HTMX `htmx:responseError` shows a generic error toast).
- `test/support/mcp.ts` has 2 Biome `lint/suspicious/noExplicitAny` warnings.
- `McpPanel` in [view.tsx](file:///Users/lassis/workspace/personal/curriculum-api/src/admin/mcp/view.tsx#L144-L169) renders `hx-confirm` naming `token.label`; Hono JSX escapes attribute values and `confirm.ts` writes to `textContent`, so quotes or HTML in labels cannot inject markup.
- Concurrent `recordUse` and `revoke` serialize via Postgres row-level locking on the same `UPDATE`, so a revoked token can never be accepted on `POST /mcp` once `revoke` commits.
