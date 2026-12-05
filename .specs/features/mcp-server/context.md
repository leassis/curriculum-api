# MCP Server Context

**Gathered:** 2026-12-04
**Spec:** `.specs/features/mcp-server/spec.md`
**Status:** Spec awaiting approval

---

## Feature Boundary

An authenticated MCP endpoint on the app's HTTP API so the Owner's agent (Claude Code, Gemini CLI) reads and rewrites the Career Library as markdown and creates and edits Tailored Resumes, under the same rules as the app's tailor.

---

## Implementation Decisions

### Transport and auth

- HTTP, not a direct DB connection. User: "eu nao queria conectar direto no banco, eu queria que fosse por http a gente gera um auth bearer token".
- Token generated on an admin page, shown once, stored hashed, revocable. User chose "Admin page (Recommended)".

### Resume rules

- Same assembly and checks as the tailor's output. User chose "Enforce same rules (Recommended)".

### Personal data

- MCP never returns Personal Info Fields; full-name and PII guards stay on writes. User chose "Keep out + keep guard (Recommended)". The user asked why PII matters in a single-user app; answer given: the invariant keeps the Owner's own contact data away from LLM providers, and tailoring does not need it.

### Write scope

- Resume: create and update, including Assessment, Short Job Description and tracking fields. User picked "Assessment + Short JD, Tracking fields"; delete not picked.
- Library: full write through the existing markdown save. User: "full write but mcp will use the mardown write. remember we have that?"

### Agent's Discretion

None yet.

### Declined / Undiscussed Gray Areas → Assumptions

Logged in the spec's Assumptions table with `n`: one token at a time, header fields default, `mcp:<client>` model value, optional Assessment, no throttle, logging without arguments, Profile text read-only.

---

## Specific References

- `tailor-resume-to-job` skill in Claude Code is the expected producer of the rewrite.
- Gemini CLI must work with the same endpoint.

---

## Deferred Ideas

- Writing Profile headline/summary/Additional Information through MCP, if the markdown write proves not enough.
