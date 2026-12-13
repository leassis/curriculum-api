# Output token limits - review

Reviewed `568250f..ac22241` plus the uncommitted `plan.md` line.

## Verdict

Pass, with one low-severity finding. The three budgets are on Settings, resolve override > host > default, reach the three model calls, reject bad values and clear back to the deployment value. Tests were written, as the request asked.

Checks run: `biome check` (2 warnings, exit 0), architecture check, typecheck, unit 1127/1127, integration 148/148, build.

## Findings

### 1. A reply the provider marks as cut is still stored by analyze and generate (low, criterion 6)

Criterion 6: "IF a reply under the saved limit is cut or empty THEN the system SHALL leave the stored resume, analysis and Career Library as they were". `LlmService.generateObject` (`src/services/llm.service.ts`) never checks `finishReason`. Only the import checks `truncated`.

Probe: throwaway vitest run (scratch dir, `probe/cut.test.ts`) with the mock model returning `finishReason: "length"`.

| Input | Result |
| --- | --- |
| analyze, complete schema-valid JSON, flagged `length` | stored |
| generate (skip), complete schema-valid JSON, flagged `length` | resume stored |
| analyze, JSON cut at 200 characters, flagged `length` | `LlmUnavailableError`, nothing stored |

Real-world reach is small. A reply cut mid-JSON does not parse and is refused, and OpenRouter's response-healing docs say it cannot repair a reply truncated by the output budget. The case left is a reply whose JSON is complete when the budget runs out, where nothing is missing from the document. The behaviour predates this change. Either refuse `length` in `generateObject`, or reword criterion 6 to "cut so that it does not parse".

### Screen

The plan cites no captures and there is no `captures/` directory, so there are no inventory tables.

## Notes

- Criteria 4, 5 and 7 were checked on the running app over HTTP with a throwaway Postgres (port 55499, since removed): labels, keys and placeholders 16000/12000/16000; `0`, `-1`, `1.5`, `abc` in each field gave 400 naming the key and stored nothing; clearing deleted the override. No visual check in a browser.
- The repository has no `.env`, so the server was started from `examples/node/server.ts` with throwaway variables; the dev database was not touched.
- No upper bound, as approved; by reading, a digit string long enough to become `Infinity` would be saved and then silently ignored by `limit()` (not probed; same rule as the older limits).
- By reading, an invalid Early Career year or older-role bullets in the same submit still leaves the limits already saved (pre-existing; criterion 5 covers only bad values in the three new fields).
- By reading, `generate` with skip or answers writes the Confirmed Facts before the writer call, so they change even if that reply is cut (pre-existing, the Owner's own input).
- The new constructor arguments are passed by every caller, including `scripts/verify-*.ts`, which the plan's caller list omits.
