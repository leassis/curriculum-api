import { type Context, Hono } from "hono";
import type { Env } from "../../env.js";
import { formatDateTimeInput } from "../../lib/timezone.js";
import { type CareerItem, KINDS, type Kind } from "../../services/career/item.js";
import { leftOut } from "../../services/career/ops.js";
import { LlmUnavailableError, NotFoundError, ValidationError } from "../../services/errors.js";
import { EMPTY_LIBRARY, LIBRARY_FULL_NAME, type Resume } from "../../services/resume.service.js";
import type { JobAnalysis } from "../../services/tailor/analysis.js";
import { describeItem } from "../../services/tailor/assessment.js";
import { nameCallIds } from "../../services/tailor/call-ids.js";
import { annotate } from "../../services/tailor/output.js";
import { bandFor } from "../../services/tailor/rubric.js";
import { cardsFrom, formFor } from "../career/model.js";
import type { FormView } from "../career/view.js";
import { ErrorFragment } from "../error-fragment.js";
import { EDITOR_JS } from "../static/resumes-js.generated.js";
import { reqFilterFrom, type TabId, tabFrom } from "./actions.js";
import type { AnalysisView } from "./analysis-view.js";
import {
  ApplicationEditItem,
  type ApplicationEditingState,
  type ApplicationFormValues,
  ApplicationSection,
  type ApplicationSectionProps,
} from "./application-view.js";
import { Editor, EditorPage, ResumeCards, ResumesPage } from "./view.js";

const ANSWER_PREFIX = "answer.";
const text = (value: unknown) => (typeof value === "string" ? value : "");
/** `undefined` when the field was not posted, so the stored value is kept. */
const optionalText = (value: unknown) => (typeof value === "string" ? value : undefined);

const CREATE_ERRORS: Record<string, string> = {
  analyze: "Analysis failed, try again",
  "empty-library": "Add Career Items to your profile before generating",
  "full-name": "Your full name is in the career library — it is added when printed",
};

const createError = (code: string | undefined): string | undefined =>
  code !== undefined && Object.hasOwn(CREATE_ERRORS, code) ? CREATE_ERRORS[code] : undefined;

const headerKeys = (fields: unknown): string[] =>
  (Array.isArray(fields) ? fields : [fields]).filter((k): k is string => typeof k === "string");

type Ctx = Context<Env>;
type Fields = Record<string, string>;

/** Mounted at `/admin`. */
export const resumesRouter = new Hono<Env>();

resumesRouter.get("/resumes", async (c) => {
  const list = await c.var.services.resumes.list();
  const [statuses, timezone, options] = await Promise.all([
    c.var.services.applications.currentStatuses(list.map((r) => r.id)),
    c.var.services.settings.timezone(),
    c.var.services.resumes.headerOptions(),
  ]);
  return c.html(
    ResumesPage({
      basePath: c.var.config.basePath,
      faviconUrl: c.var.config.faviconUrl,
      resumes: list.map((resume) => {
        const current = statuses.get(resume.id);
        return {
          ...resume,
          score: resume.assessment?.score ?? null,
          currentStatus: current
            ? { name: current.statusName, occurredAt: current.occurredAt }
            : null,
        };
      }),
      options,
      timezone,
    }),
  );
});

resumesRouter.post("/resumes", async (c) => {
  const body = await c.req.parseBody({ all: true });
  const first = (value: unknown) => text(Array.isArray(value) ? value[0] : value);
  const { resumes, tailor } = c.var.services;
  const resume = await resumes.create({
    title: first(body.title),
    company: first(body.company),
    jobDescription: first(body.jobDescription),
    customInstructions: first(body.customInstructions),
    jobLink: first(body.jobLink),
    recruiterName: first(body.recruiterName),
    notes: first(body.notes),
    headerKeys: body.headerFieldsPosted === undefined ? undefined : headerKeys(body.headerFields),
  });
  // A failed analysis keeps the created resume; the editor offers "Analyze" again.
  let error: string | undefined;
  try {
    await tailor.analyze(resume.id);
  } catch (e) {
    if (e instanceof LlmUnavailableError) error = "analyze";
    else if (e instanceof ValidationError && e.message === EMPTY_LIBRARY) error = "empty-library";
    else if (e instanceof ValidationError && e.message === LIBRARY_FULL_NAME) error = "full-name";
    else throw e;
  }
  const query = error ? `?error=${error}` : "";
  return c.redirect(`${c.var.config.basePath}/admin/resumes/${resume.id}${query}`, 303);
});

resumesRouter.delete("/resumes/:id", async (c) => {
  await c.var.services.resumes.delete(c.req.param("id"));
  return c.body(null, 200);
});

resumesRouter.get("/resumes/editor.js", (c) =>
  c.body(EDITOR_JS, 200, { "Content-Type": "text/javascript; charset=utf-8" }),
);

async function fullName(c: Ctx): Promise<string> {
  try {
    return (await c.var.services.profile.get()).fullName;
  } catch (error) {
    if (error instanceof NotFoundError) return "";
    throw error;
  }
}

const REMOVED = "(removed from the library)";

/** The library items by the per-call id the analysis model saw (`annotate` is positional). */
function namedByCallId(library: CareerItem[]): Map<string, CareerItem> {
  const byId = new Map(library.map((item) => [item.id, item]));
  const named = new Map<string, CareerItem>();
  for (const [libraryId, call] of annotate(library)) {
    const found = byId.get(libraryId);
    if (found) named.set(call, found);
  }
  return named;
}

/** The stored analysis for the panel, evidence named by title and organisation, never by id. */
function analysisView(analysis: JobAnalysis, library: CareerItem[]): AnalysisView {
  const byId = new Map(library.map((item) => [item.id, item]));
  const named = (id: string) => {
    const found = byId.get(id);
    return found ? describeItem(found) : REMOVED;
  };
  const byCall = namedByCallId(library);
  const { requirements, questions: _questions, ...rest } = analysis;
  return {
    ...rest,
    requirements: requirements.map((r) => ({
      requirement: r.requirement,
      priority: r.priority,
      keywords: r.keywords,
      status: r.status,
      evidence: nameCallIds(r.evidence, byCall),
      evidenceLabels: r.evidenceIds.map(named),
    })),
  };
}

async function editor(c: Ctx, resume: Resume) {
  const items = resume.document?.items ?? [];
  const library = (await c.var.services.career.library()).items;
  const stored = resume.jobAnalysis;
  return {
    basePath: c.var.config.basePath,
    resume,
    fullName: await fullName(c),
    // Skill groups are regrouped by the model, so a library group is never "left out".
    cards: cardsFrom(
      items,
      leftOut(library, items).filter((i) => i.kind !== "skill_group"),
    ),
    options: await c.var.services.resumes.headerOptions(),
    timezone: await c.var.services.settings.timezone(),
    analysis: stored ? analysisView(stored.analysis, library) : null,
    questions: stored
      ? stored.analysis.questions.map((q) => ({
          id: q.id,
          text: nameCallIds(q.text, namedByCallId(library)),
          answer: stored.facts.find((f) => f.questionId === q.id)?.answer ?? "",
        }))
      : null,
    coverage: c.var.services.tailor.coverage(resume),
    assessment: resume.assessment && {
      score: resume.assessment.score,
      band: bandFor(resume.assessment.score).label,
      rationale: resume.assessment.rationale,
      missingSkills: resume.assessment.missingSkills,
      omissions: resume.assessment.omissions,
    },
  };
}

interface Reopen {
  form?: FormView;
  headerError?: string;
  leftOutError?: string;
  /** The header values the Owner entered, shown again with the error. */
  header?: { headline: string; summary: string };
}

/** The cards, with the rail out of band so coverage and Left out follow every card change. */
async function cardsFragment(c: Ctx, resume: Resume, reopen: Reopen = {}) {
  const props = await editor(c, resume);
  const { header, ...extra } = reopen;
  const shown =
    resume.document && header ? { ...resume, document: { ...resume.document, ...header } } : resume;
  return ResumeCards({ ...props, resume: shown, ...extra, oob: true });
}

/** The tab open in the page that sent an htmx request (`HX-Current-URL`); `fallback` without one. */
function currentTab(c: Ctx, fallback: TabId): TabId {
  const current = c.req.header("HX-Current-URL");
  if (!current) return fallback;
  try {
    const tab = new URL(current).searchParams.get("tab");
    return tab ? tabFrom(tab) : fallback;
  } catch {
    return fallback;
  }
}

async function applicationProps(
  c: Ctx,
  resumeId: string,
  extra: { values?: ApplicationFormValues; error?: string; editing?: ApplicationEditingState } = {},
): Promise<ApplicationSectionProps> {
  const [statuses, timeline, timezone] = await Promise.all([
    c.var.services.applications.activeStatuses(),
    c.var.services.applications.timeline(resumeId),
    c.var.services.settings.timezone(),
  ]);
  return {
    url: `${c.var.config.basePath}/admin/resumes/${resumeId}`,
    statuses: statuses.map((s) => ({ id: s.id, name: s.name })),
    timeline: timeline.map((e) => ({
      id: e.id,
      statusId: e.statusId,
      statusName: e.statusName,
      statusArchived: e.statusArchivedAt !== null,
      occurredAt: e.occurredAt,
      comment: e.comment,
    })),
    timezone,
    defaultWhen: formatDateTimeInput(new Date(), timezone),
    ...extra,
  };
}

resumesRouter.get("/resumes/:id", async (c) => {
  const id = c.req.param("id");
  const resume = await c.var.services.resumes.get(id);
  const [props, application] = await Promise.all([editor(c, resume), applicationProps(c, id)]);
  return c.html(
    EditorPage({
      ...props,
      application,
      faviconUrl: c.var.config.faviconUrl,
      error: createError(c.req.query("error")),
      tab: tabFrom(c.req.query("tab")),
      reqFilter: reqFilterFrom(c.req.query("req")),
    }),
  );
});

resumesRouter.get("/resumes/:id/application", async (c) =>
  c.html(ApplicationSection(await applicationProps(c, c.req.param("id")))),
);

resumesRouter.get("/resumes/:id/application/:updateId/edit", async (c) => {
  const id = c.req.param("id");
  const updateId = c.req.param("updateId");
  const entry = await c.var.services.applications.requireUpdate(id, updateId);
  const [statuses, timezone] = await Promise.all([
    c.var.services.applications.activeStatuses(),
    c.var.services.settings.timezone(),
  ]);
  return c.html(
    ApplicationEditItem({
      url: `${c.var.config.basePath}/admin/resumes/${id}`,
      entry: {
        id: entry.id,
        statusId: entry.statusId,
        statusName: entry.statusName,
        statusArchived: entry.statusArchivedAt !== null,
        occurredAt: entry.occurredAt,
        comment: entry.comment,
      },
      statuses: statuses.map((s) => ({ id: s.id, name: s.name })),
      timezone,
    }),
  );
});

resumesRouter.put("/resumes/:id/application/:updateId", async (c) => {
  const id = c.req.param("id");
  const updateId = c.req.param("updateId");
  const body = await fields(c);
  const values: ApplicationFormValues = {
    statusId: text(body.statusId),
    occurredAt: text(body.occurredAt),
    comment: text(body.comment),
  };
  try {
    await c.var.services.applications.update(id, updateId, values);
    return c.html(ApplicationSection(await applicationProps(c, id)));
  } catch (error) {
    if (error instanceof ValidationError) {
      return c.html(
        ApplicationSection(
          await applicationProps(c, id, {
            editing: { id: updateId, values, error: error.message },
          }),
        ),
        400,
      );
    }
    throw error;
  }
});

resumesRouter.delete("/resumes/:id/application/:updateId", async (c) => {
  const id = c.req.param("id");
  await c.var.services.applications.remove(id, c.req.param("updateId"));
  return c.html(ApplicationSection(await applicationProps(c, id)));
});

resumesRouter.post("/resumes/:id/application", async (c) => {
  const id = c.req.param("id");
  const body = await fields(c);
  const values: ApplicationFormValues = {
    statusId: text(body.statusId),
    occurredAt: text(body.occurredAt),
    comment: text(body.comment),
  };
  try {
    await c.var.services.applications.add(id, values);
    return c.html(ApplicationSection(await applicationProps(c, id)));
  } catch (error) {
    if (error instanceof ValidationError) {
      return c.html(
        ApplicationSection(await applicationProps(c, id, { values, error: error.message })),
        400,
      );
    }
    throw error;
  }
});

resumesRouter.post("/resumes/:id/generate", async (c) => {
  try {
    const body = await c.req.parseBody();
    // `answer.<qid>` fields; none posted keeps the stored Confirmed Facts.
    const answers = Object.fromEntries(
      Object.entries(body)
        .filter(([key, value]) => key.startsWith(ANSWER_PREFIX) && typeof value === "string")
        .map(([key, value]) => [key.slice(ANSWER_PREFIX.length), value as string]),
    );
    const { resume, analyzed } = await c.var.services.tailor.generate(c.req.param("id"), {
      answers: Object.keys(answers).length > 0 ? answers : undefined,
      skip: text(body.skip) !== "",
      customInstructions: optionalText(body.customInstructions),
    });
    // A first generate only analyses: the Owner answers the questions next.
    return c.html(
      Editor({
        ...(await editor(c, resume)),
        generated: !analyzed,
        tab: analyzed ? "questions" : "resume",
      }),
    );
  } catch (error) {
    if (error instanceof LlmUnavailableError) {
      return c.html(ErrorFragment({ message: "Generation failed, try again", toast: true }), 503);
    }
    throw error;
  }
});

resumesRouter.post("/resumes/:id/analyze", async (c) => {
  try {
    const resume = await c.var.services.tailor.analyze(c.req.param("id"));
    return c.html(Editor({ ...(await editor(c, resume)), tab: currentTab(c, "analysis") }));
  } catch (error) {
    if (error instanceof LlmUnavailableError) {
      return c.html(ErrorFragment({ message: "Analysis failed, try again", toast: true }), 503);
    }
    throw error;
  }
});

resumesRouter.put("/resumes/:id", async (c) => {
  const body = await c.req.parseBody({ all: true });
  await c.var.services.resumes.updateOptions(
    c.req.param("id"),
    headerKeys(body.headerFields),
    optionalText(body.customInstructions),
    {
      jobLink: optionalText(body.jobLink),
      recruiterName: optionalText(body.recruiterName),
      notes: optionalText(body.notes),
      jobDescriptionShort: optionalText(body.jobDescriptionShort),
      company: optionalText(body.company),
    },
  );
  return c.html("Saved");
});

function kindOf(value: unknown): Kind {
  const found = KINDS.find((k) => k === value);
  if (!found) throw new ValidationError("Unknown kind");
  return found;
}

async function fields(c: Ctx): Promise<Fields> {
  const body = await c.req.parseBody();
  return Object.fromEntries(
    Object.entries(body).filter(([, v]) => typeof v === "string"),
  ) as Fields;
}

function findItem(resume: Resume, itemId: string) {
  const item = resume.document?.items.find((i) => i.id === itemId);
  if (!item) throw new NotFoundError("Resume item not found");
  return item;
}

/** Runs a change and re-renders the cards; a rejected change answers 400 with the form kept open. */
async function change(c: Ctx, run: () => Promise<Resume>, reopen: (error: string) => Reopen) {
  const id = c.req.param("id") as string;
  try {
    return c.html(await cardsFragment(c, await run()));
  } catch (error) {
    if (error instanceof ValidationError) {
      const resume = await c.var.services.resumes.get(id);
      return c.html(await cardsFragment(c, resume, reopen(error.message)), 400);
    }
    throw error;
  }
}

resumesRouter.get("/resumes/:id/items", async (c) =>
  c.html(await cardsFragment(c, await c.var.services.resumes.get(c.req.param("id")))),
);

resumesRouter.get("/resumes/:id/items/new", async (c) => {
  const resume = await c.var.services.resumes.get(c.req.param("id"));
  return c.html(
    await cardsFragment(c, resume, {
      form: formFor(kindOf(c.req.query("kind")), { resume: true }),
    }),
  );
});

resumesRouter.get("/resumes/:id/items/:itemId/edit", async (c) => {
  const resume = await c.var.services.resumes.get(c.req.param("id"));
  const item = findItem(resume, c.req.param("itemId"));
  return c.html(
    await cardsFragment(c, resume, { form: formFor(item.kind, { item, resume: true }) }),
  );
});

resumesRouter.post("/resumes/:id/items", async (c) => {
  const body = await fields(c);
  const kind = kindOf(body.kind);
  return change(
    c,
    () => c.var.services.resumes.addItem(c.req.param("id"), kind, body),
    (error) => ({ form: formFor(kind, { values: body, error, resume: true }) }),
  );
});

resumesRouter.put("/resumes/:id/items/:itemId", async (c) => {
  const id = c.req.param("id");
  const itemId = c.req.param("itemId");
  const body = await fields(c);
  const item = findItem(await c.var.services.resumes.get(id), itemId);
  return change(
    c,
    () => c.var.services.resumes.editItem(id, itemId, body),
    (error) => ({ form: formFor(item.kind, { item, values: body, error, resume: true }) }),
  );
});

resumesRouter.post("/resumes/:id/items/:itemId/move", async (c) => {
  const { direction } = await fields(c);
  if (direction !== "up" && direction !== "down") throw new ValidationError("Unknown direction");
  const resume = await c.var.services.resumes.moveItem(
    c.req.param("id"),
    c.req.param("itemId"),
    direction,
  );
  return c.html(await cardsFragment(c, resume));
});

resumesRouter.delete("/resumes/:id/items/:itemId", async (c) => {
  const resume = await c.var.services.resumes.removeItem(c.req.param("id"), c.req.param("itemId"));
  return c.html(await cardsFragment(c, resume));
});

resumesRouter.post("/resumes/:id/left-out/:libraryItemId", (c) =>
  change(
    c,
    () => c.var.services.resumes.addBack(c.req.param("id"), c.req.param("libraryItemId")),
    (leftOutError) => ({ leftOutError }),
  ),
);

resumesRouter.put("/resumes/:id/header", async (c) => {
  const { headline = "", summary = "" } = await fields(c);
  return change(
    c,
    () => c.var.services.resumes.editHeader(c.req.param("id"), { headline, summary }),
    (error) => ({ headerError: error, header: { headline, summary } }),
  );
});
