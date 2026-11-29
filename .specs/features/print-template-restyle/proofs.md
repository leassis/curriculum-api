# print-template-restyle proofs

**HEAD**: 53b31e5
**Tree**: dirty - .gitignore, GLOSSARY.md, README.md, src/admin/settings/routes.ts, src/admin/settings/view.tsx
**Shell**: /bin/sh
**Result**: 52 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser captures/curriculum-p1.running.png` | pass |
| C2 | `browser captures/curriculum-p2.running.png` | pass |
| C3 | `browser captures/curriculum-p3.running.png` | pass |
| C4 | `browser captures/curriculum-p4.running.png` | pass |
| C5 | `browser captures/resume-p1.running.png` | pass |
| C6 | `browser captures/resume-p2.running.png` | pass |
| C7 | `run unit / ✓ print fonts > vendors Carlito latin and latin-ext at 400 and 700, normal and italic` | pass |
| C8 | `run unit / ✓ admin print style > declares Carlito from woff2 data URIs` | pass |
| C9 | `run unit / ✓ admin print style > sets Carlito 10.5pt with line height 1.3` | pass |
| C10 | `run unit / ✓ default print template > loads nothing from the network` | pass |
| C11 | `run unit / ✓ admin print style > styles the name left-aligned at 22pt` | pass |
| C12 | `run unit / ✓ default print template > puts the headline under the name` | pass |
| C13 | `run unit / ✓ default print template > joins contact values without labels` | pass |
| C14 | `run unit / ✓ default print template > omits the contact line without fields` | pass |
| C15 | `run unit / ✓ admin print style > closes the header with a navy rule` | pass |
| C16 | `run unit / ✓ default print template > heads the summary with Professional Summary` | pass |
| C17 | `run unit / ✓ default print template > omits Professional Summary without a summary` | pass |
| C18 | `run unit / ✓ admin print style > styles h2 in navy title case` | pass |
| C19 | `run unit / ✓ default print template > shows title, meta line, text and bullets of an experience` | pass |
| C20 | `run unit / ✓ default print template > shows a certification with meta line and text and a course with meta lin` | pass |
| C21 | `run unit / ✓ admin print style > indents bullets 12pt as a disc list` | pass |
| C22 | `run unit / ✓ default print template > shows the stack line with a bold label` | pass |
| C23 | `run unit / ✓ default print template > shows a skill group on one line` | pass |
| C24 | `run unit / ✓ default print template > shows a language with its level` | pass |
| C25 | `run unit / ✓ default print template > shows a language without a level` | pass |
| C26 | `run unit / ✓ admin print style > prints the name and page number in the footer` | pass |
| C27 | `run unit / ✓ admin print style > prints only the page number without a name` | pass |
| C28 | `run unit / ✓ admin print style > keeps the page margins for A4 and Letter` | pass |
| C29 | `run unit / ✓ admin print style > sets the page size from the setting` | pass |
| C30 | `run unit / ✓ page count > notes the page count within the target` | pass |
| C31 | `run unit / ✓ page count > warns above the target` | pass |
| C32 | `run unit / ✓ page count > never warns without a target` | pass |
| C33 | `run unit / ✓ page count > counts pages from content and page height` | pass |
| C34 | `walk - save the profile print and one tailored resume print as PDF in Chrome; the note's N equals each PDF's p` | pass (Walked) |
| C35 | `run unit / ✓ print chrome > keeps the page note hidden until the script fills it` | pass |
| C36 | `run unit / ✓ print chrome > marks every element screen-only` | pass |
| C37 | `run unit / ✓ print script > measures the page of the document it runs in` | pass |
| C38 | `run unit / ✓ default print template > shows This resume is empty` | pass |
| C39 | `run unit / ✓ print chrome > puts the warnings banner before the page note` | pass |
| C40 | `walk - print a profile whose title holds → (Sr. Software Engineer → Architect) and see the arrow in the saved ` | pass (Walked) |
| C41 | `run unit / ✓ print routes > sends the page target for resumes only` | pass |
| C42 | `run unit / ✓ security headers > lets the print pages load data: fonts and no other admin page` | pass |
| C43 | `run unit / ✓ admin print style > lets a list break between bullets but keeps a bullet whole` | pass |
| C44 | `run unit / ✓ default print template > groups items by kind in the section order` | pass |
| C45 | `run unit / ✓ default print template > renders bold inside bullets` | pass |
| C46 | `run unit / ✓ print chrome > hides everything screen-only in print` | pass |
| C47 | `run unit / ✓ admin print style > keeps a name with any line break inside the footer string` | pass |
| C48 | `run unit / ✓ print script > reads the page rule of a later sheet when an earlier sheet cannot be read` | pass |
| C49 | `run unit / ✓ print script > counts a landscape page with its own width and height` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm lint` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| test/unit/admin/page-count.test.ts > page count > warns above the target 0ms
 ✓ |unit| test/unit/admin/page-count.test.ts > page count > never warns without a target 0ms
 ✓ |unit| test/unit/print/fonts.test.ts > print fonts > vendors Carlito latin and latin-ext at 400 and 700, normal and italic 2ms
 ✓ |unit| test/unit/admin/admin-shell.test.ts > admin shell > redirects page requests without a session to login 24ms
 ✓ |unit| test/unit/admin/admin-shell.test.ts > admin shell > answers htmx requests without a session with HX-Redirect 1ms
 ✓ |unit| test/unit/print/package.test.ts > print package > exports the print api without importing admin 3ms
 ✓ |unit| test/unit/print/package.test.ts > print package > lists hono as a peer and dev dependency only 0ms
 ✓ |unit| test/unit/print/package.test.ts > print package > documents the print template api in the readme 1ms
 ✓ |unit| test/unit/print/package.test.ts > print package > shows the jsx pragma for react apps in the readme 0ms
 ✓ |unit| test/unit/print/package.test.ts > print package > defines Print Template and Print Chrome in the glossary 0ms

 Test Files  39 passed (39)
      Tests  350 passed (350)
   Start at  16:39:05
   Duration  4.69s (import 71%, tests 24%, transform 4%, worker 1%)
```
