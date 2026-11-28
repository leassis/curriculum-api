# Print Template Specification

**Approved**: 2026-11-28 - user: "Approve spec"

**Depends on**: `structured-resume` and `print-pdf` (merged). Touches: `src/config.ts`, `src/index.ts`, `src/services/resume.service.ts` (`PrintData`, `buildPrint`), `src/services/career/display.ts`, `src/admin/print/{routes.ts,view.tsx}`, a new print module for `Inline` and the template types, `package.json` (`hono` → `peerDependencies`), `GLOSSARY.md`, `README.md`, their tests. No schema change, no migration.

## Problem Statement

The printable resume is server-rendered by the package with one fixed layout and a fixed stylesheet (`printCss`). The only knob is `print.pageSize` (A4 or Letter). People have their own taste for how a CV looks, and today the Owner decides it for them. The API is headless, but the print view is not, so there is no way to change the layout without forking the package.

## Decision

The host application passes its own **Print Template**, a Hono JSX component, to `createApp`. When someone clicks print, the print route builds the `PrintData` (the same structure as the Resume Document), renders the host's template with it as the context, and Hono turns the JSX into the final HTML page. The browser prints that page (`window.print()` → PDF), as today.

```tsx
// host application, tsconfig: "jsx": "react-jsx", "jsxImportSource": "hono/jsx"
import { createApp, dateRange, Inline, type PrintTemplate } from "curriculum-api";

const MyCv: PrintTemplate = ({ data, chrome }) => (
  <html lang="en">
    <head>
      <title>{data.fullName}</title>
      <style>{`@page { size: ${data.pageSize}; margin: 16mm } body { font-family: Georgia }`}</style>
    </head>
    <body>
      {chrome}
      <h1>{data.fullName}</h1>
      <p>{data.headline}</p>
      {data.items
        .filter((i) => i.kind === "experience")
        .map((i) => (
          <section>
            <h3>{i.title} · {i.organisation} · {dateRange(i)}</h3>
            <ul>{i.bullets.map((b) => <li><Inline text={b} /></li>)}</ul>
          </section>
        ))}
    </body>
  </html>
);

createApp({ ...config, printTemplate: MyCv });
```

Flow: click print → `GET /admin/resumes/:id/print` → `resumes.printData(id)` → `printTemplate({ data, chrome })` → Hono renders → HTML response.

## Goals

- [ ] The host can pass a Hono JSX component that fully controls the printed document (markup and CSS).
- [ ] The component receives structured data (headline, summary, typed Career Items), never markdown of the body and never HTML.
- [ ] Without a `printTemplate`, the print view shows the same content, in the same order, with the same styling as today.
- [ ] Personal data keeps its current boundary: the Personal Header reaches only the print response, never an LLM.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Writing or uploading a template at runtime (admin textarea, database) | Executes arbitrary code with access to PII; the template is trusted host code, set at deploy |
| JSON endpoint for `PrintData`, API tokens | Different design; the template runs inside this app, so the data never has to leave it |
| Theme tokens, presets, custom CSS field in Settings | The template already owns the CSS |
| Several templates, or one chosen per resume | One template per app for now; `printTemplate` can later become a map without breaking this contract |
| React or any JSX runtime other than `hono/jsx` | The package renders with Hono; one runtime keeps `JSX.Element` one type |
| Extra template props (`faviconUrl`, `basePath`, resume-vs-profile flag) | Not needed now; adding a prop later does not break templates |
| Server-side PDF generation | Breaks the host-agnostic rule; printing stays in the browser |
| Changing `/admin/resumes/:id/download.md` | Markdown download is unrelated and keeps its behaviour |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Where the template comes from | Optional `printTemplate` in `CurriculumApiConfig` | User: "vou criar um tsx na minha aplicação e passar ele como parâmetro" | y |
| What the template receives | `{ data: PrintData, chrome: JSX.Element }`, no HTML or markdown of the body in `data` | User: "tsx + contexto (objeto) eu tenho um html no final" | y |
| Shape of `data` | Same structure as the Resume Document, see Data contract | User: "um PrintData com a mesma estrutura do resume" | y |
| `text` and `bullets` | Keep inline markdown (`**bold**`, `*em*`, `` `code` ``, `[link](url)`) | User: "text e bullets aceitam markdown inline" | y |
| Inline markdown rendering | Exported `<Inline text=… />` returns JSX elements, no `dangerouslySetInnerHTML` | No HTML in the contract; text is escaped by construction | y (approved in chat) |
| Template scope | One template for resume print and profile print | Both already share `PrintPage` | y |
| Screen chrome | Passed as a ready `chrome` element the template places anywhere or omits; the default template puts it first in `<body>` | The template returns the whole `<html>`, so the route cannot inject into it | y (grill round 1, Q1) |
| Template throws | The error reaches the central error handler (500); no fallback to the default | A silent fallback would hide a broken template | y (grill round 1, Q2) |
| Default template | Rebuilt in JSX from `PrintData` with `<Inline>`, like any host template; equivalence is checked on visible text, not bytes | `PrintData` carries no markdown, so a byte-identical markdown path would need a second, private input | y (grill round 1, Q3) |
| JSX runtime and `hono` | Templates are Hono JSX (`jsxImportSource: "hono/jsx"`); `hono` moves from `dependencies` to `peerDependencies` (`^4.13.21`) and stays in `devDependencies` | One `hono` copy in the host, so `JSX.Element` is one type and nested elements render with one runtime | y (grill round 1, Q4) |
| React host apps | Supported: only the template file uses Hono JSX, through the per-file `/** @jsxImportSource hono/jsx */` pragma; the template cannot import React components | User asked whether a React app can still use the package; answer: yes, README shows the pragma | y |
| Async template | `PrintTemplate` may return `JSX.Element` or `Promise<JSX.Element>` | Hono renders both; lets the host load an asset at render | y (grill round 1, Q5) |
| Header `key` | `header` items are `{ key, label, value }` | Lets the template pick icons or order by field | y (grill round 1, Q6) |
| Date text | The existing `dateRange(item)` is exported; the default template uses it | One source for period text (`Jan 2020 – Present`) | y (grill round 1, Q7) |
| `<Inline>` grammar | `**x**` / `__x__`, `*x*` / `_x_`, `` `x` ``, `[label](url)`; strong and em nest in each other and in a link label; `\` escapes a marker; unmatched markers stay literal; no autolink, strikethrough or images | Covers what `text` and `bullets` use; everything else shows as escaped text | y (grill round 1, Q8) |
| Bad config | `resolveConfig` throws `TypeError` when `printTemplate` is not a function, `undefined` or `null`; `null` means unset | Fail at startup, not on the first print; `x ?? null` hosts keep working | y (grill round 1, Q9; Verifier F5, user: "Yes, both" - AD-016, PT-44) |
| Extra template props | None beyond `{ data, chrome }`; the default gets `faviconUrl` through the route | Minimal contract; additions later are non-breaking | y (grill round 1, Q10) |
| Section grouping | `groupByKind(items)` is exported, returning `{ kind, section, items }[]` in the fixed kind order; the default template uses it | Hosts get the same sections and headings as the default view | y (grill round 2, Q11) |
| Multi-line `text` | Exported `<Text text=… />`: blank lines split `<p>`, consecutive `- ` lines become `<ul><li>`, each line rendered by `<Inline>`; the default template uses it for `text` | `text` holds paragraphs and lists today; `<Inline>` alone would print lists as literal dashes | y (grill round 2, Q12) |
| Glossary | Add **Print Template** and **Print Chrome** to GLOSSARY.md | New domain terms used across code and docs | y (grill round 2, Q13) |
| Response headers | The route keeps `Cache-Control: no-store` and `X-Robots-Tag: noindex` whatever the template does | The page contains the Personal Header | y |
| Template and PII | The template is trusted code of the Owner; it receives the Personal Header exactly as the print view does today | Print is the surface the `print` Visibility exists for | y |

**Open questions:** none - all resolved or logged above.

---

## Data contract

`PrintData` replaces `bodyHtml` with the structured resume. It is plain text everywhere except the inline markdown of `text` and `bullets`.

```ts
export interface PrintData {
  fullName: string;
  header: { key: string; label: string; value: string }[]; // Personal Header, resolved for print
  headline: string;
  summary: string;
  items: PrintItem[];                          // resume order
  pageSize: "A4" | "Letter";
  empty: boolean;                              // no headline, summary or items
  warnings: string[];                          // labels of Personal Info Fields found in the body
}

// CareerItem without `id` (and `sourceId`): internal references, useless for print
export interface PrintItem {
  kind:
    | "experience" | "project" | "education" | "certification" | "course"
    | "skill_group" | "language" | "publication" | "honour";
  title: string;
  organisation: string;
  location: string;
  startYear: number | null;
  startMonth: number | null;
  endYear: number | null;
  endMonth: number | null;
  current: boolean;
  text: string;       // inline markdown
  bullets: string[];  // inline markdown
  skills: string[];   // Tech stack for experience and projects
  level: string;
}

export type PrintTemplate = (props: {
  data: PrintData;
  chrome: JSX.Element;
}) => JSX.Element | Promise<JSX.Element>;
```

- Resume print: `headline`, `summary` and `items` come from the Resume Document of the Tailored Resume; `header` is filtered by the resume's selected header fields, as today.
- Profile print: `headline` and `summary` come from the Profile, `items` from the Career Library.
- `warnings` keeps its meaning: it is computed from the same content that is printed (headline, summary, items), so a Personal Info Field value pasted into a body is still flagged.

---

## User Stories

### P1: Render the host's template on print ⭐ MVP

**User Story**: As the host developer, I want to pass my own Hono JSX as `printTemplate`, so that the printed resume looks the way I design it.

**Why P1**: It is the whole feature.

**Acceptance Criteria**:

1. PT-01: WHEN `createApp` receives `printTemplate` THEN `resolveConfig` SHALL keep it and expose it on `c.var.config.printTemplate`.
2. PT-02: IF `printTemplate` is set and is not a function THEN `resolveConfig` SHALL throw a `TypeError` naming `printTemplate`.
3. PT-03: WHERE `printTemplate` is set, WHEN `GET /admin/resumes/:id/print` is requested THEN the response body SHALL be the HTML rendered from `printTemplate({ data, chrome })`, with `data` equal to `resumes.printData(id)`.
4. PT-04: WHERE `printTemplate` is set, WHEN `GET /admin/profile/print` is requested THEN the response body SHALL be the HTML rendered from `printTemplate({ data, chrome })`, with `data` equal to `resumes.profilePrintData()`.
5. PT-05: WHEN the template returns a `Promise<JSX.Element>` THEN the route SHALL respond with the HTML of the resolved element.
6. PT-06: WHEN either print route responds THEN it SHALL send `Cache-Control: no-store` and `X-Robots-Tag: noindex`, with or without a custom template.
7. PT-07: IF the template throws or its promise rejects THEN the response SHALL be the central error handler's 500, and the default template SHALL NOT be rendered.
8. PT-44: WHEN `printTemplate` is `null` THEN `resolveConfig` SHALL treat it as unset (`printTemplate` undefined, default template used) (Verifier F5, AD-016).

**Independent Test**: integration test with a test template that renders `data.fullName` and one bullet; an async one; a throwing one; a non-function config.

### P1: Structured `PrintData` ⭐ MVP

**User Story**: As the template author, I want the resume as typed items instead of markdown, so that I can group by kind and lay each item out myself.

**Why P1**: A template that only gets markdown or HTML can only restyle, not re-layout.

**Acceptance Criteria**:

1. PT-08: WHEN `printData(id)` runs THEN it SHALL return `headline`, `summary` and `items` of the Resume Document in their stored order, each item without `id` and `sourceId`.
2. PT-09: WHEN `profilePrintData()` runs THEN it SHALL return the Profile headline and summary and the Career Library items in library order.
3. PT-10: WHEN a resume has no headline, no summary and no items THEN `empty` SHALL be `true`.
4. PT-11: The `PrintData` object SHALL NOT contain a `bodyHtml` field or the rendered markdown of the body.
5. PT-12: WHEN the Personal Header is built THEN it SHALL come from `personalInfo.contactFor("print")`, filtered by the resume's header fields as today, and each entry SHALL carry `key`, `label` and `value`.
6. PT-13: WHEN a Personal Info Field value appears in the headline, summary, an item `text` or a bullet THEN `warnings` SHALL contain that field's label.

7. PT-43: WHEN a Personal Info Field value appears in an item's title, organisation, location, level or skills THEN `warnings` SHALL contain that field's label (Verifier F1).

**Independent Test**: unit tests on `buildPrint` for a resume, a profile, an empty case and a PII-in-bullet case.

### P1: `<Inline>` for inline markdown ⭐ MVP

**User Story**: As the template author, I want to render `text` and `bullets` without handling HTML, so that formatting works and nothing can inject markup.

**Why P1**: `text` and `bullets` carry inline markdown, so every template needs it.

**Acceptance Criteria**:

1. PT-14: WHEN `<Inline text="a **b** and __c__" />` renders THEN the output SHALL be `a <strong>b</strong> and <strong>c</strong>`.
2. PT-15: WHEN `<Inline text="a *b* and _c_" />` renders THEN the output SHALL be `a <em>b</em> and <em>c</em>`.
3. PT-16: WHEN the text has `` `x` `` THEN it SHALL render `<code>x</code>`, with no markdown parsed inside it.
4. PT-17: WHEN the text has `[label](https://example.com)` THEN it SHALL render `<a href="https://example.com" rel="noopener noreferrer">label</a>`.
5. PT-18: IF a link URL scheme is not `http`, `https` or `mailto` (for example `javascript:`) THEN the label SHALL render as plain text and no `<a>` SHALL be produced.
6. PT-19: WHEN strong and em nest (`**a *b***`, `*a **b***`) or appear inside a link label THEN the output SHALL nest the matching elements.
7. PT-20: WHEN a marker is escaped with `\` (`\*x\*`) THEN it SHALL render the literal character without the backslash.
8. PT-21: IF a marker has no closing pair (`a ** b`) THEN it SHALL render as literal text.
9. PT-22: IF the text contains `<script>` or any HTML THEN it SHALL be escaped and shown as text.
10. PT-23: WHEN the text has a bare URL, `~~x~~` or `![alt](src)` THEN it SHALL render as escaped literal text (no autolink, no `<del>`, no `<img>`).
11. PT-24: The package entry (`src/index.ts`) SHALL export `Inline`, `Text`, `dateRange`, `groupByKind` and the types `PrintTemplate`, `PrintData` and `PrintItem`, without statically importing `src/admin/`.

**Independent Test**: unit tests, one per criterion, rendering to string.

### P1: `<Text>` for multi-line text ⭐ MVP

**User Story**: As the template author, I want to render an item's multi-line `text` with its paragraphs and lists, so that it prints as it does today.

**Why P1**: `text` holds up to 4000 characters with paragraphs and `- ` lists; without this the default template cannot match today's view (PT-27).

**Acceptance Criteria**:

1. PT-36: WHEN `<Text text="a\n\nb" />` renders THEN the output SHALL be `<p>a</p><p>b</p>`.
2. PT-37: WHEN consecutive lines start with `- ` THEN they SHALL render as one `<ul>` with one `<li>` per line, without the `- ` prefix.
3. PT-38: WHEN a paragraph has a single line break (`a\nb`) THEN it SHALL render `a<br/>b` inside one `<p>` (Hono's serialisation, AD-015).
4. PT-39: WHEN a paragraph or list line contains inline markdown THEN it SHALL be rendered exactly as `<Inline>` renders that line (PT-14 – PT-23).
5. PT-40: IF `text` is empty or only whitespace THEN `<Text>` SHALL render nothing.

**Independent Test**: unit tests, one per criterion, rendering to string.

### P2: Default template keeps today's print view

**User Story**: As an Owner who passes no template, I want the print view to look as it does now, so that nothing regresses.

**Acceptance Criteria**:

1. PT-25: WHERE `printTemplate` is not set, both print routes SHALL render the default template.
2. PT-26: WHEN the default template renders THEN it SHALL use the current `printCss` with `@page` size from `pageSize`, the favicon from `faviconUrl`, the header block and `chrome` first in `<body>`.
3. PT-27: WHEN the default template renders a resume THEN its normalized visible text SHALL equal the normalized visible text of today's print view for the same resume (same sections, order, headings, meta lines, dates, bullets and `Stack:` lines).
4. PT-41: WHEN the default template renders items THEN it SHALL group them with `groupByKind`, skip empty groups, and use `dateRange` for periods and `<Text>` for `text`.
5. PT-45: WHEN the default template renders a language item THEN it SHALL show the title and the level on one line inside the item's `<h3>`, the level in a `level` span styled italic, normal weight, `#7f8c8d`; IF the level is empty THEN only the title SHALL show (user, 2026-11-28: "at default template put language and level at the same line").
6. PT-28: WHEN the resume is empty THEN the default template SHALL show "This resume is empty".

**Independent Test**: capture today's print view text for a fixture resume before the change; compare after.

### P2: Chrome as a ready element

**User Story**: As the template author, I want the print button, warnings banner and back link ready, so that I do not rebuild them.

**Acceptance Criteria**:

1. PT-29: WHEN the route builds `chrome` THEN it SHALL contain the "Print / Save as PDF" button, the back link, the headers tip and the `print.js` script tag.
2. PT-30: WHEN `warnings` is non-empty THEN `chrome` SHALL contain the warnings banner; WHEN it is empty THEN it SHALL NOT.
3. PT-31: The elements in `chrome` SHALL carry the `screen-only` class.
4. PT-32: IF the template omits `chrome` THEN the route SHALL still respond 200 with the template's HTML.

**Independent Test**: integration test with a template that includes `chrome` and one that does not.

### P2: Hono as a peer dependency, and docs

**User Story**: As the host developer, I want one `hono` in my app, so that my template's JSX types and the package's match.

**Acceptance Criteria**:

1. PT-33: The `package.json` SHALL list `hono` under `peerDependencies` as `^4.13.21` and under `devDependencies`, and SHALL NOT list it under `dependencies`.
2. PT-34: The README SHALL document `printTemplate`, the `jsxImportSource: "hono/jsx"` setting, `Inline`, `dateRange` and `chrome`.
3. PT-35: The README SHALL show a template file that starts with the `/** @jsxImportSource hono/jsx */` pragma, for host apps whose other files use React JSX.
4. PT-42: GLOSSARY.md SHALL define **Print Template** (the host's component that renders the print page) and **Print Chrome** (the ready screen-only element with the print button, back link, tip, warnings banner and `print.js`).

**Independent Test**: read `package.json`; build passes; `examples/node/server.ts` still starts.

---

## Edge Cases

- IF the Resume Document is missing (`document` null) THEN `items` SHALL be `[]` and `empty` SHALL be `true` (covered by PT-10).
- IF the template returns HTML without `chrome` THEN no print button appears; printing still works from the browser menu (PT-32).

---

## Implicit-requirement sweep

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | PT-02 (config type); `text` and bullets bounded by existing Career Item limits; `Inline` escapes everything (PT-22) |
| Failure / partial-failure states | PT-07 (throwing or rejecting template → 500, no fallback) |
| Idempotency / retry | N/A because print is a read-only GET |
| Auth boundaries & rate limits | N/A because both routes stay under the existing admin auth; no new route |
| Concurrency / ordering | Item order: PT-08, PT-09, PT-41 |
| Data lifecycle / expiry | PT-06 (`no-store`, `noindex`); nothing is persisted |
| Observability | N/A because errors go through the existing central handler and its logging |
| External-dependency failure | N/A because no external call; the template is in-process host code |
| State-transition integrity | N/A because no state changes |

## Architecture notes

- `PrintTemplate`, `PrintData`, `PrintItem` and `Inline` live in a print module outside `src/admin/` with no service, db or admin import, so `src/index.ts` exports them without pulling the admin bundle, and admin views import the types without breaking the lint rules.
- `routes.ts` reads `c.var.config.printTemplate ?? defaultTemplate(faviconUrl)`, builds `chrome`, awaits the template and returns `c.html(...)` with the two headers.
- `Inline` is a small, dependency-free parser for the grammar above (no `marked`), so the escaping rules stay in one place.
- `dateRange` and `groupByKind` accept any object with `kind` (and the date fields), so they work on `PrintItem` (no `id`).
- `Text` is built on `Inline` in the same module; neither uses `marked`.

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| PT-01 | P1: Render the host's template | Tasks | Pending |
| PT-02 | P1: Render the host's template | Tasks | Pending |
| PT-03 | P1: Render the host's template | Tasks | Pending |
| PT-04 | P1: Render the host's template | Tasks | Pending |
| PT-05 | P1: Render the host's template | Tasks | Pending |
| PT-06 | P1: Render the host's template | Tasks | Pending |
| PT-07 | P1: Render the host's template | Tasks | Pending |
| PT-44 | P1: Render the host's template | Tasks | Pending |
| PT-08 | P1: Structured `PrintData` | Tasks | Pending |
| PT-09 | P1: Structured `PrintData` | Tasks | Pending |
| PT-10 | P1: Structured `PrintData` | Tasks | Pending |
| PT-11 | P1: Structured `PrintData` | Tasks | Pending |
| PT-12 | P1: Structured `PrintData` | Tasks | Pending |
| PT-13 | P1: Structured `PrintData` | Tasks | Pending |
| PT-43 | P1: Structured `PrintData` | Tasks | Pending |
| PT-14 | P1: `<Inline>` | Tasks | Pending |
| PT-15 | P1: `<Inline>` | Tasks | Pending |
| PT-16 | P1: `<Inline>` | Tasks | Pending |
| PT-17 | P1: `<Inline>` | Tasks | Pending |
| PT-18 | P1: `<Inline>` | Tasks | Pending |
| PT-19 | P1: `<Inline>` | Tasks | Pending |
| PT-20 | P1: `<Inline>` | Tasks | Pending |
| PT-21 | P1: `<Inline>` | Tasks | Pending |
| PT-22 | P1: `<Inline>` | Tasks | Pending |
| PT-23 | P1: `<Inline>` | Tasks | Pending |
| PT-24 | P1: `<Inline>` | Tasks | Pending |
| PT-36 | P1: `<Text>` | Tasks | Pending |
| PT-37 | P1: `<Text>` | Tasks | Pending |
| PT-38 | P1: `<Text>` | Tasks | Pending |
| PT-39 | P1: `<Text>` | Tasks | Pending |
| PT-40 | P1: `<Text>` | Tasks | Pending |
| PT-25 | P2: Default template | Tasks | Pending |
| PT-26 | P2: Default template | Tasks | Pending |
| PT-27 | P2: Default template | Tasks | Pending |
| PT-28 | P2: Default template | Tasks | Pending |
| PT-41 | P2: Default template | Tasks | Pending |
| PT-45 | P2: Default template | Tasks | Pending |
| PT-29 | P2: Chrome | Tasks | Pending |
| PT-30 | P2: Chrome | Tasks | Pending |
| PT-31 | P2: Chrome | Tasks | Pending |
| PT-32 | P2: Chrome | Tasks | Pending |
| PT-33 | P2: Hono peer dependency, and docs | Tasks | Pending |
| PT-34 | P2: Hono peer dependency, and docs | Tasks | Pending |
| PT-35 | P2: Hono peer dependency, and docs | Tasks | Pending |
| PT-42 | P2: Hono peer dependency, and docs | Tasks | Pending |

**Coverage:** 45 total, 0 mapped to tasks.

## Success Criteria

- A host passes a 30-line TSX file and the printed resume uses its layout, with no change to this package.
- Without the option, the print view shows the same text, order and styling as today.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass.
