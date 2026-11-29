# print-template proofs

**HEAD**: bb62934
**Tree**: clean
**Shell**: /bin/sh
**Result**: 48 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run unit / ✓ config > keeps printTemplate on the resolved config` | pass |
| C2 | `run unit / ✓ config > rejects a printTemplate that is not a function` | pass |
| C3 | `run unit / ✓ print template > renders the host template on the resume print route` | pass |
| C4 | `run unit / ✓ print template > renders the host template on the profile print route` | pass |
| C5 | `run unit / ✓ print template > awaits an async template` | pass |
| C6 | `run unit / ✓ print template > keeps no-store and noindex with and without a custom template` | pass |
| C7 | `run unit / ✓ print template > answers 500 when the template fails and does not fall back` | pass |
| C8 | `run unit / ✓ resume print data > returns the resume document in stored order without ids` | pass |
| C9 | `run unit / ✓ resume print data > returns the profile headline, summary and library items` | pass |
| C10 | `run unit / ✓ resume print data > marks a resume with no content as empty` | pass |
| C11 | `run unit / ✓ resume print data > carries no body html or markdown` | pass |
| C12 | `run unit / ✓ resume print data > builds the header with key, label and value from the print fields` | pass |
| C13 | `run unit / ✓ resume print data > warns about a personal info value in any printed field` | pass |
| C14 | `run unit / ✓ Inline > renders strong from double stars and double underscores` | pass |
| C15 | `run unit / ✓ Inline > renders em from single stars and single underscores` | pass |
| C16 | `run unit / ✓ Inline > renders code without parsing markdown inside` | pass |
| C17 | `run unit / ✓ Inline > renders a safe link with noopener noreferrer` | pass |
| C18 | `run unit / ✓ Inline > drops links with an unsafe scheme` | pass |
| C19 | `run unit / ✓ Inline > nests strong and em inside each other and inside links` | pass |
| C20 | `run unit / ✓ Inline > renders escaped markers literally` | pass |
| C21 | `run unit / ✓ Inline > keeps unmatched markers as text` | pass |
| C22 | `run unit / ✓ Inline > escapes html` | pass |
| C23 | `run unit / ✓ Inline > leaves autolinks, strikethrough and images as text` | pass |
| C24 | `run unit / ✓ print package > exports the print api without importing admin` | pass |
| C25 | `run unit / ✓ admin print > renders the default template on both routes when no template is set` | pass |
| C26 | `run unit / ✓ default print template > keeps the stylesheet, favicon, header and chrome first` | pass |
| C27 | `run unit / ✓ print baseline > keeps the visible text of the print view` | pass |
| C28 | `run unit / ✓ default print template > shows This resume is empty` | pass |
| C29 | `run unit / ✓ print chrome > holds the button, back link, tip and script` | pass |
| C30 | `run unit / ✓ print chrome > shows the warnings banner only when there are warnings` | pass |
| C31 | `run unit / ✓ print chrome > marks every element screen-only` | pass |
| C32 | `run unit / ✓ print template > responds 200 when the template omits chrome` | pass |
| C33 | `run unit / ✓ print package > lists hono as a peer and dev dependency only` | pass |
| C34 | `run unit / ✓ print package > documents the print template api in the readme` | pass |
| C35 | `run unit / ✓ print package > shows the jsx pragma for react apps in the readme` | pass |
| C36 | `run unit / ✓ Text > splits blank lines into paragraphs` | pass |
| C37 | `run unit / ✓ Text > renders dash lines as one list` | pass |
| C38 | `run unit / ✓ Text > renders a single line break as br` | pass |
| C39 | `run unit / ✓ Text > renders inline markdown in paragraphs and list lines` | pass |
| C40 | `run unit / ✓ Text > renders nothing for blank text` | pass |
| C41 | `run unit / ✓ default print template > groups items by kind with dates and text` | pass |
| C42 | `run unit / ✓ print package > defines Print Template and Print Chrome in the glossary` | pass |
| C43 | `run unit / ✓ resume print data > warns about a personal info value in item meta and skills` | pass |
| C44 | `run unit / ✓ config > treats a null printTemplate as unset` | pass |
| C45 | `run unit / ✓ default print template > shows a language and its level on one line` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm lint` | pass |

## Output

`Run unit` - exit 0

```
stderr | test/unit/routes/recruiter.test.ts > recruiter chat > answers 502 llm_unavailable and gives the question back
LlmUnavailableError: The language model is unavailable
    at firstChunk (/Users/leassis/workspace/curriculum-root/curriculum-api/src/llm/first-chunk.ts:28:57)
    at LlmService.stream (/Users/leassis/workspace/curriculum-root/curriculum-api/src/services/llm.service.ts:65:20)
    at RecruiterChatService.ask (/Users/leassis/workspace/curriculum-root/curriculum-api/src/services/recruiter-chat.service.ts:258:26)
    at Object.handler (/Users/leassis/workspace/curriculum-root/curriculum-api/src/routes/recruiter.ts:81:33)
    at async dispatch (file:///Users/leassis/workspace/curriculum-root/curriculum-api/node_modules/.pnpm/hono@4.13.21/node_modules/hono/dist/compose.js:35:11)
    at async handler (file:///Users/leassis/workspace/curriculum-root/curriculum-api/node_modules/.pnpm/hono@4.13.21/node_modules/hono/dist/hono-base.js:113:35)
    at async dispatch (file:///Users/leassis/workspace/curriculum-root/curriculum-api/node_modules/.pnpm/hono@4.13.21/node_modules/hono/dist/compose.js:35:11)
    at Object.handler (/Users/leassis/workspace/curriculum-root/curriculum-api/src/middleware/require-session.ts:15:5)
    at async dispatch (file:///Users/leassis/workspace/curriculum-root/curriculum-api/node_modules/.pnpm/hono@4.13.21/node_modules/hono/dist/compose.js:35:11)
    at async handler (file:///Users/leassis/workspace/curriculum-root/curriculum-api/node_modules/.pnpm/hono@4.13.21/node_modules/hono/dist/hono-base.js:113:35) {
  code: 'llm_unavailable',
  status: 502
}
```
