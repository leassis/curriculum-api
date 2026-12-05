# MCP Server Design

**Spec**: `.specs/features/mcp-server/spec.md`
**Status**: Approved

---

## Architecture Overview

`/mcp` is mounted next to `/api` and `/admin` in `src/app.ts`, under `basePath`. A bearer middleware checks the token through `McpTokenService` before anything else runs. Each request builds a fresh `McpServer` and a stateless `WebStandardStreamableHTTPServerTransport` (official SDK `@modelcontextprotocol/sdk` 1.32.2, user: "Official SDK (Recommended)"), registers the six tools against `Services`, and returns `transport.handleRequest(c.req.raw)`. Tools call services only, never repositories or `db/`. The admin "MCP access" page (`src/admin/mcp/`) generates and revokes the token through the same service.

```mermaid
sequenceDiagram
    participant A as Claude Code / Gemini CLI
    participant R as /mcp route (src/routes/mcp.ts)
    participant T as McpTokenService
    participant S as McpServer (src/mcp/server.ts)
    participant C as CareerService
    participant Rs as ResumeService
    A->>R: POST /mcp, Authorization: Bearer <token>
    R->>T: verify(token)
    alt no token stored / mismatch
        T-->>R: false
        R-->>A: 401 + WWW-Authenticate: Bearer
    else match
        T-->>R: true (last_used_at set)
        R->>S: build server + stateless transport, handleRequest
        S->>C: get_career_library / save_career_library
        S->>Rs: list / get / create / update resume
        S-->>A: JSON-RPC response (JSON, no SSE)
    end
```

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| `CareerService.library()`, `markdown()`, `saveMarkdown()` | `src/services/career.service.ts` | Read and write the library exactly as the admin markdown editor does, PII guard included |
| `ProfileService.get()` | `src/services/profile.service.ts` | Headline, summary, Additional Information for `get_career_library` (full name never copied out) |
| `ResumeService.create`, `checkTracking`, `checkShortJobDescription`, `checkedLibrary`, `update` | `src/services/resume.service.ts` | Create/validate a resume; new agent methods sit beside `draft`/`store` |
| `assemble`, `markEarlyCareer`, `checkAssessment` / `finish` | `src/services/tailor/{assemble,finish,assessment}.ts` | Same rules as the tailor's output; ids map is the identity (library UUID → UUID) |
| `TailorOutputSchema` | `src/services/tailor/output.ts` | Field shapes for the tool's `tailored` input (assessment fields made optional at the tool) |
| `checkAnalysis`, `checkAnswers`, `keywordCoverage`, `StoredAnalysisSchema` | `src/services/tailor/{analysis,answers,coverage}.ts` | Job Analysis and Confirmed Facts from the agent pass the app's own checks; `get_resume` computes Keyword Coverage |
| `earlyCareerIds`, `SettingsService.earlyCareerYear()` | `src/services/tailor/layout.ts` | Early Career marking |
| `findPii`, `containsFullName` | `src/llm/pii-guard.ts`, `resume.service.ts` | Guard on every stored string |
| `requireAdmin`, admin feature folder pattern | `src/admin/settings/{routes,view}.tsx` | MCP access page |
| `hashIp`-style Web Crypto use | `src/security/ip.ts` | SHA-256 of the token |
| `test/support/{test-app,resumes,career}.ts`, `mock-llm.ts` | `test/support/` | Integration tests build the app and seed library/resumes |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| `src/app.ts` | `routes.all("/mcp", mcpHandler)` before `/admin`; static import (not admin, so no dynamic-import rule) |
| `src/container.ts` | `mcpToken: McpTokenService` built from a new `McpTokenRepository` |
| Database | New table `curriculum_api.mcp_tokens`, one migration on `main` (AD-003) |
| Admin nav | One link "MCP access" in `src/admin/layout.tsx` nav |
| `scripts/check-architecture.ts` | `src/mcp/` treated like `routes/`: may import services, not `db/`/`repositories/` (rule extended) |

---

## Components

### McpTokenRepository

- **Purpose**: Store the single token hash and its timestamps.
- **Location**: `src/repositories/mcp-token.repository.ts`
- **Interfaces**:
  - `get(): Promise<McpTokenRow | null>`
  - `replace(hash: string): Promise<McpTokenRow>` - delete all, insert one, one transaction
  - `delete(): Promise<void>`
  - `touch(hash: string): Promise<void>` - sets `last_used_at = now()` where hash matches
- **Dependencies**: `Db`
- **Reuses**: repository style of `settings.repository.ts`

### McpTokenService

- **Purpose**: Generate, describe, revoke and verify the bearer token.
- **Location**: `src/security/mcp-token.ts`
- **Interfaces**:
  - `generate(): Promise<string>` - 32 random bytes, base64url, prefixed `cmcp_`; stores SHA-256 hex; returns the plain token once
  - `status(): Promise<{ createdAt: Date; lastUsedAt: Date | null } | null>`
  - `revoke(): Promise<void>`
  - `verify(header: string | undefined): Promise<boolean>` - parses `Bearer <token>`, hashes, compares with `timingSafeEqual`-equivalent over equal-length hex, touches on success
- **Dependencies**: `McpTokenRepository`
- **Reuses**: Web Crypto as in `security/ip.ts`

### ResumeService agent methods

- **Purpose**: Create and update a resume from an agent's tailored document under the tailor's rules, all-or-nothing.
- **Location**: `src/services/resume.service.ts` (modify) + `src/services/tailor/agent.ts` (new pure function)
- **Interfaces**:
  - `agentDocument(library, tailored, earlyCareer): { ok: true; doc; assessment | null; jobDescriptionShort } | { ok: false; reason }` in `tailor/agent.ts` - identity ids map, `assemble`, `markEarlyCareer`, `checkAssessment` when assessment given
  - `agentAnalysis(library, { analysis?, answers?, stored? }, { fields, fullName, model }): StoredAnalysis` in `tailor/agent.ts` - identity ids map into `checkAnalysis`, `checkAnswers` against the given or stored questions, PII/full-name guard over every analysis string; throws `ValidationError` with the admin's messages
  - `createFromAgent(input: AgentResumeInput, model: string): Promise<Resume>` - validates title, JD, tracking, short JD, guards PII/full name, assembles; then one insert + one update inside `repo.change`-free path: validation first, so a failed check stores nothing
  - `updateFromAgent(id: string, patch: AgentResumePatch, model: string): Promise<Resume>` - validates every given field, then one `update`
- **Dependencies**: `career`, `profile`, `settings`, `personalInfo`
- **Reuses**: `create`, `checkTracking`, `checkShortJobDescription`, `checkedLibrary`, `store`-style patch

### MCP server

- **Purpose**: Define the six tools and translate `DomainError` into tool errors.
- **Location**: `src/mcp/server.ts` (tool registration), `src/mcp/tools/*.ts` (one file per tool group: `library.ts`, `resumes.ts`)
- **Interfaces**:
  - `buildMcpServer(services: Services, clientName: () => string | undefined): McpServer`
  - Each tool: zod input schema, returns `{ content: [{ type: "text", text: JSON.stringify(result) }], structuredContent }`; `DomainError` → `{ isError: true, content: [{ type: "text", text: error.message }] }`
- **Dependencies**: `@modelcontextprotocol/sdk/server/mcp.js`, `Services`
- **Reuses**: services only

### /mcp route

- **Purpose**: Auth, transport, logging.
- **Location**: `src/routes/mcp.ts`
- **Interfaces**: `mcpHandler: Handler<Env>` - 405 for GET/DELETE; 401 on failed verify; else builds server + `new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })`, `server.connect(transport)`, `transport.handleRequest(c.req.raw)`
- **Dependencies**: `McpTokenService`, `buildMcpServer`
- **Reuses**: `Env` context (`services`, `config`)

### Admin MCP access page

- **Purpose**: Generate, show status, revoke.
- **Location**: `src/admin/mcp/{routes.ts,view.tsx}`
- **Interfaces**: `GET /admin/mcp`, `POST /admin/mcp/token` (generate; `hx-confirm` when one exists), `POST /admin/mcp/token/revoke` (`hx-confirm`)
- **Dependencies**: `services.mcpToken`, `config.basePath`, request origin for the URL in snippets
- **Reuses**: settings page layout and design system components

---

## Data Models

### mcp_tokens

```typescript
// curriculum_api.mcp_tokens - at most one row
export const mcpTokens = curriculum.table("mcp_tokens", {
  id: uuid().primaryKey().defaultRandom(),
  tokenHash: text().notNull(),        // SHA-256 hex of the token
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  lastUsedAt: timestamp({ withTimezone: true }),
});
```

### Tool inputs

```typescript
interface TailoredInput {          // mirrors TailorOutputSchema, ids are library UUIDs
  headline: string;
  summary: string;
  items: { source_id: string; text: string; bullets: string[]; skills: string[] }[];
  skill_groups: { title: string; skills: string[] }[];
}
interface AssessmentInput { score: number; score_rationale: string; missing_skills: string[]; omissions: { what: string; reason: string }[] }
interface CreateResumeInput {
  title: string; job_description: string; tailored: TailoredInput;
  company?: string; job_link?: string; recruiter_name?: string; notes?: string;
  assessment?: AssessmentInput; job_description_short?: string;
  job_analysis?: JobAnalysisOutput;            // JobAnalysisOutputSchema, evidence_ids = library UUIDs
  answers?: Record<string, string>;            // q1..q5 → Confirmed Fact
}
type UpdateResumeInput = { id: string } & Partial<Omit<CreateResumeInput, never>>;
```

**Relationships**: `tailored.items[].source_id` → `CareerItem.id`. The stored resume's `model` is `mcp:<clientInfo.name>`.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| No/invalid bearer, no token stored | Route returns 401 + `WWW-Authenticate: Bearer`, server not built | Client shows auth failure |
| GET/DELETE `/mcp` | 405 `Allow: POST` | Client falls back to POST-only |
| Bad JSON-RPC | SDK transport answers JSON-RPC error | Client error |
| Tool args fail zod | SDK returns tool error naming the field | Agent retries with fixed args |
| `ValidationError` / `NotFoundError` from services | Tool result `isError: true` with the service message | Agent sees the admin's message |
| Assembly / assessment check fails | `ValidationError("Tailored document rejected: <reason>")`, nothing stored | Agent fixes and retries |
| Unexpected error | Logged; tool error "Something went wrong" (no stack, no data) | Agent retries later |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| SDK pulls express, cors, ajv, eventsource as runtime deps | `package.json` | Bigger install; `check-architecture` forbids only platform packages, not these | Import only `server/mcp.js` and `server/webStandardStreamableHttp.js`; tsdown bundles only what is imported; build size checked in T-gate |
| `ResumeService.create` inserts before generation; agent create must store nothing on failure | `src/services/resume.service.ts:246` | A half-created resume on a rejected document | `createFromAgent` validates and assembles first, then inserts; insert + update in one transaction via a new repo `insertWith(row, patch)` |
| `finish` requires an assessment; spec makes it optional | `src/services/tailor/finish.ts` | Rejecting a valid document without assessment | `agentDocument` calls `assemble` + `markEarlyCareer` and runs `checkAssessment` only when given |
| `finish` rewrites `c\d+` ids in omissions | `src/services/tailor/finish.ts` | None with UUID ids | Identity map; omissions stored as sent after checks |
| MCP-created resumes need a Job Analysis for the Questions and Keyword Coverage tabs (tailor-pipeline on `main`) | `src/services/tailor.service.ts` | Empty tabs when the agent sends none | Optional `job_analysis` and `answers` inputs (MCP-34..41); without them coverage stays null, as today |
| `checkAnalysis` rewrites `c\d+` call ids in free text to item names | `src/services/tailor/analysis.ts:214` | UUID ids are not rewritten | Identity map; text is stored as sent after the guards |
| Token in shell history / config files | Owner's machine | Leaked token = full library and resume write | Revoke on the admin page; token shown once; no read of Personal Info |
| Serverless cold start builds the McpServer per request | `src/routes/mcp.ts` | A few ms per call | Accepted: stateless is required on Vercel |

---

## Tech Decisions

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| MCP library | `@modelcontextprotocol/sdk` 1.32.2, pinned | User: "Official SDK (Recommended)" |
| Transport mode | Stateless, `enableJsonResponse: true` | No server-initiated messages; works on serverless |
| Endpoint path | `${basePath}/mcp`, not under `/api` | Keeps it out of the OpenAPI router and its JSON error handler |
| Token format | `cmcp_` + 43 base64url chars | Recognisable in secret scanners and configs |
| Ids in tools | Library UUIDs, not per-call `c1..cN` | Stable across separate read and write calls |
| Where `src/mcp/` sits in the layering | Same rules as `routes/` | Enforced by `check-architecture.ts` |
