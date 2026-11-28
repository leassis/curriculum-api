# Print Template verification

**Verdict**: FAIL (round 1); all findings closed, proofs re-run at HEAD
**Proofs**: `proofs.md` at 3f2c451
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `config.test.ts` `keeps printTemplate on the resolved config` | yes - `toBe` identity; exposure on `c.var.config` is exercised by C3/C4 |
| C2 | `config.test.ts` `rejects a printTemplate that is not a function` | yes - `TypeError` and `/printTemplate/` |
| C3 | `print-template.test.tsx` `renders the host template on the resume print route` | no - the resume has no document, so `data` is the empty case (`items: []`, `headline: ""`); a route that dropped or replaced the items still passes |
| C4 | `print-template.test.tsx` `renders the host template on the profile print route` | yes - profile data is non-empty and compared with `toEqual` |
| C5 | `print-template.test.tsx` `awaits an async template` | yes - both routes |
| C6 | `print-template.test.tsx` `keeps no-store and noindex with and without a custom template` | yes - four route/template pairs |
| C7 | `print-template.test.tsx` `answers 500 when the template fails and does not fall back` | partly - sync throw and rejection, both routes, no default markup; does not assert the central handler's body (`Something went wrong` fragment), so a route-local `catch` returning any 500 passes |
| C8 | `resume.print-data.test.ts` `returns the resume document in stored order without ids` | yes - `toStrictEqual` on the stripped items |
| C9 | `resume.print-data.test.ts` `returns the profile headline, summary and library items` | yes |
| C10 | `resume.print-data.test.ts` `marks a resume with no content as empty` | yes - null document, blank document, and both false sides |
| C11 | `resume.print-data.test.ts` `carries no body html or markdown` | yes |
| C12 | `resume.print-data.test.ts` `builds the header with key, label and value from the print fields` | yes - order, filter and exact shape |
| C13 | `resume.print-data.test.ts` `warns about a personal info value in any printed field` | yes for the four fields PT-13 names; see Finding 1 for the printed fields it skips |
| C14 | `inline.test.tsx` `renders strong from double stars and double underscores` | yes - exact string |
| C15 | `inline.test.tsx` `renders em from single stars and single underscores` | yes |
| C16 | `inline.test.tsx` `renders code without parsing markdown inside` | yes |
| C17 | `inline.test.tsx` `renders a safe link with noopener noreferrer` | yes - https and mailto |
| C18 | `inline.test.tsx` `drops links with an unsafe scheme` | yes - mixed-case `javascript:`, `data:`, relative |
| C19 | `inline.test.tsx` `nests strong and em inside each other and inside links` | yes |
| C20 | `inline.test.tsx` `renders escaped markers literally` | yes |
| C21 | `inline.test.tsx` `keeps unmatched markers as text` | yes |
| C22 | `inline.test.tsx` `escapes html` | yes - including attribute quotes |
| C23 | `inline.test.tsx` `leaves autolinks, strikethrough and images as text` | yes |
| C24 | `package.test.ts` `exports the print api without importing admin` | yes - runtime exports, types via typecheck, import scan of `src/index.ts` and `src/print/**` |
| C25 | `print.test.tsx` `renders the default template on both routes when no template is set` | yes |
| C26 | `default-template.test.tsx` `keeps the stylesheet, favicon, header and chrome first` | yes - A4 and Letter, favicon on/off, chrome before `<header>` |
| C27 | `print-baseline.test.tsx` `keeps the visible text of the print view` | yes - fixture committed in 616d862 before any change and unchanged since |
| C28 | `default-template.test.tsx` `shows This resume is empty` | yes |
| C29 | `print-chrome.test.tsx` `holds the button, back link, tip and script` | yes |
| C30 | `print-chrome.test.tsx` `shows the warnings banner only when there are warnings` | yes |
| C31 | `print-chrome.test.tsx` `marks every element screen-only` | yes |
| C32 | `print-template.test.tsx` `responds 200 when the template omits chrome` | yes |
| C33 | `package.test.ts` `lists hono as a peer and dev dependency only` | yes |
| C34 | `package.test.ts` `documents the print template api in the readme` | yes - substring presence, adequate for a doc criterion |
| C35 | `package.test.ts` `shows the jsx pragma for react apps in the readme` | yes |
| C36 | `text.test.tsx` `splits blank lines into paragraphs` | yes |
| C37 | `text.test.tsx` `renders dash lines as one list` | yes |
| C38 | `text.test.tsx` `renders a single line break as br` | no (literal) - asserts `a<br/>b`; PT-38 fixes `a<br>b` (see Finding 3) |
| C39 | `text.test.tsx` `renders inline markdown in paragraphs and list lines` | yes - compared against `<Inline>` output |
| C40 | `text.test.tsx` `renders nothing for blank text` | yes |
| C41 | `default-template.test.tsx` `groups items by kind with dates and text` | yes - order, skipped empty groups, `dateRange` text, `<Text>` paragraphs |
| C42 | `package.test.ts` `defines Print Template and Print Chrome in the glossary` | yes |
| C43 | `resume.print-data.test.ts` `warns about a personal info value in item meta and skills` | yes - added in round 1 fix (ef8b0a5); fails without 0ee33d1 (title, organisation, location, level, skills each asserted) |
| C44 | `config.test.ts` `treats a null printTemplate as unset` | yes - added in round 1 fix (ef8b0a5); fails without 546e97c |
| C45 | `default-template.test.tsx` `shows a language and its level on one line` | yes - added after round 1 at the user's request (author-checked, not judged by the Verifier); fails without the template change |

Own examples run at 3f2c451 (throwaway test, deleted): Inline `***x***`, `[a\]b](..)`, `[[a]](..)`, `MAILTO:`, `JAVASCRIPT:`, `\u0001javascript:`, `href` with `"` and `><script>` (escaped), unclosed backtick, `snake_case_name`, `__init__`, `[x](https://a.b/(c))`, 4000-char adversarial marker runs (max 121 ms) - all correct and safe. Text: CRLF paragraphs and breaks correct; trailing `- ` gives `<p>-</p>`. Route: sync throw and rejection both reach the admin `onError` fragment with `no-store`/`noindex` kept. Config: `printTemplate: undefined` accepted, `null` throws `TypeError`. CLAUDE.md invariants: no change to the LLM path or `pii-guard`; `src/index.ts` imports no `admin/`; lint passes.

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| 1 (Medium) PII warnings no longer cover item title, organisation, location, level or skills, a regression from today and against the data contract ("computed from the same content that is printed (headline, summary, items)") | `resume.service.ts` `buildPrint`: `printed = [headline, summary, ...items.flatMap((i) => [i.text, ...i.bullets])]`. At 3f2c451 an experience with `title: "ada@example.com"`, `location: "Springfieldtown"` (both Personal Info values) gives `warnings: []`; at b203ba0 `findPii` ran over the whole rendered body, titles and meta included | Include every printed string field (`title`, `organisation`, `location`, `level`, `skills`) in `printed`; extend C13's test with a value in a title and in skills | 0ee33d1, ef8b0a5 - every printed field scanned; proved by C43 (`warns about a personal info value in item meta and skills`, appended PT-43) and C13 |
| 2 (Low) C3 proves `data` equals `printData(id)` only on an empty resume | `print-template.test.tsx` `setup` creates a resume without a document; `printData` is `{headline:"", items:[], empty:true, ...}` | Store `sampleDocumentV2()` before the request (as `resume.print-data.test.ts` does) and assert an item title appears in the HTML | e432303 - stores `sampleDocumentV2()` and asserts every item title in the host HTML; proved by C3 |
| 3 (Low, user decides) PT-38 says `a<br>b`; the output is `a<br/>b` | `text.test.tsx` asserts `<p>a<br/>b</p>`; Hono serialises void elements with `/`. Same parsed DOM, so the intent holds, but the literal criterion does not | Accept the deviation by appending a clarifying criterion (`<br>` or `<br/>`), or keep as is with the user's confirmation | 5d13169 - user: "Yes, both"; PT-38 now expects `a<br/>b` (AD-015); proved by C38 |
| 4 (Low) C7 does not prove the response is the central error handler's | Test asserts status 500 and absence of default markup only; any 500 (route-local catch, Hono default) passes | Assert the body contains `Something went wrong` (admin `onError` fragment) | e432303 - asserts the `Something went wrong` body of the admin error handler; proved by C7 |
| 5 (Low, user decides) `printTemplate: null` throws `TypeError` | `config.ts`: `printTemplate !== undefined && typeof printTemplate !== "function"`; a JS host passing `printTemplate: maybe ?? null` fails at startup. TS type excludes `null`; PT-02 "is set" is ambiguous | Decide whether `null` means unset; if so, test with `== null` and add a case | 546e97c, ef8b0a5 - user: "Yes, both"; `null` is unset (AD-016, appended PT-44); proved by C44 |
| 6 (Low) `<Text>` turns a trailing `- ` line into a paragraph with a lone dash | `<Text text={"- a\n- "} />` renders `<ul><li>a</li></ul><p>-</p>` (lines are trimmed before the `^- ` test) | Test the list prefix before trimming, or drop empty `-` lines | c56fc9d - empty `-` lines dropped; proved by C37 (`renders dash lines as one list` asserts `- a\n- ` and `- `) |
