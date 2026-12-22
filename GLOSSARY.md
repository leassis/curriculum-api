# Curriculum API

An open-source backend that lets one person (the Owner) publish an AI chat about their career, give recruiters private chat links, and produce tailored resumes, without ever sending their personal data to an LLM.

## People

**Owner**:
The single person whose career the deployment describes and who signs in to the admin.
_Avoid_: User, admin user, candidate (in code)

**Candidate**:
How every LLM prompt refers to the Owner; the model never learns the Owner's name.
_Avoid_: Using the Owner's name in prompts

**Visitor**:
An anonymous person using the Public Chat.
_Avoid_: User, guest

**Recruiter**:
A third party the Owner gives a Recruiter Chat to. Their name and company are shown in the UI and never sent to an LLM.
_Avoid_: Client, hiring manager

## CV

**Career Body**:
The markdown rendered from the Career Library (or from a Resume Document): headline, summary and the items. The only CV content ever sent to an LLM.
_Avoid_: CV text, resume content

**Career Library**:
The Owner's canonical set of Career Items, one per Owner, edited as cards on the Profile page. The Career Body is rendered from it. Replaces the markdown Master CV, which no longer exists.
_Avoid_: Master CV, base CV, main resume

**Career Item**:
One entry of the Career Library (a job, a degree, a skill group…) with an Item kind, title, dates and body. Fields a kind does not use stay empty.
_Avoid_: Entry, record, section

**Item kind**:
The type of a Career Item: experience, project, education, certification, course, skill group, language, publication or honour. It decides which fields the item has and the card it appears under.
_Avoid_: Type, category

**Tech stack**:
The list of technologies of an experience or project item, kept as a code-owned fact the tailor model cannot change. Stored in the item's skills list.
_Avoid_: Skills (for experience and projects), keywords

**Personal Header**:
The ordered set of Personal Info Fields shown above a Career Body when printed. Never sent to an LLM.
_Avoid_: Contact block, PII section

**Personal Info Field**:
One labelled personal value (email, phone, city, link…) of the Owner, stored encrypted, with a Visibility.
_Avoid_: Contact, PII entry

**Visibility**:
Which surfaces may show a Personal Info Field: `public` (everywhere), `recruiter` (Recruiter Chat and print), `print` (print only).
_Avoid_: Privacy level, scope

**Profile**:
The Owner's display name, headline, summary and the three system prompts. The Career Library is stored beside it.
_Avoid_: Account, settings

**Tailored Resume**:
The Career Library tailored by the model for one Job Description, stored as a Resume Document and editable by the Owner as cards.
_Avoid_: Custom CV, variant

**Resume Document**:
The JSON form of a Tailored Resume: a headline, a summary and ordered Career Items, each remembering the library item it came from. The model rewrites item bodies only; titles, organisations, dates and Tech stack stay as in the library. Rendered to markdown to become a Career Body for print, download and Recruiter Chats.
_Avoid_: Resume JSON, structured content, resume markdown

**Early Career**:
A resume-only section after Experience that holds the old Experience items of a Tailored Resume, one line each: title, company, city, years and one highlight sentence. Code marks an item Early Career when it ended in or before the Settings year "Early Career up to year" (2007 unless the Owner changes it, or "off"); the Owner can toggle the mark per item in the resume editor. The Career Library and the Profile print never show it.
_Avoid_: Older roles, collapsed roles, legacy experience

**Left out**:
The Career Items of one kind that no item of a Tailored Resume points at through its source id. Shown as a collapsed "Left out (N)" row on that kind's card, where "Add back" copies one to the end of the card; hidden when none.
_Avoid_: Hidden items, removed items, excluded

**Assessment**:
What one generation of a Tailored Resume tells the Owner about itself: a Fit Score with its rationale, the Missing Skills, and the Omissions. Stored with the resume, replaced by the next generation, unchanged by edits. Shown in the editor as the panels "Why this score", "Missing skills" and "What was left out".
_Avoid_: Analysis, review, report

**Fit Score**:
The whole number from 0 to 100 that rates how well the original Career Library fits a Job Description, not the rewritten resume. Its band label (Strong, Moderate, Partial or Weak match) comes from one code-owned rubric shared by the prompt and the editor.
_Avoid_: Match percentage, rating, grade

**Missing Skill**:
A requirement of the Job Description that the Career Library does not show. The model lists them and code drops any that equals a skill of a Career Item, ignoring case.
_Avoid_: Gap (in code), weakness, keyword

**Omission**:
One thing the resume does not carry, with a reason: a cut the model reported, an item code restored because its kind is always kept, or a course the model left out for this job. Distinct from Left out, which lists whole library items missing from the resume.
_Avoid_: Cut, removal, deletion

**Custom Instructions**:
Owner-written steering text of one Tailored Resume, sent to the tailor model; never a source of facts.
_Avoid_: Prompt, custom prompt

**Job Description**:
Text pasted by the Owner describing a role; the full input to tailoring. A Recruiter Chat gets its Short Job Description instead.
_Avoid_: JD (in UI), vacancy

**Short Job Description**:
The Job Description cut to what a Recruiter Chat needs (role, company, location, required qualifications and nice-to-haves), at most 2000 characters, made by the tailor model in the same call as the resume and stored with the Tailored Resume (`job_description_short`). The Owner can edit it in the resume editor; the next successful generation replaces it. Picking a Tailored Resume in the New chat form copies it into the chat's Job Description field unless that field holds the Owner's own text; the chat keeps its own copy. Shown only in the admin; never printed or downloaded.
_Avoid_: Summary, short JD, JD short

**Job Analysis**:
The model's reading of one Job Description against the Career Library, made before the resume is written: requirements, keywords, ATS phrases, posting verbs, responsibilities, language, the Requirement Mapping and the Clarifying Questions. Stored on the Tailored Resume.
_Avoid_: Assessment, JD analysis

**Requirement Mapping**:
The Job Analysis rows linking each requirement to the Career Items that evidence it, with status match, partial or none.
_Avoid_: Experience Mapping (skill term), gap table

**Clarifying Question**:
A question of the Job Analysis asking the Owner for a fact the Career Library lacks (metric, title, evidence, positioning).
_Avoid_: Prompt, quiz

**Confirmed Fact**:
The Owner's answer to a Clarifying Question, stored on one Tailored Resume and given to the writer as a fact; never written to the Career Library.
_Avoid_: Note, custom instruction

**Keyword Coverage**:
The share of evidenced must-haves whose keywords appear in a Resume Document, computed by code.
_Avoid_: ATS score, match percentage

**Job Link**:
The http(s) address of the job ad behind one Tailored Resume, set by the Owner for their own tracking. Shown only in the admin; never sent to an LLM, printed, downloaded or given to a Recruiter Chat.
_Avoid_: Job URL, posting link, source

**Recruiter Name** (of a Tailored Resume):
The name of the person handling the position of one Tailored Resume, kept for the Owner's own tracking and shown in the resumes list. Not the Recruiter Chat's recruiter name, and never linked to it; never sent to an LLM, printed or downloaded.
_Avoid_: Contact, hiring manager, recruiter (alone, when the Recruiter Chat's could be meant)

**Resume Notes**:
The Owner's free notes on the position of one Tailored Resume. Shown only in the admin editor; never sent to an LLM, printed, downloaded or given to a Recruiter Chat.
_Avoid_: Comments, remarks, Custom Instructions

**Application Status**:
A configurable label (name and order) managed in Settings that describes a stage of a job application. Archived statuses stay visible on existing Application Updates and cannot be picked for new ones; statuses are never deleted while referenced. Admin-only; never sent to an LLM, Recruiter Chat, print, download or MCP server.
_Avoid_: State, stage, pipeline step

**Application Update**:
One dated entry on a Tailored Resume recording an Application Status, the date and time (`timestamptz`) it occurred, and an optional multiline comment (at most 2000 characters). Admin-only; never sent to an LLM, Recruiter Chat, print, download or MCP server.
_Avoid_: Log entry, event, note (when the Application Update is meant)

**Application Timeline**:
The list of Application Updates of one Tailored Resume, ordered by date and time descending, then creation descending. The first entry supplies the resume's current status shown in the resumes list.
_Avoid_: History log, activity feed

**Additional Information**:
Facts about the Candidate that are not Career Items (hobbies, preferences, anecdotes), kept on the Profile. Appended as an "Additional information" section to the Career Body sent to the public chat, Recruiter Chats and the tailor when the Career Library has items; rejected at save when it holds a Personal Info Field value or the full name. Never printed, downloaded or stored in a Resume Document.
_Avoid_: Extra information, bio, about me

**Looking Forward Next**:
What the Candidate is looking for next (roles, domains, ways of working), kept on the Profile. Appended as a "Looking forward next" section to the Career Body of the public chat and Recruiter Chats only, after Additional Information; never sent to the tailor, printed, downloaded or stored in a Resume Document. Same PII rules as Additional Information.
_Avoid_: Career goals, next steps, objective

**Print View**:
The server-rendered A4 page that joins a Personal Header with a Career Body for "Save as PDF".
_Avoid_: PDF export

**Print Template**:
The Hono JSX component the host app passes as `printTemplate` to render the whole Print View page from a `PrintData`; without one, the built-in template renders it. A template that throws gives a 500, never the built-in page.
_Avoid_: Print theme, CV layout, print skin

**Print Chrome**:
The ready element a Print Template receives as `chrome`: the print button, back link, headers tip, warnings banner, page note and `print.js` script, all screen-only. The page note says how many pages the print takes (measured in the browser) and warns when a tailored resume takes more than its target of 2 pages; the profile print never warns. The template places the chrome or leaves it out.
_Avoid_: Toolbar, print controls, header

## Chats

**Public Chat**:
The chat any Visitor can use after passing the captcha, limited per IP per day.
_Avoid_: Open chat, anonymous chat

**Recruiter Chat**:
A private chat bound to one Recruiter, reached through its Recruiter Link, with a question quota and an optional expiry.
_Avoid_: Private link, invite

**Recruiter Link**:
The URL `/r/<token>` that opens one Recruiter Chat.
_Avoid_: Invite link, share link

**Question**:
One Visitor or Recruiter message that is answered by the model and counts against a quota.
_Avoid_: Message (when quota is meant), prompt

**Revoked**:
State of a Recruiter Chat the Owner switched off; its next Question is refused.
_Avoid_: Disabled, deleted

## Safety

**PII Guard**:
The check that refuses to store or send a Career Body containing a Personal Info Field value, and redacts such values from Visitor and Recruiter messages.
_Avoid_: Filter, sanitizer

**Settings Override**:
A model ID, limit, temperature or reasoning effort stored in the database that wins over the deployment configuration without a redeploy.
_Avoid_: Config (for DB values), env

**MCP Server**:
The `/mcp` endpoint where the Owner's own agent (Claude Code, Gemini CLI) reads the Career Library and creates and updates Tailored Resumes over HTTP, so the agent's model writes the resume instead of the app's tailor. It never returns a Personal Info Field value and applies the tailor's rules to what it stores.
_Avoid_: Agent API, plugin

**MCP Token**:
A labelled bearer token that lets an agent call the MCP Server. The Owner may create multiple tokens on the admin MCP access page, sees each raw token once, and only its SHA-256 hash and a short prefix hint are stored. Each token tracks its last-used timestamp and request count and can be revoked individually without affecting other tokens; revoked tokens stop working at once and remain listed with their usage history.
_Avoid_: API key, access key, password
