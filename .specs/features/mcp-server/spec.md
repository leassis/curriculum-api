# MCP Server Specification

**Approved**: 2026-12-05 - user: "Approve both"

**Depends on**: `career-library`, `structured-resume`, `honest-assessment`, `short-job-description`, `owner-notes`, `tailor-pipeline` (on `main`). Touches: a new `src/routes/mcp.ts` (or `src/mcp/`), `src/container.ts`, `src/app.ts`, `src/db/schema.ts` + one new migration (serialized on `main`, AD-003), a new repository and service for the MCP token, `src/services/{career,resume}.service.ts`, a new admin page under `src/admin/settings/` (or its own folder), `GLOSSARY.md`, `README.md`, their tests.

## Problem Statement

The app tailors resumes with a cheap OpenRouter model chosen for cost. The Owner already pays for Claude Code (and has Gemini CLI), whose models write better resumes at no extra per-token cost. Today those tools cannot reach the app: the Career Library and Tailored Resumes live behind the admin login. An MCP server on the app's own HTTP API lets the Owner's agent read the Career Library, rewrite it through its markdown, and create and edit Tailored Resumes that land in the admin exactly as the app's own tailor would leave them.

## Goals

- [ ] From Claude Code or Gemini CLI, with one bearer token, the Owner reads the Career Library, saves it back as markdown, and creates a Tailored Resume that opens in the admin editor with its document, Assessment, Short Job Description, Job Analysis, Confirmed Facts and Keyword Coverage.
- [ ] A resume written through MCP passes the same rules as one written by the app's tailor: no invented items, titles, organisations, dates or Tech stack.
- [ ] No MCP tool returns a Personal Info Field value or accepts the Owner's full name or a Personal Info Field value in what it stores.
- [ ] The Owner generates, sees the state of, and revokes the token from the admin, without a redeploy.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Reading or writing Personal Info Fields or the Personal Header through MCP | User chose "Keep out + keep guard" |
| Deleting a Tailored Resume through MCP | Not picked in the write scope; delete stays in the admin |
| Writing the Profile's headline, summary, Additional Information, Looking Forward Next or prompts through MCP | User: "full write but mcp will use the mardown write" - the markdown write holds Career Items only (see Assumptions) |
| Per-item library tools (add, edit, move, remove one Career Item) | User chose the markdown write for the library |
| Calling the app's own tailor (OpenRouter) from MCP | The point is that the agent's own model writes the resume |
| Recruiter Chats, public chat, print, PDF or download through MCP | Not requested |
| Stdio transport or a direct database connection | User: "eu nao queria conectar direto no banco, eu queria que fosse por http" |
| More than one token, scopes, or OAuth | One Owner, one token; full access was asked |
| Changing the app's own tailor flow or its model | Stays as it is |
| Asking new Clarifying Questions or rewriting the resume from Confirmed Facts through MCP | The agent writes the document itself; the facts are stored for the Owner and for a later admin generation |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Transport | MCP Streamable HTTP at `POST /mcp`, stateless (no session id), JSON responses | User asked for HTTP; Claude Code (`--transport http`) and Gemini CLI (`httpUrl`) both speak it; stateless fits a serverless host | y |
| Token creation and storage | Admin page generates a random token, shows it once, the DB keeps only its SHA-256 hash; Revoke deletes it | User chose "Admin page (Recommended)" | y |
| Number of tokens | One active token; Generate replaces the old one, which stops working at once | One Owner; simplest revoke story | y |
| Resume rules | A resume written through MCP goes through the same assembly and checks as the tailor's output (items point at library items; title, organisation, dates and Tech stack copied from the library; Early Career marked by the Settings year) | User chose "Enforce same rules (Recommended)" | y |
| Personal data | No tool returns Personal Info Field values; every write is rejected when it holds the full name or a Personal Info Field value, with the admin's messages | User chose "Keep out + keep guard (Recommended)" | y |
| Write scope | Library markdown, resume create and update (document, Assessment, Short Job Description, Job Link, Recruiter Name, Resume Notes, title, company, Job Description) | User picked "Assessment + Short JD" and "Tracking fields", and the markdown write for the library | y |
| Library write | `save_career_library` takes the same markdown the admin's markdown editor saves and replaces the Career Items through `CareerService.saveMarkdown`; Profile text (headline, summary, Additional Information) is read-only through MCP | User: "full write but mcp will use the mardown write"; that markdown holds items only | y |
| Header fields of a resume created through MCP | All Personal Info Fields, as when the admin form offers none | Same default the create flow stores today; the Owner changes it in the editor | y |
| Resume `model` value | The product token of the `User-Agent` (e.g. `claude-code`), prefixed `mcp:`; `mcp:unknown` when absent (AD-022, replaces "from the `initialize` request") | The editor shows which model wrote a resume; this tells MCP resumes apart | y |
| Assessment through MCP | Optional on create and update; when given it must pass the same checks as the tailor's (score 0-100, rationale non-empty); when absent on create the resume has none | User picked "Assessment + Short JD" | y |
| Throttling the token | None | The token is 256 bits of randomness; guessing is not feasible, and the admin login throttle protects the password, not this | y |
| Job Analysis input shape | Same fields as the analysis model's output (`JobAnalysisOutputSchema`), with library item ids in `evidence_ids`; question ids `q1..q5` assigned in order, as the analysis step does | Same check (`checkAnalysis`) as the app's analysis; user: "podemos adicionar job analysis como corpo na criacao do resume?" | y |
| Confirmed Facts through MCP | Accepted as answers keyed by question id, checked like the admin's answers (500 characters, no Personal Info Field value, no full name) | User chose "Analysis + facts" | y |
| Job Analysis read back | `get_resume` returns the stored Job Analysis with library ids, its Confirmed Facts and the computed Keyword Coverage | User chose "Yes, return both (Recommended)" | y |
| Observability | Each tool call logs tool name, outcome and duration, never arguments or results | Arguments carry the Career Body and Job Descriptions | y |

**Open questions:** none - all resolved or logged above (required before the spec is confirmed).

---

## User Stories

### P1: Connect an agent with a token ⭐ MVP

**User Story**: As the Owner, I want to generate a token in the admin and paste a config into Claude Code or Gemini CLI so that my agent can call the app.

**Why P1**: Nothing else works without it.

**Acceptance Criteria**:

1. WHEN the Owner uses "Generate token" on the MCP access page while no token exists THEN the system SHALL store the SHA-256 hash of a new random token and show the token once, with a Claude Code command and a Gemini CLI `settings.json` snippet that contain it and the `/mcp` URL.
2. WHEN the Owner uses "Generate token" while a token exists THEN the system SHALL ask for confirmation and, once confirmed, replace the stored hash so that the old token gets HTTP 401 from `/mcp`.
3. WHEN the Owner uses "Revoke" and confirms THEN the system SHALL delete the stored hash and show the page in its no-token state.
4. WHILE a token exists the MCP access page SHALL show when it was created and when it was last used ("Never" when unused), and never the token itself.
5. WHEN a request to `/mcp` carries `Authorization: Bearer <token>` whose SHA-256 hash matches the stored hash THEN the system SHALL handle the MCP request and set the token's last-used time.
6. IF a request to `/mcp` has no `Authorization` header, a non-Bearer scheme, or a token whose hash does not match THEN the system SHALL respond HTTP 401 with a `WWW-Authenticate: Bearer` header and run no tool.
7. WHILE no token exists the system SHALL respond HTTP 401 to every request to `/mcp`.
8. The system SHALL compare token hashes in constant time.
9. WHEN an MCP client sends `initialize` then `tools/list` with a valid token THEN the system SHALL list the tools `get_career_library`, `save_career_library`, `list_resumes`, `get_resume`, `create_resume` and `update_resume`, each with a description and a JSON input schema.
10. WHILE the admin bundle is not loaded the system SHALL still serve `/mcp`.
11. WHILE a token exists the MCP access page SHALL show the Claude Code command and the Gemini CLI `settings.json` snippet with the `/mcp` URL and the literal `<your token>` in place of the token, on every visit.

**Independent Test**: Generate a token in the admin, run `claude mcp add` with the shown command, and see the six tools listed; revoke it and see 401.

---

### P1: Read and save the Career Library ⭐ MVP

**User Story**: As the Owner, I want my agent to read my Career Library and save a rewritten version as markdown so that I can improve my canonical CV with a better model.

**Why P1**: The tailor skill needs the library as input; the user asked for library write.

**Acceptance Criteria**:

1. WHEN the agent calls `get_career_library` THEN the system SHALL return the Profile headline, summary and Additional Information, the Career Items as the markdown the admin's markdown editor shows, and each Career Item with its id, kind, title, organisation and dates.
2. The system SHALL never include a Personal Info Field value or the Profile's full name in the result of any MCP tool.
3. WHEN the agent calls `save_career_library` with markdown THEN the system SHALL replace the Career Items exactly as saving that markdown in the admin's markdown editor does, keeping the ids of items it matches.
4. IF the markdown fails to parse THEN `save_career_library` SHALL return a tool error with the admin's message (`line <n>: <reason>`) and leave the Career Library unchanged.
5. IF the markdown holds the Owner's full name or a Personal Info Field value THEN `save_career_library` SHALL return a tool error with the admin's message and leave the Career Library unchanged.

**Independent Test**: Call `get_career_library`, change one bullet in the markdown, call `save_career_library`, and see the bullet changed on the Profile page.

---

### P1: Create a Tailored Resume ⭐ MVP

**User Story**: As the Owner, I want my agent to create a Tailored Resume from a Job Description and its own rewrite so that it opens in the admin editor ready to print, edit and share.

**Why P1**: The core of the request: "a ideia é criar um resume la".

**Acceptance Criteria**:

1. WHEN the agent calls `create_resume` with a title, a Job Description and a tailored document (headline, summary, items each naming a library item id with its text, bullets and skills, and skill groups) THEN the system SHALL store a Tailored Resume whose Resume Document is assembled from those values by the same rules as the app's tailor, and return its id and admin editor URL.
2. The system SHALL copy each item's title, organisation, dates and Tech stack entries from the library item it names, whatever the agent sends for them.
3. WHEN the stored Resume Document has an Experience item that ended in or before the Settings "Early Career up to year" THEN the system SHALL mark it Early Career, as the tailor does.
4. IF the tailored document names an id that is not a library item, or fails any check the tailor's output must pass THEN `create_resume` SHALL return a tool error naming the failed check and store nothing.
5. IF the title or Job Description is empty THEN `create_resume` SHALL return a tool error with the admin's message and store nothing.
6. IF any stored text holds the Owner's full name or a Personal Info Field value THEN `create_resume` SHALL return a tool error with the admin's message and store nothing.
7. WHERE `create_resume` is given a company, Job Link, Recruiter Name or Resume Notes the system SHALL store them under the admin's validation (Job Link starts with `http://` or `https://`; 2000, 200 and 10000 characters at most).
8. WHERE `create_resume` is given an Assessment (score, rationale, Missing Skills, Omissions) the system SHALL store it when it passes the tailor's Assessment checks, and return a tool error storing nothing when it does not.
9. WHERE `create_resume` is given a Short Job Description the system SHALL store it when it holds at most 2000 characters, and return a tool error storing nothing when it holds more.
10. WHEN a resume is created through MCP THEN the system SHALL store its model as `mcp:<client name>`, the client name being the product token of the request's `User-Agent` (characters outside `[A-Za-z0-9_.-]` removed, at most 40), or `mcp:unknown` when there is none (AD-022).
11. WHEN a resume is created through MCP THEN the system SHALL store all Personal Info Fields as its header fields.

**Independent Test**: In Claude Code, run the tailor skill on a job ad, call `create_resume`, open the returned URL and see the resume with its Fit Score and Short Job Description.

---

### P1: Job Analysis and Confirmed Facts with the resume ⭐ MVP

**User Story**: As the Owner, I want my agent to send its Job Analysis and the answers to its Clarifying Questions with the resume so that the editor's questions and Keyword Coverage work for resumes written outside the app.

**Why P1**: User: "podemos adicionar job analysis como corpo na criacao do resume?"; without it an MCP resume has empty Questions and Coverage tabs.

**Acceptance Criteria**:

1. WHERE `create_resume` or `update_resume` is given a Job Analysis the system SHALL store it as `{ version: 1, model: "mcp:<client name>", analysis, facts }` after the same check the app's analysis step runs (`checkAnalysis`), with `evidence_ids` read as library item ids.
2. IF a given Job Analysis fails that check or names an evidence id that is not a library item THEN the system SHALL return a tool error naming the failed check and store nothing.
3. WHERE `create_resume` or `update_resume` is given Confirmed Facts (answers keyed by question id) the system SHALL store them on the resume's Job Analysis after the admin's answer checks, skipping empty answers.
4. IF a Confirmed Fact is longer than 500 characters, holds a Personal Info Field value or the full name, or names a question id the Job Analysis does not have THEN the system SHALL return a tool error and store nothing.
5. IF Confirmed Facts are given with no Job Analysis in the call and none stored on the resume THEN the system SHALL return a tool error "Send a Job Analysis before its answers" and store nothing.
6. WHEN `update_resume` is given a new Job Analysis without Confirmed Facts THEN the system SHALL store it with no facts.
7. IF any text of a given Job Analysis holds the Owner's full name or a Personal Info Field value THEN the system SHALL return a tool error and store nothing.
8. WHILE a resume created through MCP has a Job Analysis and a document the editor SHALL show its Clarifying Questions, Confirmed Facts and Keyword Coverage as for one analysed by the app.

**Independent Test**: Call `create_resume` with a Job Analysis and one answer, open the editor, and see the questions with the answer and a Keyword Coverage percentage.

---

### P2: Read and update Tailored Resumes

**User Story**: As the Owner, I want my agent to list my resumes, read one and update it so that I can iterate on a resume with my agent.

**Why P2**: Creation alone covers the first pass; iteration is the next step.

**Acceptance Criteria**:

1. WHEN the agent calls `list_resumes` THEN the system SHALL return each Tailored Resume's id, title, company, Fit Score, model and last update time, newest first.
2. WHEN the agent calls `get_resume` with an id THEN the system SHALL return the resume's title, company, Job Description, Short Job Description, Job Link, Recruiter Name, Resume Notes, Resume Document (each item with the library id it came from), Assessment, model, Job Analysis (evidence by library id), Confirmed Facts and Keyword Coverage (null without a Job Analysis or a document).
3. IF `get_resume` or `update_resume` is given an id that names no resume THEN the system SHALL return a tool error "Resume not found".
4. WHEN the agent calls `update_resume` with a tailored document THEN the system SHALL replace the Resume Document under the same rules as `create_resume` (criteria 1-4 and 6 of "Create a Tailored Resume") and set the model as `create_resume` does.
5. WHEN the agent calls `update_resume` with any of title, company, Job Description, Job Link, Recruiter Name, Resume Notes, Assessment, Short Job Description, Job Analysis or Confirmed Facts THEN the system SHALL replace only those fields, under the same validation as `create_resume`.
6. IF any part of an `update_resume` call fails validation THEN the system SHALL return a tool error and leave the whole resume unchanged.

**Independent Test**: Call `get_resume`, change the headline, call `update_resume`, and see the new headline in the admin editor.

---

## Edge Cases

- IF a request to `/mcp` is a GET (server-sent stream) THEN the system SHALL respond HTTP 405, since the server is stateless and sends no server-initiated messages.
- IF the request body is not valid JSON-RPC THEN the system SHALL respond with a JSON-RPC parse or invalid-request error and run no tool.
- IF a tool is called with arguments that fail its input schema THEN the system SHALL return a tool error naming the first invalid field and change nothing.
- WHEN the Career Library is empty THEN `create_resume` SHALL return a tool error "Add Career Items to your profile before generating" and store nothing.
- WHEN `save_career_library` removes an item a Tailored Resume points at THEN the system SHALL leave that resume as it is, as the admin's markdown save does today.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| MCP-01 | P1: Connect - generate token, shown once with configs | Design | Pending |
| MCP-02 | P1: Connect - regenerate replaces, old token 401 | Design | Pending |
| MCP-03 | P1: Connect - revoke | Design | Pending |
| MCP-04 | P1: Connect - page shows created / last used, never the token | Design | Pending |
| MCP-05 | P1: Connect - valid bearer handled, last used set | Design | Pending |
| MCP-06 | P1: Connect - missing/wrong bearer 401 | Design | Pending |
| MCP-07 | P1: Connect - no token, always 401 | Design | Pending |
| MCP-08 | P1: Connect - constant-time compare | Design | Pending |
| MCP-09 | P1: Connect - initialize + tools/list six tools | Design | Pending |
| MCP-10 | P1: Connect - works without admin bundle | Design | Pending |
| MCP-11 | P1: Library - get_career_library | Design | Pending |
| MCP-42 | P1: Connect - setup snippets with placeholder on every visit | Design | Pending |
| MCP-12 | P1: Library - no personal data in any result | Design | Pending |
| MCP-13 | P1: Library - save_career_library replaces items | Design | Pending |
| MCP-14 | P1: Library - parse error unchanged | Design | Pending |
| MCP-15 | P1: Library - PII/full name rejected | Design | Pending |
| MCP-16 | P1: Create - stores assembled document, returns id + URL | Design | Pending |
| MCP-17 | P1: Create - locked fields copied from library | Design | Pending |
| MCP-18 | P1: Create - Early Career marked | Design | Pending |
| MCP-19 | P1: Create - unknown id / failed check rejected | Design | Pending |
| MCP-20 | P1: Create - empty title / JD rejected | Design | Pending |
| MCP-21 | P1: Create - PII/full name rejected | Design | Pending |
| MCP-22 | P1: Create - tracking fields validated | Design | Pending |
| MCP-23 | P1: Create - Assessment validated | Design | Pending |
| MCP-24 | P1: Create - Short JD bound | Design | Pending |
| MCP-25 | P1: Create - model `mcp:<client>` | Design | Pending |
| MCP-26 | P1: Create - all header fields | Design | Pending |
| MCP-27 | P2: Resumes - list_resumes | - | Pending |
| MCP-28 | P2: Resumes - get_resume | - | Pending |
| MCP-29 | P2: Resumes - unknown id | - | Pending |
| MCP-30 | P2: Resumes - update document | - | Pending |
| MCP-31 | P2: Resumes - update fields only | - | Pending |
| MCP-32 | P2: Resumes - all-or-nothing update | - | Pending |
| MCP-33 | Edge - GET 405, bad JSON-RPC, bad args, empty library | - | Pending |
| MCP-34 | P1: Analysis - stored after checkAnalysis | Design | Pending |
| MCP-35 | P1: Analysis - failed check / unknown evidence id rejected | Design | Pending |
| MCP-36 | P1: Analysis - Confirmed Facts stored after answer checks | Design | Pending |
| MCP-37 | P1: Analysis - bad fact rejected | Design | Pending |
| MCP-38 | P1: Analysis - facts without analysis rejected | Design | Pending |
| MCP-39 | P1: Analysis - new analysis clears facts | Design | Pending |
| MCP-40 | P1: Analysis - PII in analysis rejected | Design | Pending |
| MCP-41 | P1: Analysis - editor shows questions, facts, coverage | Design | Pending |

**Coverage:** 42 total, 0 mapped to tasks, 42 unmapped ⚠️ (tasks not written yet)

---

## Sources

- User, 2026-12-04: "eu posso carregar o curriculum usar como input no tailor-resume skill [...] para isso eu preciso de um MCP da app"
- User: "a ideia é criar um resume la"; "eu nao queria conectar direto no banco, eu queria que fosse por http a gente gera um auth bearer token"; "escopo: curriculum e resume full write"
- User answers: token "Admin page (Recommended)"; resume rules "Enforce same rules (Recommended)"; personal data "Keep out + keep guard (Recommended)"; write scope "Assessment + Short JD, Tracking fields"; library "full write but mcp will use the mardown write"; then "podemos adicionar job analysis como corpo na criacao do resume?", facts "Analysis + facts", read back "Yes, return both (Recommended)"; after the walk: "we should be able to see again how to configure the token in other agents. now it a single view", setup view "Snippets with placeholder (Recommended)"
- `GLOSSARY.md` - Career Library, Tailored Resume, Resume Document, Assessment, Short Job Description, Job Link, Recruiter Name, Resume Notes, Personal Info Field
- `src/services/career.service.ts` (`saveMarkdown`, PII guard), `src/services/resume.service.ts` (`generate`, `create`, tracking limits), `src/services/tailor/{output,finish,assemble}.ts` (tailor rules), `src/services/tailor/{analysis,answers,coverage}.ts` (Job Analysis, Confirmed Facts, Keyword Coverage)

---

## Success Criteria

- [ ] From a fresh Claude Code session, the Owner adds the server with the admin's command and creates a Tailored Resume from a job ad in one conversation, with no OpenRouter call.
- [ ] The same token and tools work from Gemini CLI with the admin's snippet.
- [ ] A resume created through MCP opens in the admin editor with Left out, Early Career, Fit Score and Short Job Description working as for a tailor-generated one.
