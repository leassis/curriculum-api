# Print Template Restyle screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 2
**Pictures**: author's (not retaken; real Chrome PDFs of the product at 892x1262, HEAD 626af15; round 2 re-rendered the two p1 pictures with sample contact values)

Data note: the Owner's library has different text than the reference PDFs (headline, summary, roles, page breaks, resume bullets). Only styling, composition and structure are judged.

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/curriculum-p1.running.png` | `captures/curriculum-p1.png` | matches | 0 rows differ (round 2: contact line now drawn) |
| `captures/curriculum-p2.running.png` | `captures/curriculum-p2.png` | matches | 0 rows differ |
| `captures/curriculum-p3.running.png` | `captures/curriculum-p3.png` | matches | 0 rows differ |
| `captures/curriculum-p4.running.png` | `captures/curriculum-p4.png` | matches | 0 rows differ (course text left out is approved, AD-018) |
| `captures/resume-p1.running.png` | `captures/resume-p1.png` | matches | 0 rows differ (round 2: contact line now drawn) |
| `captures/resume-p2.running.png` | `captures/resume-p2.png` | matches | 0 rows differ (Early Career, Edu & Cert, languages-on-one-line approved) |

### `captures/curriculum-p1.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| name: large bold dark `h1`, left-aligned | same | |
| headline: navy, directly under the name | same | |
| contact line: grey `a · b · c` under the headline, no labels | same | round 2: grey `a · b · c` line under the headline, no labels, sample values; note: gap headline to contact line larger than the capture |
| full-width 1px navy rule closing the header | same | |
| `Professional Summary` heading: navy bold title case, then paragraph | same | |
| `Experience` heading: navy bold title case | same | |
| item: bold `h3` title, then italic grey meta line | same | note: gap between title, meta line and first bullet is larger than the capture (capture is tight) |
| bullets: indented list, bold lead phrases, inline bold rendered | same | note: marker is a larger solid disc than the capture's small light dot; indent and wrap match; gap between bullets slightly looser |
| Stack line: bold `Stack:` then grey comma list, under the bullets | same | note: larger gap above it than the capture |
| footer: `Name · 1`, bottom right, small grey | same | |
| page margins and column width | same | |

### `captures/curriculum-p2.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| bullet continuation from page 1 at the top | same | note: different text by data |
| Stack lines grey with bold label | same | note: larger gap above them |
| item headings with `→` in the title (bold `h3`, arrow shown) | same | |
| italic grey meta lines | same | note: larger gap below them |
| bullets with bold lead phrases | same | note: marker bigger/solid than capture |
| footer `Name · 2` | same | |
| page fill | same | note: page breaks earlier than the capture (data and spacing); blank band at the bottom |

### `captures/curriculum-p3.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| bullets and Stack lines continuing across items | same | note: page content differs by data/pagination |
| item headings with `→` | same | |
| meta lines italic grey | same | note: looser spacing |
| footer `Name · 3` | same | |

### `captures/curriculum-p4.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| last Experience item (title, meta, bullets, Stack) | same | note: this picture holds an earlier item than the capture (pagination) |
| `Education` heading, items: bold title, italic grey meta | same | |
| `Certifications` heading, item: bold title, italic grey meta | same | |
| `Courses` heading, items: bold title, italic grey meta | same | course text under the meta line is not drawn: approved (AD-018) |
| `Skills` heading, one line per group: bold `Title:` then comma list | same | note: group lines are separated by a gap, the capture stacks them tight; the Skills list continues on the next page |
| `Languages` heading, one line per language: bold `Title:` level | same | not in this picture, it falls on page 5 (pagination) |
| footer `Name · 4` | same | |

### `captures/resume-p1.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| name `h1` left-aligned bold | same | |
| headline navy under the name | same | |
| contact line grey under the headline | same | round 2: grey `a · b · c` line under the headline, no labels, sample values; note: gap headline to contact line larger than the capture |
| navy rule full width | same | |
| `Professional Summary` heading and paragraph | same | |
| `Experience` heading navy | same | |
| item: bold `h3`, italic grey meta line, bullets | same | note: larger gap meta line to bullets; bullets mostly plain text (fewer bold leads) by data |
| Stack line under each role | same | approved difference (AD-017); the capture draws none |
| footer `Name · 1` | same | |

### `captures/resume-p2.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| Experience items continued: bold title, italic meta, bullets | same | note: different roles on the page by data |
| `Early Career` section with one line per old role | same | not drawn: approved (AD-017); old roles print as Experience items |
| `Education & Certification` bullet section | same | not drawn: approved (AD-017); separate sections follow on later pages |
| `Skills` heading and group lines | same | not in this picture, on a later page (pagination) |
| `Languages` on one bulleted line | same | not in this picture; approved difference (one per line) |
| Stack lines grey with bold label | same | approved difference (AD-017) |
| footer `Name · 2` | same | |
