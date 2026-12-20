# Curriculum — admin design system

The admin look: light, neutral, one indigo accent. **Tailwind CSS v4**, server-rendered **Hono JSX + htmx**. It describes `src/admin/`; the code there is the reference.

| File | What it is |
|---|---|
| `theme.css` | Tokens in `@theme`, base styles, component classes. A copy of `src/admin/styles/admin.css` without the rules no view uses. |
| `tokens.json` | The same tokens as data, with usage notes. |
| `src/components.tsx` | Every component as presentation-only JSX, plus `Gallery`, which renders them all. |

Not covered: the resume and profile print pages, which have their own stylesheet (`src/print/style.ts`).

## Setup

The app compiles `admin.css` itself (`pnpm build:css`). To use `theme.css` elsewhere:

```bash
npm i -D tailwindcss @tailwindcss/cli notyf
npx @tailwindcss/cli -i ./theme.css -o ./public/app.css --watch
```

It scans `./src` (change the `@source` line). Fonts are self-hosted: put `inter.woff2`, `space-grotesk.woff2` and `jetbrains-mono.woff2` (latin variable files from the `@fontsource-variable/*` packages) in a `fonts/` folder next to the compiled CSS. The admin serves htmx and its scripts from its own origin; its CSP allows no inline handlers and no CDN.

## Screens

All under `<basePath>/admin`. `/admin` redirects to Resumes, or to Profile while the career library is empty.

| Route | Screen | Main components |
|---|---|---|
| `/login` | Sign in (`bare` layout) | `LoginCard`, `ErrorBox` |
| `/profile?tab=career\|ai` | Profile: fields, then the career library; markdown editor and import | `Tabs`, `FormCard`, `CareerToolbar`, `CareerCard`, `CareerItemForm` |
| `/settings` | Settings overrides | `FormCard`, `ModelGroup`, `Field` |
| `/personal-info` | Fields with masked values, add form | `Table`, `FormCard` |
| `/resumes` | Resume list, new resume form | `Table`, `ScoreBar`, `FormCard`, `Checks` |
| `/resumes/:id?tab=…` | Resume editor | `ResumeHead`, `Tabs` |
| ↳ `resume` | Document and rail, or nothing generated | `ResumeLayout`, `HeaderCard`, `CareerCard`, `CoverageCard`, `LeftOutCard`, `NoDocument` |
| ↳ `fit` | Fit & gaps | `FitGrid`, `CoverageCard` |
| ↳ `analysis` | Job analysis | `JobAnalysis` |
| ↳ `questions` | Clarifying questions | `Questions`, `Question` |
| ↳ `details` | Job details | `JobDetails`, `SaveBar` |
| `/chats` | Chat list, new/edit chat, test panel, stats | `ChatsLayout`, `Table`, `IconButton`, `FormCard`, `CreatedBanner`, `TestPanel`, `Stats` |
| `/chats/:id/messages` | Transcript | `BackLink`, `Transcript` |
| `/chat/:token` | Test chat as a recruiter (`/r/:token` leads here) | `PageHeader`, `ChatLog` |
| `/mcp` | Agent access token | `Definitions`, `CodeBlock`, `FormCard` |

## How to style

1. **Use a component class when one exists** (`btn`, `btn-ghost`, `btn-sm`, `btn-danger`, `icon-btn`, `card-pad`, `form-grid`, `field` + `field-label` + `input`, `table-wrap` + `table`, `badge`, `tag`).
2. **Otherwise use utilities with the tokens**: `bg-surface`, `text-muted`, `border-line`, `rounded-card`, `font-display`.
3. **No raw hex values** in views. A new colour goes into `@theme` in `admin.css`, then here.

## Rules of the look

- Cards rest on a 1px `line` border, no shadow. `shadow-raised` is for floating things: dialog, save bar, toasts.
- Indigo `primary` is for actions and the active nav item and tab.
- Score Bands: `success` ≥ 80, `warning` 60–79, `danger` < 60 (ring, meter, badge). The list's score bar stays green.
- Buttons and inputs are at least 44px tall; `btn-sm` and icon buttons are 36px. Focus is a 2px indigo outline.
- Collections are a real `<table>` or a card with rows, not a card grid.
- The root font size is 15px, so rem utilities are slightly smaller than Tailwind's defaults.

## Behaviour patterns

- **Loading:** `htmx-indicator` on the element to show, `hx-indicator` pointing at it.
- **Confirm:** `hx-confirm` opens the `ConfirmDialog`; `hx-delete`, `btn-danger` or `data-confirm-danger` turns its button red, `data-confirm-ok` names it.
- **Toasts:** mark feedback `data-toast="success|error"`; `toast.js` shows it with Notyf and CSS hides the inline copy.
- **Tabs:** real `?tab=` links.
- **Status:** `badge` + `badge-success|warning|danger|neutral`.
