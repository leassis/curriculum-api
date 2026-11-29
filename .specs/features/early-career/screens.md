# Early Career screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 2

Pictures taken by the sub-agent in the built-in browser at 892x1262 (screenshots arrive scaled to 800x1131) on `/admin/resumes/a8bbb60e-.../print`. Capture 2: the Early Career heading was scrolled to the top, but the page bottom clamps the scroll, so the heading sits about 610px down; every section from the end of Experience to Languages is visible.

**Accepted by the user, 2026-11-29** ("accept the two deviations"), after round 2:
1. The certification title on `resume-p2.running.png` reads "Java Programmer", where the capture draws "Sun Certified Java Programmer". The title is the Career Library data in the dev DB, not product behaviour.
2. The pictures are 800x1131, not 892x1262: the browser tool scales its screenshots and no full-size capture was possible. They were taken in a viewport emulating 892x1262.
After round 2 the user added Personal Info Fields in the dev DB, and `resume-p1.running.png` was retaken by the author: it now draws the contact line (`email · phone`), so the p1 contact-line row below is closed in fact, though the sub-agent's verdict stays as written (no third round).

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/resume-p1.running.png` | `captures/resume-p1.png` | diverges | 1 row differs (contact line still missing) |
| `captures/resume-p2.running.png` | `captures/resume-p2.png` | diverges | 1 row differs (certification title, still shortened; Early Career years now same) |

### `captures/resume-p1.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: name `Leandro Assis` large and bold | same | |
| header: subtitle line in blue under the name | same | `Tech Lead \| Java, Spring Boot & Scalable Backend Systems` (model text; separator `\|` instead of `·`) |
| header: contact line (location, email, phone) in grey | differs | round 2: still no contact line; the subtitle goes straight to the rule. Likely cause: the contact line is built from Personal Info Fields and the dev DB profile has none set (or the print view omits it for the generated resume), not a layout issue |
| header: thin blue rule under the header | same | |
| `Professional Summary` heading (blue, bold) and paragraph | same | paragraph is 2 lines (model text; the capture's is 6 lines with numbers) |
| `Experience` heading | same | |
| role heading: bold title, italic `Org · City · dates` line | same | |
| role bullets with a dot marker, hanging indent | same | marker is a round `•`; no bold lead phrases (model text) |
| Stack line under each role | same | present, grey (allowed by Differences from the source) |
| role order: BrainsFirst, Sytac, ERIKS Digital | same | |
| page footer `Leandro Assis · 1` | same | screen view shows none (print-only footer); the toolbar, `Prints on 4 pages — the target is 2` banner and Back link are screen-only chrome from `print-template-restyle` |
| arrangement: header, Summary, Experience in one column, same order and nesting | same | |

### `captures/resume-p2.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| Experience continuation: roles Walmart eCommerce and UOL | same | Zalando and Intelipost not in this window (the resume is longer than 2 pages); Stack lines under each role |
| `Early Career` heading after Experience, blue bold | same | |
| Early Career bullets: one per role, bold title, `, Company, City (years): text` | same | Software Engineer (Crefisa) then Web Developer (Y2K), in that order, none inside Experience |
| Early Career years `(2003 – 2007)` | same | round 2: `(2003 – 2007)` and `(2000 – 2003)`, years only |
| `Education & Certification` heading, one bullet per item, bold title, `, Org (years)` | same | Bachelor of Computer Science and Postgraduate (MBA) lines match |
| certification line `Sun Certified Java Programmer, Sun Microsystems (2008)` | differs | round 2: `Java Programmer, Sun Microsystems (2008)`; the `– No expiry` is gone, but the title is still shortened (no `Sun Certified`). Likely cause: the item title stored in the dev DB / career body reads `Java Programmer` |
| no Courses section | same | none printed (model left courses out) |
| `Skills` heading with bold `Group:` entries lines | same | model's own groups (7, different titles; allowed by EC-25); one line block per group with spacing between groups, the capture packs them tight |
| `Languages` heading, one bulleted line `English (C1) · Portuguese (Native) · Dutch (A1)` | same | |
| page footer `Leandro Assis · 2` | same | print-only, not drawn on screen |
| arrangement: Experience, Early Career, Education & Certification, Skills, Languages in this order | same | |
