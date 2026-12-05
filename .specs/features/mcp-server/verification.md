# MCP Server verification

**Verdict**: PASS (round 2; round 1 FAIL at 179e2c2, F1-F4 closed)
**Proofs**: `proofs.md` at 179e2c2 (round 1); round 2 by `check_proofs.py` at the HEAD in `proofs.md`
**Round 2**: rows marked "round 2" were re-judged by the orchestrator (not the code author: the code was written by batch and fix workers) from the fix commits' tests
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `admin/mcp.test.ts` `generate shows the token once with Claude Code and Gemini snippets` | yes - token verifies and answers 200, exact command and parsed Gemini JSON with the `/mcp` URL, later GET has no token |
| C2 | `admin/mcp.test.ts` `regenerate asks to confirm and the old token gets 401` | yes - `hx-confirm` text, old token 401 with `WWW-Authenticate`, new token 200 |
| C3 | `admin/mcp.test.ts` `revoke shows the no-token state` | yes - status null, only the generate form left, old token 401 |
| C4 | `admin/mcp.test.ts` `shows created and last used and never the token` | yes - `dd` values are a date and "Never", then a date after use; token absent |
| C5 | `routes/mcp.test.ts` `auth > handles a valid token and records last use` | yes - 200 and `lastUsedAt` goes from null to a Date |
| C6 | `routes/mcp.test.ts` `auth > answers 401 with WWW-Authenticate for missing, non-Bearer and wrong tokens` | yes - four header shapes, 401 + `Bearer`, library unchanged |
| C7 | `routes/mcp.test.ts` `auth > answers 401 while no token exists` | yes |
| C8 | `security/mcp-token.test.ts` `verify compares hashes with the constant-time helper` | yes - spies `timingSafeEqual`, asserts it ran for both match and mismatch on the 32-byte hashes |
| C9 | `routes/mcp.test.ts` `tools > lists the six tools with descriptions and input schemas` | yes - exact six names, description and object schema each |
| C10 | `check-architecture.test.ts` `rejects src/mcp importing repositories` | yes (round 2) - narrowed to the import rule; the bundle half moved to C48 |
| C11 | `routes/mcp.test.ts` `get_career_library > returns profile text, markdown and items with ids` | yes - exact item objects and `structuredContent` |
| C12 | `routes/mcp.test.ts` `personal data > no read tool returns personal data that was stored outside the MCP write guards` | yes (round 2) - seeds a resume via `services.resumes.create` with full name (plain and upper-case) and email in title, company, JD, recruiter name and notes, and a library item saved before its Address field existed; asserts `get_career_library`, `list_resumes`, `get_resume`, `update_resume` return none of them; redaction sits in `runTool` (`src/mcp/result.ts`), so every tool result passes through it (closed F1) |
| C13 | `routes/mcp.test.ts` `save_career_library > replaces the items and keeps matched ids` | yes |
| C14 | `routes/mcp.test.ts` `save_career_library > returns the parse error and leaves the library unchanged` | yes - `^line \d+: ` and deep-equal library |
| C15 | `routes/mcp.test.ts` `save_career_library > rejects personal data and leaves the library unchanged` | yes - full name and email, exact admin messages |
| C16 | `routes/mcp.test.ts` `create_resume > stores the resume and returns its id and editor URL` | yes |
| C17 | `tailor/agent.test.ts` `agentDocument > copies title, organisation, dates and stack from the library` | yes - forged title, organisation, dates, `current` and an extra stack entry are all replaced by the library's |
| C18 | `resume.agent.test.ts` `createFromAgent marks early career by the settings year` | yes (round 2) - through `createFromAgent`, Settings year 2019 / 2020 / 2021 gives none / the 2020 role / the 2020 role |
| C19 | `resume.agent.test.ts` `createFromAgent rejects a failed tailor check and stores nothing` | yes (round 2) - a duplicate id and a document-limit breach each reject with "Tailored document rejected" naming the check, no insert; the unknown-id half moved to C50 |
| C20 | `resume.agent.test.ts` `createFromAgent rejects an empty title or job description` | yes - exact messages, no insert |
| C21 | `resume.agent.test.ts` `createFromAgent rejects personal data and stores nothing` | yes - title, JD, headline, summary (upper-case name), notes, short JD, rationale, bullet |
| C22 | `resume.agent.test.ts` `createFromAgent validates tracking fields like the admin` | yes - trims, scheme, 2000/200/10000 bounds |
| C23 | `resume.agent.test.ts` `createFromAgent stores a valid assessment and rejects an invalid one` | yes |
| C24 | `resume.agent.test.ts` `createFromAgent bounds the short job description at 2000 characters` | yes - 2000 code points accepted, 2001 rejected |
| C25 | `routes/mcp.test.ts` `create_resume > keeps only letters, digits, dots, dashes and underscores of the client name, at most 40` | yes (round 2) - `a<b>c;d/1` -> `mcp:abcd`, `@scope/pkg` -> `mcp:scope`, `<>;/1` -> `mcp:unknown`, 60 x -> 40 x, matching AD-022 |
| C26 | `resume.agent.test.ts` `createFromAgent stores every personal info field as header` | yes - `headerFields` null and print header lists both keys |
| C27 | `routes/mcp.test.ts` `list_resumes > returns the resumes newest first` | yes |
| C28 | `routes/mcp.test.ts` `get_resume > returns the resume with its document and library ids` | yes - every listed field; the non-null analysis, facts and coverage are held by C46 |
| C29 | `routes/mcp.test.ts` `resumes > unknown id returns Resume not found` | yes - both tools, UUID and non-UUID |
| C30 | `resume.agent.test.ts` `updateFromAgent replaces the document under the tailor rules` | yes - new headline and text, library title kept, model set, bad id leaves the row unchanged |
| C31 | `resume.agent.test.ts` `updateFromAgent keeps the fields not given` | yes - whole resume deep-equal except notes and `updatedAt` |
| C32 | `resume.agent.test.ts` `updateFromAgent leaves the resume unchanged on any invalid field` | yes - eleven invalid fields, each merged with valid ones, row deep-equal after each |
| C33 | `routes/mcp.test.ts` `edge > answers 405 to GET` | yes - GET and DELETE, `Allow: POST` |
| C34 | `routes/mcp.test.ts` `edge > answers a JSON-RPC error to an invalid body` | yes - -32700 for non-JSON, -32600/-32700 for a non-RPC object, library unchanged |
| C35 | `routes/mcp.test.ts` `edge > rejects invalid tool arguments and changes nothing` | yes - names `markdown`, library unchanged |
| C36 | `resume.agent.test.ts` `createFromAgent rejects an empty library` | yes - exact message, no insert |
| C37 | `routes/mcp.test.ts` `save_career_library > leaves resumes that point at removed items unchanged` | yes |
| C38 | `repositories/mcp-token.repository.test.ts` `replace keeps one row and touch matches the hash` | yes |
| C39 | `tailor/agent-analysis.test.ts` `agentAnalysis > stores a checked analysis with library evidence ids` | yes - version 1, model, evidence ids, q1 |
| C40 | `tailor/agent-analysis.test.ts` `agentAnalysis > rejects an unknown evidence id` | yes - tag-shaped and UUID-shaped ids; the failed-check half is the next test |
| C41 | `tailor/agent-analysis.test.ts` `agentAnalysis > stores checked answers as confirmed facts and skips empty ones` | yes - trimmed q1 kept, empty q2 dropped |
| C42 | `tailor/agent-analysis.test.ts` `agentAnalysis > rejects a long answer, personal data or an unknown question id` | yes - 501 chars, email, full name, q9 |
| C43 | `resume.agent.test.ts` `updateFromAgent rejects answers without a job analysis` | yes - exact message, row unchanged |
| C44 | `resume.agent.test.ts` `updateFromAgent stores a new analysis with no facts` | yes - one stored fact becomes `[]`, model updated |
| C45 | `tailor/agent-analysis.test.ts` `agentAnalysis > rejects personal data in the analysis` | yes - email in a responsibility, lower-case full name in the title; the message does not echo the value |
| C46 | `routes/mcp.test.ts` `create_resume > with a job analysis the editor shows questions, facts and coverage` | yes - editor HTML shows question, answer and "2 of 2 must-haves (100%)"; `get_resume` returns facts, analysis and coverage |
| C47 | `admin/mcp.test.ts` `shows the setup snippets with a token placeholder on every visit` | yes (round 2) - no snippets before a token; after Generate two later GETs show the exact Claude Code command and parsed Gemini JSON with `<your token>` and `http://localhost/mcp`, never the token; revoke removes them |
| C48 | `routes/mcp-bundle.test.ts` `serves /mcp and never loads the admin bundle` | yes (round 2) - mocked `src/admin/index` counts loads: 0 after `tools/list` answers 6 tools, 1 after a control `/admin` request, so the seam is live (closed F2) |
| C49 | `routes/mcp.test.ts` `tools > logs a call the SDK rejects as rejected, with the tool name and no argument value` | yes (round 2) - bad arguments and an unknown tool each log exactly `tool`, `outcome: rejected`, `durationMs`; the argument value never appears (closed F3) |
| C50 | `resume.agent.test.ts` `createFromAgent rejects an unknown library id and stores nothing` | yes - the round-1 C19 test, unchanged |

Tally: round 1 - 41 yes, 4 partly, 1 no. Round 2 - 50 yes.

### Own examples (run at 179e2c2 as a throwaway integration test, removed)

- **MCP-12, data written outside MCP.** Profile + one item, an `Email` Personal Info Field, then `services.resumes.create({ title: "For Ada Lovelace", jobDescription: "Dear Ada Lovelace, reply to ada.private@example.com" })` and `updateOptions(..., { notes: "Mail ada.private@example.com" })` (the admin's own paths, which do not guard these fields). `get_resume` returned the email and the full name; `list_resumes` returned the full name. Then an item whose details hold `+44 20 7946 0958`, saved before a `Phone` field with that value was added: `get_career_library` returned the phone. The LLM path redacts all of these (`llm.service.ts` `redactPii`); the MCP path returns them as stored.
- **AD-021, User-Agent parsing.** `"x"*60 + "/1"` -> `mcp:` + 40 `x`; `"Mozilla/5.0 (Macintosh)"` -> `mcp:Mozilla`; `"@scope/pkg 1.0"` -> `mcp:scope`; `"ünïcode/1"` -> `mcp:ncode`; `"a<b>c;d/1"` -> `mcp:abcd`; `""` -> `mcp:unknown`. All as AD-021 states.

### Areas probed with no finding

- Bearer auth: SHA-256 of the given token vs the stored hex, both 32 bytes, `timingSafeEqual`; no header, other schemes and an empty Bearer fail before the DB read. A revoke or regenerate between `get` and `touch` lets that one in-flight request finish (touch matches nothing); the next request gets 401, which is what MCP-02/03 ask.
- All-or-nothing writes: `createFromAgent` validates everything, then one `insertWith` transaction; `updateFromAgent` validates everything, then one `update`. `agentDocument` / `agentAnalysis` identity maps reject unknown ids before `assemble` / `checkAnalysis`; skill groups keep only library skills, and their free-text titles are inside the PII guard through `itemStrings`.
- Logging: `runTool` logs `tool`, `outcome`, `durationMs`, and for a non-domain error only `error.name` (tested in `routes/mcp.test.ts`, outside the checks).
- Architecture: `UI_LAYERS` now includes `mcp/`; `pnpm lint` green in `proofs.md`.

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| F1 (High) - MCP read tools return stored text unredacted, so a Personal Info Field value or the full name reaches the agent (MCP-12, core invariant). The guard sits only on MCP writes; admin-created resumes (title, company, Job Description, notes, Recruiter Name are not PII-guarded by `create`/`updateOptions`) and library items stored before a field existed come back verbatim | `src/mcp/tools/resumes.ts:65-74,100-122`, `src/mcp/tools/library.ts:17-39`; own example above: `get_resume` and `list_resumes` returned "Ada Lovelace" and the email, `get_career_library` returned the phone. C12's test seeds only guarded data | Redact every tool result before it leaves the server, as `llm.service.ts` does for prompts (`redactPii` over `personalInfo.allValues()` plus the full name), e.g. once in `runTool`/`ok`; extend C12's test with an admin-created resume and an item stored before its field |6f11271 |
| F2 (Low) - C10 proves only the import rule; the "served without the admin bundle" half of MCP-10 has no test | `test/unit/check-architecture.test.ts:32-42` | Add a check that `src/mcp/**` and `src/routes/mcp.ts` import nothing under `admin/` (rule + test), or an app test that serves `/mcp` with the admin import failing |1254642 |
| F3 (Low) - A tool call the SDK rejects before the callback (input schema failure, unknown tool) is never logged, while the Observability decision says each tool call logs name, outcome and duration; no check names the rule | `src/mcp/result.ts:22-46` runs only inside the registered callback; C35's call produces no `mcp tool` log line | Log schema/unknown-tool rejections too (outcome `invalid`), or narrow the decision to calls that reach a tool; add a check for the logging rule |dd7f236 |
| F4 (Low) - Two decisions share the id AD-021, so the spec's MCP-25 / Assumptions reference is ambiguous | `.specs/STATE.md:168` (analyze temperature) and `.specs/STATE.md:176` (MCP User-Agent) | Renumber the MCP decision (e.g. AD-022) and update `spec.md` MCP-25, the Assumptions row and `tasks.md` |409c34b |
