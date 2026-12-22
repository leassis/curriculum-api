verified_sha: 36deeef29c0775072a171b79df48cbe5b1f9a598

Verdict: **PASS**

Reviewed commits `9390f1a..36deeef` (plus the 1-line status update in `.specs/features/application-timeline/plan.md`) against the user's request, all `## Answers` (Q1–Q25), all `## Must never` invariants, all `## Landing` one-way doors, all `## Surface` routes, and acceptance criteria 1–28. No design captures exist in `.specs/features/application-timeline/captures/`. Verified with `biome check`, `tsc --noEmit`, `scripts/check-architecture.ts`, `scripts/build-js.ts --check`, and the unit suite (121 files, 1185 tests passed; 2 sandbox-only unhandled rejections from Testcontainers reading `~/.docker/config.json`). The running throwaway server (`127.0.0.1:3199`) and database (`127.0.0.1:55432`) were not touched.

## Findings

None.

## Notes

- `src/admin/settings/routes.ts` (`POST /admin/settings` `reject` helper): a non-HTMX validation failure (400) renders `SettingsPage` without `statuses: await statusesProps(c)`, omitting the Application statuses section until reload (HTMX submits only swap `#settings-form` and are unaffected).
- `src/admin/resumes/client.ts`: the `htmx:beforeSwap` listener allowing 400 swaps on `#application-section` duplicates the global `data-swap-errors` handler in `src/admin/toast/client.ts` (harmless, since `#application-section` also carries `data-swap-errors`).
