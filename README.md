# curriculum-api

An open-source backend for a personal career site. One person (the **Owner**) puts their career into it, and it gives them:

- **A public AI chat**: anyone can ask questions about the Owner's experience and get answers grounded in their career data.
- **Private recruiter chats**: a unique link (`/r/:token`) per recruiter, with a question quota, an optional expiry, and a switch to revoke it.
- **Tailored resumes**: paste a job description and the model rewrites the Owner's career data for that role. You also get a fit score, the skills the job asks for that the career does not show, and what was left out. The result is editable and prints to PDF from an A4 page.
- **An admin UI** (server-rendered HTML + HTMX) to manage the career data, personal info, prompts, models, limits, resumes and recruiter links.

One deployment serves one person. The package is a headless API: bring your own frontend, or just use the admin.

## Privacy by design

**Personal data never reaches an LLM.** Only the career content (the _Career Body_, plain markdown) is sent to the model. Name, email, phone and other personal fields are stored encrypted (`PII_ENCRYPTION_KEY`) and shown only where the Owner allows. In every prompt the Owner is just "the Candidate", and a PII guard rejects or redacts any personal value before it is stored or sent.

## Stack

TypeScript (ESM), [Hono](https://hono.dev), Drizzle ORM and PostgreSQL (schema `curriculum_api`), LLMs through [OpenRouter](https://openrouter.ai), Cloudflare Turnstile for captchas. The package is host-agnostic; `examples/node/server.ts` is a Node adapter that runs it on port `3001`.

Domain terms (Owner, Candidate, Career Body, Recruiter Chat…) are defined in [GLOSSARY.md](GLOSSARY.md).

## Prerequisites

- Node >= 22, pnpm 10 (`corepack enable`), Docker (runs the `postgres:18-alpine` dev database and the Testcontainers Postgres container the integration tests use).

## Environment

`pnpm dev` and the `pnpm db:migrate` / `pnpm db:seed` scripts load `.env` and then `.env.local` (both gitignored, both optional): values in `.env.local` win. A command run directly through `pnpm tsx src/cli.ts ...` loads no env file, so pass `--env-file=.env` (and `--env-file=.env.local`) there.

Copy `.env.example` to `.env` (gitignored) and fill every variable, no value is optional except the `MODEL_*` ones, the `TEMPERATURE_*` ones and `DATABASE_URL_UNPOOLED`:

| Variable                                                             | Notes                                                                                                                 |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                       | Local dev: `postgres://postgres:postgres@localhost:5432/curriculum` (the `pnpm db:up` container)                      |
| `DATABASE_URL_UNPOOLED`                                              | Optional: direct (non-pooled) Neon connection used only by `migrate`; falls back to `DATABASE_URL`                    |
| `OPENROUTER_API_KEY`                                                 | Real key needed for real LLM answers                                                                                  |
| `SESSION_SECRET`                                                     | >= 32 bytes: `openssl rand -base64 32`                                                                                |
| `TURNSTILE_SECRET`                                                   | Real secret for real captchas (see below)                                                                             |
| `ADMIN_PASSWORD_HASH`                                                | `printf '%s' 'your-password' \| pnpm tsx src/cli.ts hash-password` (single-quote it in `.env`, the hash contains `$`) |
| `IP_HASH_SALT`                                                       | any random string                                                                                                     |
| `PII_ENCRYPTION_KEY`                                                 | 32 bytes base64: `openssl rand -base64 32` (losing it loses stored personal info)                                     |
| `MODEL_DEFAULT`                                                      | Optional: OpenRouter model ID used by every area whose `MODEL_*` is empty                                             |
| `MODEL_PUBLIC` / `MODEL_TAILOR` / `MODEL_RECRUITER` / `MODEL_IMPORT` | OpenRouter model IDs; `MODEL_IMPORT` converts pasted CV text on the Profile page (Settings in admin override them)    |
| `TEMPERATURE_PUBLIC` / `_TAILOR` / `_RECRUITER` / `_IMPORT`          | Optional sampling temperature 0..2; Settings in admin override; unset sends none (model default)                      |
| `MODEL_ANALYZE` / `TEMPERATURE_ANALYZE`                              | Optional: model and temperature for job analysis; `MODEL_ANALYZE` falls back to the tailor model                      |

Job analysis and resume writing run as separate model calls, so allow requests of at least 120 s on the host (a long request can run both).

## Start

```bash
pnpm db:up                         # postgres:18-alpine on localhost:5432, data kept in the pgdata volume (`pnpm db:down` stops it, `docker compose down -v` wipes it)
pnpm install
pnpm db:migrate                    # uses DATABASE_URL_UNPOOLED when set, else DATABASE_URL
pnpm db:seed
pnpm dev                           # http://localhost:3001
```

`pnpm dev` first rebuilds the admin page scripts (`pnpm build:js`) so the generated files match their sources. To edit a page script (`src/admin/<page>/client.ts`), run `pnpm dev:assets` in a second terminal (rebuilds on save; reload the browser), then commit the regenerated `src/admin/static/*-js.generated.ts`. `pnpm build:assets` rebuilds CSS and scripts; `pnpm lint` fails when a generated script is stale.

Two Settings in admin (Resume section) shape the Tailored Resume: "Early Career up to year" (default 2007, `off` to disable) marks ended roles that finished in or before that year as Early Career, and "Max bullets for older roles" (1 to 10, empty for no limit) caps the bullets of the roles that are neither current nor Early Career. The tailor prompt is stored in the database: after pulling a change to `src/llm/default-prompts.ts`, run `pnpm db:seed` so the stored prompt matches the code.

After `pnpm build` the same commands exist as `node dist/cli.js <migrate|seed|hash-password|cleanup>`.

Migration `0004` drops the generated markdown of every Tailored Resume (and clears its model); rows, Job Descriptions, Custom Instructions, header fields and Recruiter Chat links stay, and each resume shows "Not generated yet" until it is generated again. It cannot be undone: do not run `migrate` against production without the Owner's go-ahead.

## URLs (port 3001)

- `/admin` - HTML/HTMX admin (login, Master CV, personal info, settings, resumes, recruiter chats)
- `/api/health` - `{"ok":true}`
- `/api/openapi.json` - OpenAPI document
- Public chat: `POST /api/public/session` then `POST /api/public/chat`, `GET /api/public/profile`
- Recruiter link: `/r/:token` on the site origin; API at `/api/r/:token` (`GET`, `POST /session`, `POST /chat`)
- MCP server: `POST /mcp` (bearer token from `/admin/mcp`), see [Connect an agent over MCP](#connect-an-agent-over-mcp)

## Connect an agent over MCP

The app serves an [MCP](https://modelcontextprotocol.io) server at `POST <basePath>/mcp` (Streamable HTTP, stateless, JSON responses) so your own agent can read the Career Library and write Tailored Resumes with its own model, with no OpenRouter call.

1. Sign in to the admin, open **MCP access** and use **Generate token**. The token is shown once and only its hash is stored; generating again or **Revoke** stops the old one at once.
2. Add the server to your agent with the commands the page shows:

   ```bash
   # Claude Code
   claude mcp add --transport http curriculum https://your-site.example/mcp \
     --header "Authorization: Bearer <token>"
   ```

   ```json
   // Gemini CLI, settings.json
   { "mcpServers": { "curriculum": {
     "httpUrl": "https://your-site.example/mcp",
     "headers": { "Authorization": "Bearer <token>" }
   } } }
   ```

Six tools are listed: `get_career_library`, `save_career_library` (the Career Items markdown of the admin editor), `list_resumes`, `get_resume`, `create_resume` and `update_resume`. Item ids are Career Item ids from `get_career_library`; title, organisation, dates and Tech stack of a resume item are copied from the library, and any text with your full name or a Personal Info Field value is rejected. No tool returns personal data. A resume created over MCP records its model as `mcp:<client>`, taken from the client's `User-Agent` (`mcp:unknown` without one). Each tool call logs only its name, outcome and duration.

## Custom print templates

The admin prints a resume (and the Profile) through a template. Without options it uses the built-in one; pass `printTemplate` to `createApp` to control the whole printed document, markup and CSS. The template is a Hono JSX component that receives `{ data, chrome }` and returns the full `<html>` page (sync or async):

- `data` is a `PrintData`: `fullName`, `header`, `headline`, `summary`, `items` (typed Career Items, no ids), `pageSize`, `empty` and `warnings`. It holds no markdown of the body and no HTML, except that an item's `text` and `bullets` keep inline markdown.
- `chrome` is the Print Chrome: the print button, back link, headers tip, warnings banner and `print.js` script, all hidden when printing. Put `{chrome}` where you want it (usually first in `<body>`), or leave it out and print from the browser menu.
- The package exports helpers: `Inline` renders inline markdown (`**strong**`, `*em*`, `` `code` ``, `[label](url)`) as escaped JSX, `Text` renders a multi-line `text` (paragraphs and `- ` lists), `dateRange(item)` gives the period text (`Jan 2020 – Present`) and `groupByKind(items)` groups items under the standard section headings.

### One template, two documents

The same `printTemplate` renders both prints. Branch on `data.document`; a template that ignores it prints the Profile like a resume (or the reverse).

|               | `data.document === "resume"` (Tailored Resume)                                 | `data.document === "profile"` (full curriculum) |
| ------------- | ------------------------------------------------------------------------------ | ----------------------------------------------- |
| Route         | `/admin/resumes/:id/print`                                                     | `/admin/profile/print`                          |
| `items`       | The resume's items, in the order the tailor chose, already trimmed for the job | The whole Career Library, every item            |
| `header`      | The fields selected for that resume                                            | Every Personal Info Field visible for print     |
| `earlyCareer` | May be `true`                                                                  | Always `false`                                  |
| Page target   | 2 pages (the Print Chrome warns above it)                                      | None                                            |
| `warnings`    | Personal Info values found in the printed text                                 | Same                                            |

The built-in template follows these conventions, and a custom one should keep them unless it has a reason not to:

- **Resume.** Early Career roles (`kind === "experience" && earlyCareer`) leave Experience and form their own section right after it, one line each: `**Title**, Company, City (years): first bullet`, with years only. `education` and `certification` items share one section, "Education & Certification", at Education's place, one line each: `**Title**, Organisation (years)`. `language` items go on a single line, `English (C1) · Portuguese (Native)`. Empty sections are left out.
- **Profile.** No merging: one section per kind through `groupByKind(items)` (Experience, Projects, Education, Certifications, Courses, Skills, Languages, Publications, Honours), each item in full with its dates, `text`, `bullets` and `skills`. Never show an Early Career section; `earlyCareer` is `false` here.
- **Both.** Print the Professional Summary (`summary`) only when it is not blank, show the placeholder when `data.empty` is `true`, and use `data.pageSize` (`"A4"` or `"Letter"`) in `@page { size }`.

`PrintItem` rules by `kind`:

- `skill_group`: `title` is the group name and `skills` its entries; there is no date, organisation or bullet.
- `language`: `title` is the language and `level` the proficiency; nothing else is set.
- `certification` and `course`: no `bullets`. `course` has no `text` worth printing either.
- `experience` and `project`: `skills` is the tech stack; `bullets` are the highlights.
- Dates: `startYear/startMonth/endYear/endMonth` can each be `null`. Use `dateRange(item)` for the full period, or `startYear` and `endYear` alone for a years-only line; when `current` is `true`, the end is "Present" (certifications: "No expiry"), never `endYear`.
- `text` and `bullets` hold inline markdown. Render them with `Text` / `Inline`, never as raw HTML.

The package only exports `Inline`, `Text`, `dateRange` and `groupByKind`. The resume-only grouping (Early Career, the merged Education & Certification, the languages line) lives inside the built-in template, so a custom template that wants it has to reimplement it from the rules above.

Templates are Hono JSX, so `hono` is a peer dependency (`^4.13.21`) of the package and must be installed in your app. Set this in the app's `tsconfig.json`:

```json
{ "compilerOptions": { "jsx": "react-jsx", "jsxImportSource": "hono/jsx" } }
```

In a React app, keep React as the default and mark only the template file with the pragma below; the template cannot import React components.

```tsx
/** @jsxImportSource hono/jsx */
import { dateRange, Inline, type PrintTemplate } from "curriculum-api";

export const MyCv: PrintTemplate = ({ data, chrome }) => (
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
            <h3>
              {i.title} · {i.organisation} · {dateRange(i)}
            </h3>
            <ul>
              {i.bullets.map((b) => (
                <li>
                  <Inline text={b} />
                </li>
              ))}
            </ul>
          </section>
        ))}
    </body>
  </html>
);

// createApp({ ...config, printTemplate: MyCv });
```

The route sends `Cache-Control: no-store` and `X-Robots-Tag: noindex` whatever the template does. If the template throws (or its promise rejects), the response is the central 500 error; there is no fallback to the built-in template.

## Tests

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm test:unit      # no database
pnpm test:int       # needs Docker; no Neon variables
```

Each `pnpm test:int` run starts one `postgres:18-alpine` container with Testcontainers, migrates it, and stops it at teardown (Testcontainers' reaper removes it if the run crashes). It never touches the dev database, so the suite cannot wipe your dev data.
Tests use a recording mock model and never call OpenRouter or Cloudflare.

## What needs a real key

- `OPENROUTER_API_KEY`: every LLM call (public chat, recruiter chat, resume generation). Without it these answer 502 `llm_unavailable`; resume generation answers 503 "Generation failed".
- `TURNSTILE_SECRET` (+ a widget token from the site): `POST /api/public/session` and `/api/r/:token/session`. For local runs Cloudflare's dummy secret `1x0000000000000000000000000000000AA` accepts any token (it still calls Cloudflare, so needs internet).
- Admin, Master CV, personal info, settings, resumes (except Generate) and recruiter link management need no external key.

## License

[MIT](LICENSE)
