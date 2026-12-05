# mcp-server proofs

**HEAD**: f0a516a
**Tree**: clean
**Shell**: /bin/sh
**Result**: 53 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run int / ✓ admin mcp page > generate shows the token once with Claude Code and Gemini snippets` | pass |
| C2 | `run int / ✓ admin mcp page > regenerate asks to confirm and the old token gets 401` | pass |
| C3 | `run int / ✓ admin mcp page > revoke shows the no-token state` | pass |
| C4 | `run int / ✓ admin mcp page > shows created and last used and never the token` | pass |
| C5 | `run int / ✓ mcp route > auth > handles a valid token and records last use` | pass |
| C6 | `run int / ✓ mcp route > auth > answers 401 with WWW-Authenticate for missing, non-Bearer and wrong tokens` | pass |
| C7 | `run int / ✓ mcp route > auth > answers 401 while no token exists` | pass |
| C8 | `run unit / ✓ mcp token service > verify compares hashes with the constant-time helper` | pass |
| C9 | `run int / ✓ mcp route > tools > lists the six tools with descriptions and input schemas` | pass |
| C10 | `run unit / ✓ check-architecture > rejects src/mcp importing repositories` | pass |
| C11 | `run int / ✓ mcp route > get_career_library > returns profile text, markdown and items with ids` | pass |
| C12 | `run int / ✓ mcp route > personal data > no read tool returns personal data that was stored outside the MCP wri` | pass |
| C13 | `run int / ✓ mcp route > save_career_library > replaces the items and keeps matched ids` | pass |
| C14 | `run int / ✓ mcp route > save_career_library > returns the parse error and leaves the library unchanged` | pass |
| C15 | `run int / ✓ mcp route > save_career_library > rejects personal data and leaves the library unchanged` | pass |
| C16 | `run int / ✓ mcp route > create_resume > stores the resume and returns its id and editor URL` | pass |
| C17 | `run unit / ✓ agentDocument > copies title, organisation, dates and stack from the library` | pass |
| C18 | `run unit / ✓ resume agent writes > createFromAgent marks early career by the settings year` | pass |
| C19 | `run unit / ✓ resume agent writes > createFromAgent rejects a failed tailor check and stores nothing` | pass |
| C20 | `run unit / ✓ resume agent writes > createFromAgent rejects an empty title or job description` | pass |
| C21 | `run unit / ✓ resume agent writes > createFromAgent rejects personal data and stores nothing` | pass |
| C22 | `run unit / ✓ resume agent writes > createFromAgent validates tracking fields like the admin` | pass |
| C23 | `run unit / ✓ resume agent writes > createFromAgent stores a valid assessment and rejects an invalid one` | pass |
| C24 | `run unit / ✓ resume agent writes > createFromAgent bounds the short job description at 2000 characters` | pass |
| C25 | `run int / ✓ mcp route > create_resume > keeps only letters, digits, dots, dashes and underscores of the client` | pass |
| C26 | `run unit / ✓ resume agent writes > createFromAgent stores every personal info field as header` | pass |
| C27 | `run int / ✓ mcp route > list_resumes > returns the resumes newest first` | pass |
| C28 | `run int / ✓ mcp route > get_resume > returns the resume with its document and library ids` | pass |
| C29 | `run int / ✓ mcp route > resumes > unknown id returns Resume not found` | pass |
| C30 | `run unit / ✓ resume agent writes > updateFromAgent replaces the document under the tailor rules` | pass |
| C31 | `run unit / ✓ resume agent writes > updateFromAgent keeps the fields not given` | pass |
| C32 | `run unit / ✓ resume agent writes > updateFromAgent leaves the resume unchanged on any invalid field` | pass |
| C33 | `run int / ✓ mcp route > edge > answers 405 to GET` | pass |
| C34 | `run int / ✓ mcp route > edge > answers a JSON-RPC error to an invalid body` | pass |
| C35 | `run int / ✓ mcp route > edge > rejects invalid tool arguments and changes nothing` | pass |
| C36 | `run unit / ✓ resume agent writes > createFromAgent rejects an empty library` | pass |
| C37 | `run int / ✓ mcp route > save_career_library > leaves resumes that point at removed items unchanged` | pass |
| C38 | `run int / ✓ mcp token repository > replace keeps one row and touch matches the hash` | pass |
| C39 | `run unit / ✓ agentAnalysis > stores a checked analysis with library evidence ids` | pass |
| C40 | `run unit / ✓ agentAnalysis > rejects an unknown evidence id` | pass |
| C41 | `run unit / ✓ agentAnalysis > stores checked answers as confirmed facts and skips empty ones` | pass |
| C42 | `run unit / ✓ agentAnalysis > rejects a long answer, personal data or an unknown question id` | pass |
| C43 | `run unit / ✓ resume agent writes > updateFromAgent rejects answers without a job analysis` | pass |
| C44 | `run unit / ✓ resume agent writes > updateFromAgent stores a new analysis with no facts` | pass |
| C45 | `run unit / ✓ agentAnalysis > rejects personal data in the analysis` | pass |
| C46 | `run int / ✓ mcp route > create_resume > with a job analysis the editor shows questions, facts and coverage` | pass |
| C47 | `run int / ✓ admin mcp page > shows the setup snippets with a token placeholder on every visit` | pass |
| C48 | `run int / ✓ mcp without the admin bundle > serves /mcp and never loads the admin bundle` | pass |
| C49 | `run int / ✓ mcp route > tools > logs a call the SDK rejects as rejected, with the tool name and no argument va` | pass |
| C50 | `run unit / ✓ resume agent writes > createFromAgent rejects an unknown library id and stores nothing` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm lint` | pass |

## Output

`Run int` - exit 0

```
 ✓ |integration| test/integration/admin/mcp.test.ts > admin mcp page > shows created and last used and never the token 32ms
 ✓ |integration| test/integration/admin/mcp.test.ts > admin mcp page > answers a plain form post with the whole page 18ms
 ✓ |integration| test/integration/admin/mcp.test.ts > admin mcp page > links from the admin nav and needs the admin session 17ms
 ✓ |integration| test/integration/repositories/mcp-token.repository.test.ts > mcp token repository > get returns null while no token is stored 36ms
 ✓ |integration| test/integration/repositories/mcp-token.repository.test.ts > mcp token repository > replace stores the hash with a created time and no last use 16ms
 ✓ |integration| test/integration/repositories/mcp-token.repository.test.ts > mcp token repository > replace keeps one row and touch matches the hash 21ms
 ✓ |integration| test/integration/repositories/mcp-token.repository.test.ts > mcp token repository > replace clears the last use of the previous token 16ms
 ✓ |integration| test/integration/repositories/mcp-token.repository.test.ts > mcp token repository > delete removes the token 14ms
 ✓ |integration| test/integration/repositories/mcp-token.repository.test.ts > mcp token repository > delete with no token does nothing 11ms
 ✓ |integration| test/integration/routes/mcp-bundle.test.ts > mcp without the admin bundle > serves /mcp and never loads the admin bundle 78ms

 Test Files  4 passed (4)
      Tests  42 passed (42)
   Start at  15:33:50
   Duration  5.93s (tests 59%, import 39%, transform 2%)
```

`Run unit` - exit 0

```
 ✓ |unit| test/unit/services/resume.agent.test.ts > resume agent writes > createFromAgent stores nothing when the job analysis or answers are rejected 1ms
 ✓ |unit| test/unit/services/resume.agent.test.ts > resume agent writes > createFromAgent rejects a job analysis that holds personal data 0ms
 ✓ |unit| test/unit/services/resume.agent.test.ts > resume agent writes > updateFromAgent replaces the document under the tailor rules 2ms
 ✓ |unit| test/unit/services/resume.agent.test.ts > resume agent writes > updateFromAgent keeps the fields not given 1ms
 ✓ |unit| test/unit/services/resume.agent.test.ts > resume agent writes > updateFromAgent replaces only the given tracking, assessment and short job description 1ms
 ✓ |unit| test/unit/services/resume.agent.test.ts > resume agent writes > updateFromAgent leaves the resume unchanged on any invalid field 4ms
 ✓ |unit| test/unit/services/resume.agent.test.ts > resume agent writes > updateFromAgent rejects answers without a job analysis 0ms
 ✓ |unit| test/unit/services/resume.agent.test.ts > resume agent writes > updateFromAgent checks answers alone against the stored analysis 1ms
 ✓ |unit| test/unit/services/resume.agent.test.ts > resume agent writes > updateFromAgent stores a new analysis with no facts 1ms
 ✓ |unit| test/unit/services/resume.agent.test.ts > resume agent writes > updateFromAgent returns Resume not found for an unknown id 1ms

 Test Files  5 passed (5)
      Tests  63 passed (63)
   Start at  15:33:57
   Duration  707ms (import 71%, transform 17%, tests 10%, worker 2%)
```
