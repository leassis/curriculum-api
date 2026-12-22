# Application timeline

**Approved**: 2026-12-22 - user: "segue suas recomendacoes e implementa isso num contexto novo"
**Settled mid-build:** user: "add application as a tab after job details"; user: "at the screen invert... Put the events before the form"
**Review:** sent at 36deeef
**Fix pass:** done - no changes needed
**Break the plan:** round 1 - critical: 0, high: 2 - H1 a stored zone can leave the `Intl` list after a Node upgrade (silent reset to UTC, or every Settings save refused): validation now accepts any zone `Intl.DateTimeFormat` accepts, the stored value is always an option, and the check runs in the route before any save (door 2, criteria 22, 23, Must never row 4). H2 re-saving a time in the repeated DST hour moved it 1h earlier: an unchanged wall-clock value keeps the stored instant (criterion 28). Also noted: chat expiry moves from server local time to the configured zone (Changes underneath)

## Problem

A Tailored Resume records the company, the Recruiter Name, the job link and free Notes, but nothing
about where the application stands. The Owner, looking at the resumes list or at one resume, cannot
tell which ones were sent, which have an interview booked or which ended, and keeps that in their
head or elsewhere. All admin dates are also shown in UTC (`toISOString().slice(...)`), so a date and
time the Owner enters would not read as their own clock. Evidence: the user's words, "atualmente
dentro da pagina de resumes eu nao tenho como saber [em que status] o resume esta".

When this ships the Owner records, per resume, a dated history of Application Updates (a status from
a list they manage in Settings, a date and time, a comment), sees the current status in the resumes
list, and reads every admin date in the timezone they chose.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| An Application Status name or an Application Update comment reaches an LLM, a Recruiter Chat, the print, the download or the MCP server | the data lives in its own tables; only the timeline repository reads them and only the admin resumes routes call it; tests feed a resume with a unique status and comment through each path | 10 |
| Archiving or renaming a status drops or detaches history entries | archive is a flag, rename updates one row; updates reference the status by id | 17, 19 |
| A new Application Update uses an archived status | `ApplicationService` checks the status is active on create, and on edit unless it is the entry's own current status | 4, 12 |
| A bad stored timezone breaks admin pages | `SettingsService.timezone()` returns `UTC` for a value `Intl` rejects | 24 |
| A stored timezone is reset or blocks other settings after a Node upgrade changes the zone list | validation accepts any zone `Intl.DateTimeFormat` accepts, not only listed ones; the stored value is always rendered as an option; the route checks it before saving any key | 22, 23 |
| Re-saving an entry or a chat expiry without touching its time moves it | an unchanged wall-clock value keeps the stored instant | 28 |
| A status in use is deleted from the database | FK `application_updates.status_id` `ON DELETE RESTRICT` (door 1); no delete control or route exists | 20 |

## External behavior

None - no third party is touched. Timezone data comes from the Node runtime's `Intl` (ICU), which
the repo already requires (Node >= 22).

| Behavior relied on | Verified by | Evidence |
| --- | --- | --- |
| `Intl.supportedValuesOf("timeZone")` lists IANA zones on Node 22 | sandbox | 2026-12-22: `node -e "console.log(Intl.supportedValuesOf('timeZone').length)"` printed 418 |

## Shape

This reuses the admin resumes editor (sections swapped by HTMX), the Settings page and
`SettingsService` for the timezone key, and `DomainError` for validation. Every rule (active status,
name uniqueness, lengths, ordering, current status, wall-clock to instant conversion, timezone
fallback) runs in services or in a pure lib function covered by unit tests; ordering and the current
status come from the repository query, covered by integration tests.

1. Owner submits the Application form on a resume -> `admin/resumes` routes (exists) - parse fields, hand them to the service
2. `ApplicationService` (new) - checks the status is active, comment length, converts the entered wall-clock time in the timezone from `SettingsService` (exists) to an instant
3. `ApplicationRepository` (new) - persists `application_updates` (door 1), returns the resume's timeline ordered by `occurred_at desc, created_at desc`
4. out: the Application section re-rendered by `admin/resumes/view` (exists); the resumes list reads the current status per resume on its next load
5. Owner manages statuses in Settings -> `admin/settings` routes (exists) -> `ApplicationService` -> `ApplicationRepository`, persists `application_statuses` (door 1)
6. Owner saves a timezone -> `admin/settings` routes (exists) -> `SettingsService` (exists), persists key `admin.timezone` (door 2); every admin view formats dates with it

```mermaid
sequenceDiagram
    participant O as Owner (browser)
    participant R as admin/resumes, admin/settings routes
    participant A as ApplicationService
    participant S as SettingsService
    participant P as ApplicationRepository
    participant V as admin/resumes/view
    O->>R: 1. POST update (statusId, occurredAt, comment)
    R->>A: 2. add(resumeId, input)
    A->>S: 2. timezone()
    A->>P: 3. insert, timeline(resumeId)
    R->>V: 4. timeline, statuses, timezone
    V-->>O: 4. Application section HTML
    O->>R: 5. statuses add / rename / move / archive
    R->>A: 5.
    A->>P: 5.
    O->>R: 6. POST /admin/settings admin.timezone
    R->>S: 6. set
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | new terms Application Status, Application Update, Application Timeline in GLOSSARY.md; nothing existing changes meaning |
| stored data | migration creates two tables and inserts the six default statuses; existing resumes get no updates (no backfill) |
| readers | resumes list (new Status column), resume editor (new section), Settings (two new sections). Every admin date display: resumes list and editor `day()` in `src/admin/resumes/view.tsx`, `stamp` in `src/admin/chats/view.tsx`, `src/admin/chats/messages/view.tsx`, `src/admin/mcp/view.tsx` - criterion 25 |
| behaviour | a Recruiter Chat expiry is read today in the server's local time; after this, in `admin.timezone` (UTC until set). On a UTC host nothing changes; on a non-UTC host an expiry typed before the Owner sets a timezone is read in UTC |
| shared code | `RecruiterChatService.checkInput` parses `expiresAt` with `new Date(text)` (server local time) and `localInput` in `src/admin/chats/view.tsx` formats with server local getters - both move to the configured timezone (criterion 26); callers: `src/admin/chats/routes.ts`, `test/unit/admin/chats*.test.tsx`, `test/integration/routes/recruiter-chat.test.ts`. `SETTINGS_KEYS` gains `admin.timezone` - readers: `SettingsService.set`, `admin/settings/routes`, `test/unit/admin/settings.test.tsx`. `src/container.ts` builds the new repository and service; views receive a timezone prop |

```mermaid
erDiagram
    tailored_resumes ||--o{ application_updates : "has"
    application_statuses ||--o{ application_updates : "labels"
    settings ||--o| timezone : "admin.timezone"
```

New: `application_statuses`, `application_updates`, and the relations above. One-way constraints:
`application_updates.resume_id` FK `ON DELETE CASCADE`; `application_updates.status_id` FK
`ON DELETE RESTRICT`; `lower(name)` unique on `application_statuses` (door 1).

```mermaid
stateDiagram-v2
    [*] --> Active : added in Settings, or seeded by the migration
    Active --> Archived : Archive
    Archived --> Active : Unarchive
```

## Surface

All routes are admin HTMX routes under `/admin`; `Who`: the signed-in Owner. Others get the
existing `requireAdmin` answer: 303 to login for a page, 401 with `HX-Redirect` for HTMX.
Validation errors are 400 `validation_error`; an id that does not exist, or an update id that is
not on that resume, is 404 `not_found`.

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `POST /admin/resumes/:id/application` | `statusId`, `occurredAt` (`YYYY-MM-DDTHH:mm`), `comment` | Application section HTML | 200, 400, 404, 303/401 | Owner |
| `GET /admin/resumes/:id/application/:updateId/edit` | - | entry edit form HTML | 200, 404, 303/401 | Owner |
| `GET /admin/resumes/:id/application` | - | Application section HTML (Cancel) | 200, 404, 303/401 | Owner |
| `PUT /admin/resumes/:id/application/:updateId` | same as POST | Application section HTML | 200, 400, 404, 303/401 | Owner |
| `DELETE /admin/resumes/:id/application/:updateId` | - | Application section HTML | 200, 404, 303/401 | Owner |
| `POST /admin/settings/statuses` | `name` | statuses section HTML | 200, 400, 303/401 | Owner |
| `PUT /admin/settings/statuses/:statusId` | `name` | statuses section HTML | 200, 400, 404, 303/401 | Owner |
| `POST /admin/settings/statuses/:statusId/move` | `direction` (`up`/`down`) | statuses section HTML | 200, 400, 404, 303/401 | Owner |
| `POST /admin/settings/statuses/:statusId/archive` and `/unarchive` | - | statuses section HTML | 200, 404, 303/401 | Owner |
| `POST /admin/settings` (exists) | gains `admin.timezone` | Settings page HTML, as today | 200, 400, 303/401 | Owner |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Two tables in schema `curriculum_api`, one migration that also seeds | `application_statuses(id uuid pk, name text not null, sort_order integer not null, archived_at timestamptz null, created_at)` with unique index on `lower(name)`; `application_updates(id uuid pk, resume_id uuid not null fk tailored_resumes on delete cascade, status_id uuid not null fk application_statuses on delete restrict, occurred_at timestamptz not null, comment text not null default '' check char_length <= 2000, created_at timestamptz not null default now())`, index `(resume_id, occurred_at desc, created_at desc)`. Seed rows Applied, Interview scheduled, Technical interview, Offer, Rejected, Withdrawn, sort_order 0-5 | a JSON list in a `settings` key with the status name copied into each update: a rename would not reach old entries and nothing stops a status in use from vanishing (user chose the table, Q2) |
| 2. Settings key and its meaning across the admin | `admin.timezone` = any zone name `new Intl.DateTimeFormat("en", { timeZone })` accepts (the select offers `UTC` plus `Intl.supportedValuesOf("timeZone")` plus the stored value); absent or rejected means `UTC`; every admin date shown and every admin date-time input read uses it. Recorded as ADR `docs/adr/0004-admin-timezone.md` in the build | wall-clock time stored without zone: user chose timestamptz plus a timezone setting (Q9) |
| 3. Wall-clock to instant conversion with no new dependency | a pure function in `src/lib/` that resolves `YYYY-MM-DDTHH:mm` in a zone using `Intl.DateTimeFormat` offsets with the `compatible` rule (gap: shift forward; repeat: earlier instant) | adding `date-fns-tz` / a Temporal polyfill: a new runtime dependency for one function |

- Nothing else in this change is hard to reverse

## Criteria

### S1: The Owner records an Application Update on a resume (P1)

The thinnest path: seeded statuses, add an entry, see it in the editor and as the current status in the list.

**Acceptance Criteria**

1. WHEN the migration runs THEN the system SHALL create the Application Statuses "Applied", "Interview scheduled", "Technical interview", "Offer", "Rejected", "Withdrawn", in that order, none archived
   - empty database → those six; database with resumes → those six, resumes and their fields unchanged
2. WHEN the Owner opens a resume editor THEN the system SHALL show an "Application" section with a form (a status select listing active statuses in order, a "When" date-time input prefilled with the current time in the configured timezone, an optional "Comment" textarea, an "Add update" button) and the Application Timeline, most recent first; with no entries it SHALL show "No application updates yet."
3. WHEN the Owner submits the form with valid values THEN the system SHALL store the Application Update and re-render the section with the new entry showing the status name, the date-time as `YYYY-MM-DD HH:mm` in the configured timezone, and the comment with its line breaks
4. IF the submitted `statusId` does not exist or is archived THEN the system SHALL answer 400 naming `statusId` and store nothing
5. IF the comment is longer than 2000 characters after trimming THEN the system SHALL answer 400 naming `comment` and store nothing
   - 2000 characters → stored; 2001 → 400; empty → stored with an empty comment
6. IF `occurredAt` is empty or not a valid `YYYY-MM-DDTHH:mm` THEN the system SHALL answer 400 naming `occurredAt` and store nothing
   - `2027-01-10T14:00` → stored; `2027-02-30T10:00` → 400; `tomorrow` → 400; a future or a past date → stored
7. The system SHALL order an Application Timeline by `occurredAt` descending, then by creation descending, and SHALL take the first entry as the current status
   - "Interview scheduled" at 2027-01-10 14:00 created first, then "Applied" at 2026-12-15 09:00 created later → current is "Interview scheduled"; two entries at the same `occurredAt` → the later created is current
8. WHEN the Owner opens the resumes list THEN the system SHALL show a "Status" column with the current status name and its date as `YYYY-MM-DD` in the configured timezone, and "—" for a resume with no updates
9. WHEN the Owner deletes a resume THEN the system SHALL delete its Application Updates
10. The system SHALL NOT include an Application Status name or an Application Update comment in any tailor, analyze, recruiter or public prompt, in a Recruiter Chat, in the print page, in a download, or in an MCP tool result
    - a resume with an update whose status is "ZZ-STATUS-MARKER" and comment "ZZ-COMMENT-MARKER" → neither string appears in any of those outputs

### S2: The Owner corrects the history (P1)

**Acceptance Criteria**

11. WHEN the Owner uses "Edit" on a timeline entry THEN the system SHALL replace that entry with a form prefilled with its status, date-time (in the configured timezone) and comment; "Save" SHALL store the changes and re-render the section re-ordered by criterion 7; "Cancel" SHALL re-render the section unchanged
12. WHILE editing an entry whose status is archived, the status select SHALL also list that status as "<name> (archived)"; IF the Owner submits a different archived status THEN the system SHALL answer 400 naming `statusId`
13. WHEN the Owner uses "Delete" on a timeline entry THEN the system SHALL ask "Delete this update?" and, on confirm, remove it and re-render the section; the resumes list SHALL then show the next entry by criterion 7 as current, or "—"
14. IF an update id does not belong to the resume in the path THEN edit, save and delete SHALL answer 404 and change nothing

### S3: The Owner manages Application Statuses in Settings (P1)

**Acceptance Criteria**

15. WHEN the Owner opens Settings THEN the system SHALL show an "Application statuses" section listing active statuses in order, each with "↑", "↓", "Rename" and "Archive", then archived statuses muted with "Unarchive", and an "Add status" field and button
16. WHEN the Owner adds a status THEN the system SHALL trim the name and store it as the last active status; IF the trimmed name is empty, longer than 60 characters, or equals an existing status name ignoring case (active or archived) THEN the system SHALL answer 400 naming `name` and store nothing
    - "Offer call" → stored last; "  offer  " → 400 (equals "Offer"); 60 characters → stored; 61 → 400
17. WHEN the Owner renames a status THEN the system SHALL apply the rules of criterion 16 (excluding the status itself, so a case-only change like "offer" → "Offer" is allowed) and every timeline entry and the resumes list SHALL show the new name
18. WHEN the Owner uses "↑" or "↓" THEN the system SHALL swap the status with its active neighbour and the new order SHALL be the order of the status select; "↑" SHALL be absent on the first active status and "↓" on the last
19. WHEN the Owner archives a status THEN the system SHALL drop it from the new-update select and keep showing its name on existing entries and in the resumes list; WHEN the Owner unarchives it THEN it SHALL return as the last active status
20. The system SHALL offer no way to delete an Application Status, and the database SHALL refuse to delete one referenced by an update
21. WHILE no status is active, the new-update form SHALL show "No active statuses. Add one in Settings." with a link to Settings and no "Add update" button

### S4: The Owner reads and enters admin dates in their timezone (P2)

**Acceptance Criteria**

22. WHEN the Owner opens Settings THEN the system SHALL show a "Timezone" select with "UTC" first and then every zone from `Intl.supportedValuesOf("timeZone")`, plus the stored value when the list lacks it, with the stored value selected, or "UTC" when none is stored
    - stored `Asia/Kolkata` on a runtime whose list has only `Asia/Calcutta` → `Asia/Kolkata` is an option and selected; saving the form for a model change keeps `Asia/Kolkata`
23. IF the Owner saves a timezone `Intl.DateTimeFormat` rejects THEN the system SHALL answer 400 naming `admin.timezone` and store nothing from that submit, including the other keys of the form
    - `Europe/Madrid` → stored; `Mars/Olympus` → 400 and a model change in the same submit is not stored
24. IF the stored `admin.timezone` is not a zone `Intl` accepts THEN the system SHALL format and read dates in UTC and the admin pages SHALL answer 200
25. WHERE a timezone is configured the system SHALL show in it every admin date: the resumes list "Updated" and Status dates, the editor "Updated", the Application Timeline, the chats list "Last used" and "Expires", the chat message timestamps and the MCP token "Created" and "Last used"
    - `2026-12-22T23:30:00Z` with `Europe/Madrid` → `2026-12-23 00:30` (and day `2026-12-23`); with `UTC` → `2026-12-22 23:30`
26. WHEN the Owner enters or edits a Recruiter Chat expiry THEN the system SHALL read the `datetime-local` value and prefill it in the configured timezone
    - `2027-01-15T18:00` with `America/Sao_Paulo` → stored `2027-01-15T21:00:00Z`
27. The system SHALL convert an entered wall-clock time to an instant with the `compatible` rule
    - `2027-03-28T02:30` in `Europe/Madrid` (clock skips 02:00→03:00) → `2027-03-28T01:30:00Z`; `2026-10-25T02:30` in `Europe/Madrid` (hour repeats) → `2026-10-25T00:30:00Z`; `2027-01-10T14:00` in `UTC` → `2027-01-10T14:00:00Z`

28. WHEN the Owner saves an Application Update or a Recruiter Chat expiry whose submitted wall-clock value equals the stored instant shown in the configured timezone at minute precision THEN the system SHALL keep the stored instant
    - stored `2026-10-25T01:30:00Z` (02:30 CET, second pass) in `Europe/Madrid`, only the comment changed → stays `01:30:00Z`, not `00:30:00Z`; an expired chat edited without touching its expiry → saved, no "must be in the future"

## Out of scope

| Excluded | Why |
| --- | --- |
| Filtering or sorting the resumes list by status | user: not in this delivery (Q13) |
| Exposing status or timeline in the MCP server | user: not in this delivery (Q17) |
| Colour or "closed" flag per status | user: name and order only (Q5) |
| Deleting a status | user chose archive (Q3) |
| Drag-and-drop reorder | user chose ↑/↓ (Q15) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| What must never happen | the five rows of `## Must never` | recommendation accepted | y |
| Recruiter Chat expiry follows the timezone | yes, read and prefilled in it | recommendation accepted | y |
| DST gap and repeated hour | `compatible` rule | recommendation accepted | y |
| Uncommitted changes in `design-system/theme.css`, `src/admin/styles/admin.css`, `src/admin/static/admin-css.generated.ts` | commit them first, on their own, before this work | user's choice | y |
| Domain terms | Application Status, Application Update, Application Timeline added to GLOSSARY.md, and used in code and UI copy | user's choice (Q18) | y |
| Branch | new branch `feat/application-timeline` from `main` after that commit | AGENTS.md: schema changes are serialized on `main` as their own migration; the migration is the first commit of the branch | y |
| Where Unarchive puts a status | last active position | simple and predictable | y |

**Open questions:** none - all resolved or logged above.

## Answers

Grill session, 2026-12-22 (questions asked one at a time; recommendation marked in each):

- Q1 only current status or history: "(Recommended) Histórico: lista de entradas com data, e o status atual é a última" - criteria 2, 3, 7
- Q2 where statuses live: "(Recommended) Tabela própria de status (id, nome, ordem); histórico aponta por id" - door 1, criterion 17
- Q3 deleting a status in use: "Arquivar: some das opções novas mas continua aparecendo no histórico" - criteria 19, 20
- Q4 default statuses: "(Recommended) Sim, vem com uma lista inicial (ex.: Applied, Interview scheduled, Technical interview, Offer, Rejected, Withdrawn) que você pode editar" - criterion 1
- Q5 attributes beyond name and order: "(Recommended) Só nome + ordem; nada de cor ou tipo por enquanto" - door 1 / Out of scope
- Q6 entry date: "Data editável (padrão hoje), pra registrar eventos passados ou futuros (ex.: data da entrevista)" - criteria 2, 6
- Q7 date or date-time: "Data e hora" - criteria 2, 3, 6
- Q8 which entry is current: "(Recommended) A entrada com a data/hora mais recente (histórico ordenado pela data do evento; empate desempata pela criação)" - criterion 7
- Q9 timezone storage: "Guardar com fuso (timestamptz) + nova chave em Settings com o seu fuso horário para exibir" - door 2, criteria 22-24
- Q10 timezone scope: "(Recommended) Fuso vale para todas as datas da admin (Updated dos resumes, chats etc.); padrão UTC; select com zonas IANA" - criteria 22, 25
- Q11 where it shows: "(Recommended) Nova coluna 'Status' na lista (status atual + data); seção 'Application' no editor com a timeline e um form (status, data/hora, comentário)" - criteria 2, 8
- Q12 edit and delete entries: "(Recommended) Editar e apagar (editar status, data/hora e comentário; apagar com confirmação)" - criteria 11, 13
- Q13 filter by status: "(Recommended) Não nesta entrega; só a coluna. Filtro fica para depois" - Out of scope
- Q14 comment rules: "(Recommended) Comentário opcional, texto livre multilinha, até 2000 caracteres" - criterion 5
- Q15 Settings management: "(Recommended) Nova seção 'Application statuses' em Settings: adicionar, renomear, reordenar com botões ↑/↓, arquivar/desarquivar; arquivados aparecem abaixo, esmaecidos" - criteria 15, 18, 19
- Q16 names and archived in edit: "(Recommended) Nome único (ignorando maiúsculas), 1–60 caracteres; entrada antiga com status arquivado continua mostrando o nome e, ao editar, ele aparece no select só para essa entrada" - criteria 12, 16
- Q17 MCP: "(Recommended) Não nesta entrega: só admin. MCP fica para depois" - Out of scope
- Q18 terms: "(Recommended) 'Application Status' (o status configurável) e 'Application Update' (cada entrada do histórico); 'Application Timeline' para a lista" - Assumptions (GLOSSARY.md terms)
- Q20 must never: "(Recommended) Essas cinco" - Must never, criteria 4, 10, 12, 17, 19, 20, 24
- Q21 chat expiry timezone: "(Recommended) Sim: ler e mostrar a expiração no fuso configurado" - criterion 26
- Q22 DST: "(Recommended) Aceitar e resolver como o JavaScript/Temporal faz por padrão ('compatible': pula para frente no gap, pega o primeiro na repetição)" - criterion 27
- Q23 uncommitted changes: "Commitar essas mudanças antes, em commit separado" - Assumptions
- Q24 branch (recommended: new branch `feat/application-timeline` from `main` after the separate CSS commit): "segue suas recomendacoes e implementa isso num contexto novo" - Assumptions
- Q25 unarchive position (recommended: last active position): "segue suas recomendacoes e implementa isso num contexto novo" - criterion 19 / Assumptions

## Differences from the source

None - the product matches the source

## Sources

- user request, 2026-12-22: "atualmente dentro da pagina de resumes eu nao tenho como saber quem que fazer o resume esta / eu queria ter um pequeno sessao onde eu pudesse atualizar o status da aplicacao / por exemplo / status: aplicado e um comentario / status: entrevista agendada + comentario / status: entrevista tecnica + comentarios / etc / esses estados seriam configurarados em \"settings\" / o que vc acha?"
- user request, 2026-12-22: "cria uma spec com essa conversa"
