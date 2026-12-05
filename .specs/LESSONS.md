# LESSONS - auto-maintained by scripts/lessons.py

> Machine-owned. Do NOT hand-edit. Changes are overwritten on the next `lessons.py` write.
> Canonical state lives in `.specs/lessons.json`. Edit lessons only via the script.
> promote_threshold=2 distinct features · window_days=45 · quarantine_threshold=2

## Confirmed (load these at Plan/Checks)

Corroborated across multiple features. Safe to apply as guidance.

_none_

## Candidates (under observation - do NOT load as guidance yet)

Seen once or not yet corroborated. Tracked, not trusted.

### L-001 - A test that proves a value never reaches the LLM must feed that value into every input the model sees, including the Master CV body
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `llm` · harmful: 0
- features: structured-resume
- evidence: C16 resume.service.test.ts (llm)
- last seen: 2026-11-23T15:59:38Z

### L-002 - Resolve form button targets against the form as posted, before any normalization drops or reorders entries
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `admin-forms` · harmful: 0
- features: structured-resume
- evidence: F2 src/services/tailor/form.ts:78 (admin-forms)
- last seen: 2026-11-23T15:59:38Z

### L-003 - Sanitize model-returned strings per line, not only at their start, before they are rendered as markdown
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `llm` · harmful: 0
- features: structured-resume
- evidence: F3 src/services/tailor/assemble.ts:10 (llm)
- last seen: 2026-11-23T15:59:38Z

### L-004 - Validate source data against the output schema bounds before a paid model call, so a bad source fails fast instead of after retries
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `llm` · harmful: 0
- features: structured-resume
- evidence: F4 src/services/tailor/parse-cv.ts:107 (llm)
- last seen: 2026-11-23T15:59:38Z

### L-005 - When a text is sent to a model whose output is stored, the criterion must say whether the model may reuse its wording
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `llm` · harmful: 0
- features: owner-notes
- evidence: spec.md OWN-22 (F1) (llm)
- last seen: 2026-11-24T21:16:24Z

### L-006 - Count text length limits in code points and test them with astral characters at and over the limit
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `validation` · harmful: 0
- features: owner-notes
- evidence: src/services/resume.service.ts:525 (F2) (validation)
- last seen: 2026-11-24T21:16:24Z

### L-007 - Prove a data-exclusion rule against the real repository query, not a fake that already omits the data
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `repo-layer` · harmful: 0
- features: owner-notes
- evidence: test/support/recruiter-chat.fake.ts:107 (F3) (repo-layer)
- last seen: 2026-11-24T21:16:24Z

### L-008 - A check claiming several bodies or paths needs a proof that runs a test for each of them
- signal: `weak_test` · recurrence: 1 feature(s) · harmful: 0
- features: owner-notes
- evidence: tasks.md C23, C30 (F4)
- last seen: 2026-11-24T21:16:24Z

### L-009 - Validate URL schemes by the literal prefix the error message promises, not only by new URL parsing
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `validation` · harmful: 0
- features: owner-notes
- evidence: src/services/resume.service.ts:155 (F5) (validation)
- last seen: 2026-11-24T21:16:24Z

### L-010 - When replacing a rendered body with structured data, the PII warning scan must cover every printed field, not just the prose fields.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `src/services/resume.service.ts` · harmful: 0
- features: print-template
- evidence: PT-13 / Verifier F1 (src/services/resume.service.ts)
- last seen: 2026-11-28T14:16:05Z

### L-011 - A route test that compares data to the service output must seed non-empty data, or equality proves nothing.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `test/unit/admin` · harmful: 0
- features: print-template
- evidence: C3 / Verifier F2 (test/unit/admin)
- last seen: 2026-11-28T14:16:05Z

### L-012 - Run each gate command and check its own exit code; a chained 'echo OK' after redirected commands hid a lint failure.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `gates` · harmful: 0
- features: print-template
- evidence: 0ee33d1 / 012e094 (gates)
- last seen: 2026-11-28T14:16:05Z

### L-013 - When reordering a list that must keep every source entry, match by position (multiset), not by a deduped key map, and test with repeats and case variants in the source.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `src/services/tailor` · harmful: 0
- features: tailor-rewrite
- evidence: C17 / src/services/tailor/assemble.ts orderStack (src/services/tailor)
- last seen: 2026-11-28T21:44:55Z

### L-014 - A no-personal-data check on a read path must seed data written around the write guards (admin paths, items saved before the PII field existed), not only through them.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `src/mcp` · harmful: 0
- features: mcp-server
- evidence: C12 / F1 (src/mcp)
- last seen: 2026-12-05T14:34:09Z

### L-015 - On a stateless MCP endpoint, never spec behaviour that depends on the initialize request reaching a later tools/call.
- signal: `spec_deviation` · recurrence: 1 feature(s) · scope: `src/mcp` · harmful: 0
- features: mcp-server
- evidence: MCP-25 / AD-022 (src/mcp)
- last seen: 2026-12-05T14:34:09Z

### L-016 - A show-once secret page still needs its setup instructions on every visit, with a placeholder.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `src/admin` · harmful: 0
- features: mcp-server
- evidence: MCP-42 / walk (src/admin)
- last seen: 2026-12-05T14:34:09Z

## Quarantined (failed when applied - ignore)

A confirmed lesson that recurred alongside failure. Kept for the maintainer to review.

_none_
