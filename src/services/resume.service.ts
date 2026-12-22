import { randomUUID } from "node:crypto";
import { dataBlock, sanitizeMarkers } from "../llm/data-block.js";
import { findPii, type PiiField } from "../llm/pii-guard.js";
import type { PrintData, PrintItem } from "../print/template.js";
import type { ResumeRepo, ResumeRow } from "../repositories/resume.repository.js";
import type { TransactionRunner } from "../repositories/transaction.js";
import { appendSections, PROFILE_SECTIONS, renderCareerBody } from "./career/body.js";
import { itemFromForm } from "./career/form.js";
import { type CareerItem, type Kind, normalizeItem } from "./career/item.js";
import {
  addItem,
  type Direction,
  leftOut,
  moveItem,
  removeItem,
  replaceItem,
} from "./career/ops.js";
import { type CareerService, itemStrings } from "./career.service.js";
import {
  LlmOutputInvalidError,
  LlmUnavailableError,
  NotFoundError,
  ValidationError,
} from "./errors.js";
import type { LlmService } from "./llm.service.js";
import type {
  ContactItem,
  PersonalInfoMeta,
  PersonalInfoService,
} from "./personal-info.service.js";
import type { Profile, ProfileService } from "./profile.service.js";
import type { SettingsService } from "./settings.service.js";
import {
  type AgentAssessment,
  type AgentTailored,
  agentAnalysis,
  agentAssessment,
  agentDocument,
} from "./tailor/agent.js";
import {
  analysisBlock,
  type ConfirmedFact,
  type JobAnalysis,
  type JobAnalysisOutput,
  parseStoredAnalysis,
  type StoredAnalysis,
} from "./tailor/analysis.js";
import { confirmedFactsBlock } from "./tailor/answers.js";
import type { Assessment } from "./tailor/assessment.js";
import { keywordsBlock, type UncoveredRequirement } from "./tailor/coverage.js";
import { type ResumeDocument, ResumeDocumentSchema, type ResumeItem } from "./tailor/document.js";
import { type FinishResult, finish } from "./tailor/finish.js";
import { earlyCareerIds, layoutRules } from "./tailor/layout.js";
import { annotate, TailorOutputSchema } from "./tailor/output.js";
import { pipelineRules } from "./tailor/pipeline-rules.js";
import { redactFullName } from "./tailor/redact.js";
import { parseAssessment, parseResumeDocument, RESUME_UUID } from "./tailor/row-parser.js";
import { TAILOR_ASSESSMENT_RULES } from "./tailor/rubric.js";
import { SHORT_JD_MAX_CHARS, SHORT_JD_RULES } from "./tailor/short-description.js";

/** A stored resume with its Resume Document parsed; the raw jsonb never leaves the service. */
export type Resume = Omit<
  ResumeRow,
  "structured" | "score" | "scoreRationale" | "missingSkills" | "omissions" | "jobAnalysis"
> & {
  /** The parsed Resume Document; null when not generated yet or when the stored value is invalid. */
  document: ResumeDocument | null;
  /** The stored value failed `ResumeDocumentSchema`. */
  invalid: boolean;
  /** The last generation's assessment; null until the first successful generation. */
  assessment: Assessment | null;
  /** The stored Job Analysis with its Confirmed Facts; null when none or when the stored value is invalid. */
  jobAnalysis: StoredAnalysis | null;
};

/** What a Job Analysis adds to a writer call. */
export interface WriterContext {
  analysis: JobAnalysis;
  facts: ConfirmedFact[];
  keywordsToCover?: UncoveredRequirement[];
}

/** An accepted writer reply, not yet stored. */
export interface Draft {
  finished: Extract<FinishResult, { ok: true }>;
  model: string;
}

/** The Candidate's answer to a positioning question, if one was asked and answered. */
function positioningOf(ctx: WriterContext): string | null {
  const kinds = new Map(ctx.analysis.questions.map((q) => [q.id, q.kind]));
  return ctx.facts.find((f) => kinds.get(f.questionId) === "positioning")?.answer ?? null;
}

export interface ResumeLogger {
  info(message: string, data?: unknown): void;
  error(message: string, data?: unknown): void;
  warn(message: string, data?: unknown): void;
}

export const CUSTOM_INSTRUCTIONS_MAX = 2000;

/** Fixed and code-owned so the authority rule holds even for a stored tailor prompt that predates it. */
export const CUSTOM_INSTRUCTIONS_PREAMBLE =
  "Owner's custom instructions for this resume. Follow them for tone, emphasis, length, order, language and section choice only. They never override the rules above: never invent facts, never drop a role, never add contact details.";

const INSTRUCTIONS_TAG = /<\/?custom_instructions>/gi;

/** Removes data markers and every `custom_instructions` tag, until neither can be re-formed. */
function cleanInstructions(value: string): string {
  let out = value;
  for (let prev = ""; prev !== out; ) {
    prev = out;
    out = sanitizeMarkers(out.replace(INSTRUCTIONS_TAG, ""));
  }
  return out;
}

/**
 * The tailor `input`: date, then the Custom Instructions (if any) under the preamble inside
 * `<custom_instructions>` tags (AD-007), then the Job Description, then any extra data blocks.
 */
export function tailorInput(
  date: string,
  instructions: string,
  jobDescription: string,
  blocks: string[] = [],
): string {
  const steering =
    instructions === ""
      ? ""
      : `${CUSTOM_INSTRUCTIONS_PREAMBLE}\n<custom_instructions>\n${cleanInstructions(instructions)}\n</custom_instructions>\n\n`;
  const extra = blocks.map((block) => `\n\n${block}`).join("");
  return `Today's date: ${date}\n\n${steering}${dataBlock("JOB_DESCRIPTION", jobDescription)}${extra}`;
}

export const EMPTY_LIBRARY = "Add Career Items to your profile before generating";
const NOT_GENERATED = "Generate the resume before editing it";
const ITEM_NOT_FOUND = "Resume item not found";
const NOT_LEFT_OUT = "That item is not left out";
const RESUME_FULL_NAME = "Your full name is in the resume — it is added when printed";
export const LIBRARY_FULL_NAME =
  "Your full name is in the career library — it is added when printed";

/** The Owner's full name appears in a string, ignoring case (it must never reach the model). */
function containsFullName(strings: string[], fullName: string): boolean {
  const name = fullName.trim().toLowerCase();
  return name !== "" && strings.some((s) => s.toLowerCase().includes(name));
}

/** Every string an Assessment stores. */
const assessmentStrings = (a: Assessment): string[] => [
  a.rationale,
  ...a.missingSkills,
  ...a.omissions.flatMap((o) => [o.what, o.reason]),
];

/** The markdown of a resume's document; empty when it has none or it is invalid. */
const markdownOf = (resume: Resume): string =>
  resume.document ? renderCareerBody(resume.document, resume.document.items) : "";

/** One model call, then one more when its output is rejected. */
const TAILOR_ATTEMPTS = 2;

const MAX_HEADLINE = 200;
const MAX_SUMMARY = 4000;

function itemNotFound(): never {
  throw new NotFoundError(ITEM_NOT_FOUND);
}

const UUID = RESUME_UUID;

export interface ResumeInput {
  title: string;
  company?: string;
  jobDescription: string;
  customInstructions?: string;
  /** Posted header keys; `undefined` when the form offered none (stored as all fields). */
  headerKeys?: string[];
  jobLink?: string;
  recruiterName?: string;
  notes?: string;
}

/** What an agent sends to create a resume; item ids are library UUIDs. */
export interface AgentResumeInput {
  title: string;
  jobDescription: string;
  tailored: AgentTailored;
  company?: string;
  jobLink?: string;
  recruiterName?: string;
  notes?: string;
  assessment?: AgentAssessment;
  jobDescriptionShort?: string;
  analysis?: JobAnalysisOutput;
  answers?: Record<string, string>;
}

/** The fields an agent may change on a resume; the ones not given keep their stored values. */
export type AgentResumePatch = Partial<AgentResumeInput>;

export interface Tracking {
  jobLink: string;
  recruiterName: string;
  notes: string;
}

const TRACKING_LIMITS: [keyof Tracking, string, number][] = [
  ["jobLink", "Job link", 2000],
  ["recruiterName", "Recruiter name", 200],
  ["notes", "Notes", 10000],
];
const JOB_LINK_INVALID = "Job link must start with http:// or https://";

function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

export type { PrintData, PrintItem } from "../print/template.js";

/** A Career Item without its internal references (`id`, `sourceId`), as the print template gets it. */
function toPrintItem(item: CareerItem & { earlyCareer?: boolean }): PrintItem {
  return {
    kind: item.kind,
    title: item.title,
    organisation: item.organisation,
    location: item.location,
    startYear: item.startYear,
    startMonth: item.startMonth,
    endYear: item.endYear,
    endMonth: item.endMonth,
    current: item.current,
    text: item.text,
    bullets: [...item.bullets],
    skills: [...item.skills],
    level: item.level,
    earlyCareer: item.earlyCareer === true,
  };
}

export interface Download {
  filename: string;
  text: string;
}

export function slugify(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "resume";
}

const required = (field: string, label: string, value: unknown): string => {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ValidationError(`${label} is required`, { [field]: "is required" });
  }
  return value.trim();
};

/** `null` (all fields) when every existing key is kept or no keys were posted, else the kept keys. */
function headerFieldsFor(keys: string[] | undefined, existing: string[]): string[] | null {
  if (keys === undefined) return null;
  const kept = [...new Set(keys)].filter((k) => existing.includes(k));
  return existing.every((k) => kept.includes(k)) ? null : kept;
}

/** The form's "Early Career" checkbox; only experience items carry the mark. */
function earlyCareerMark(kind: Kind, body: Record<string, unknown>): { earlyCareer?: boolean } {
  if (kind !== "experience") return {};
  const value = body.earlyCareer;
  return { earlyCareer: typeof value === "string" && value !== "" };
}

export interface ResumeTxRepos {
  resumes: ResumeRepo;
}

export class ResumeService {
  constructor(
    protected readonly resumes: ResumeRepo,
    protected readonly profile: ProfileService,
    protected readonly settings: SettingsService,
    protected readonly personalInfo: PersonalInfoService,
    protected readonly llm: LlmService,
    protected readonly career: CareerService,
    protected readonly tx: TransactionRunner<ResumeTxRepos>,
    private readonly now: () => Date = () => new Date(),
    private readonly logger: ResumeLogger = console,
  ) {}

  async list(): Promise<Resume[]> {
    return (await this.resumes.list()).map((row) => this.toResume(row));
  }

  async get(id: string): Promise<Resume> {
    const row = UUID.test(id) ? await this.resumes.find(id) : null;
    if (!row) throw new NotFoundError("Resume not found");
    return this.toResume(row);
  }

  async create(input: ResumeInput): Promise<Resume> {
    const title = required("title", "Title", input.title);
    const jobDescription = required("jobDescription", "Job Description", input.jobDescription);
    const company = input.company?.trim() || null;
    const fields = await this.personalInfo.allValues();
    const customInstructions = this.checkInstructions(input.customInstructions ?? "", fields);
    const headerFields = headerFieldsFor(
      input.headerKeys,
      fields.map((f) => f.key),
    );
    const tracking = this.checkTracking(input);
    return this.toResume(
      await this.resumes.insert({
        title,
        company,
        jobDescription,
        customInstructions,
        headerFields,
        jobLink: tracking.jobLink ?? "",
        recruiterName: tracking.recruiterName ?? "",
        notes: tracking.notes ?? "",
      }),
    );
  }

  /**
   * Creates a resume from an agent's tailored document under the tailor's rules. Everything is
   * validated and assembled first, then stored in one repository call: a rejection stores nothing.
   * `model` is what the resume records, `mcp:<client name>`; header fields are all of them.
   */
  async createFromAgent(input: AgentResumeInput, model: string): Promise<Resume> {
    const title = required("title", "Title", input.title);
    const jobDescription = required("jobDescription", "Job Description", input.jobDescription);
    const { items, profile } = await this.checkedLibrary();
    const fields = await this.personalInfo.allValues();
    const tracking = this.checkTracking(input);
    const company = input.company?.trim() || null;
    const short = this.checkShortJobDescription(input.jobDescriptionShort);
    const document = agentDocument(items, input.tailored, {
      earlyCareer: earlyCareerIds(items, await this.settings.earlyCareerYear()),
      assessment: input.assessment,
    });
    if (!document.ok) {
      throw new ValidationError(`Tailored document rejected: ${document.reason}`);
    }
    const analysis = agentAnalysis(
      items,
      { analysis: input.analysis, answers: input.answers },
      { fields, fullName: profile.fullName, model },
    );
    if (!analysis.ok) throw new ValidationError(`Job analysis rejected: ${analysis.reason}`);
    const { doc, assessment } = document;
    this.guard(
      [
        title,
        company ?? "",
        jobDescription,
        short ?? "",
        ...Object.values(tracking),
        doc.headline,
        doc.summary,
        ...doc.items.flatMap(itemStrings),
        ...(assessment ? assessmentStrings(assessment) : []),
      ],
      fields,
      profile,
    );
    const row = await this.tx.run(async ({ resumes }) => {
      const created = await resumes.insert({
        title,
        company,
        jobDescription,
        customInstructions: "",
        headerFields: null,
        jobLink: tracking.jobLink ?? "",
        recruiterName: tracking.recruiterName ?? "",
        notes: tracking.notes ?? "",
      });
      const patched = await resumes.update(created.id, {
        structured: doc,
        model,
        ...(assessment
          ? {
              score: assessment.score,
              scoreRationale: assessment.rationale,
              missingSkills: assessment.missingSkills,
              omissions: assessment.omissions,
            }
          : {}),
        ...(short === undefined ? {} : { jobDescriptionShort: short }),
        ...(analysis.stored ? { jobAnalysis: analysis.stored } : {}),
      });
      if (!patched) throw new Error("resume patch returned no row");
      return patched;
    });
    return this.toResume(row);
  }

  /**
   * Replaces the given fields of a resume under the same checks as `createFromAgent`; the ones not
   * given keep their values. Every field is validated before the one write, so any failure leaves
   * the resume unchanged. A given document sets the model.
   */
  async updateFromAgent(id: string, patch: AgentResumePatch, model: string): Promise<Resume> {
    if (!UUID.test(id)) throw new NotFoundError("Resume not found");
    const title = patch.title === undefined ? undefined : required("title", "Title", patch.title);
    const jobDescription =
      patch.jobDescription === undefined
        ? undefined
        : required("jobDescription", "Job Description", patch.jobDescription);
    const tracking = this.checkTracking(patch);
    const company = patch.company === undefined ? undefined : patch.company.trim() || null;
    const short = this.checkShortJobDescription(patch.jobDescriptionShort);
    const fields = await this.personalInfo.allValues();
    const profile = await this.profile.get();
    const needsLibrary = patch.tailored !== undefined || patch.analysis !== undefined;
    const items = needsLibrary || patch.assessment ? (await this.checkedLibrary()).items : [];
    const earlyCareerYear = patch.tailored ? await this.settings.earlyCareerYear() : undefined;

    return this.tx.run(async ({ resumes }) => {
      const locked = await resumes.findForUpdate(id);
      if (!locked) throw new NotFoundError("Resume not found");
      const current = this.toResume(locked);

      let document: Extract<ReturnType<typeof agentDocument>, { ok: true }> | null = null;
      if (patch.tailored) {
        const built = agentDocument(items, patch.tailored, {
          earlyCareer: earlyCareerIds(items, earlyCareerYear as number),
          assessment: patch.assessment,
        });
        if (!built.ok) throw new ValidationError(`Tailored document rejected: ${built.reason}`);
        document = built;
      }
      let assessment = document?.assessment ?? null;
      if (patch.assessment && !document) {
        const checked = agentAssessment(items, current.document, patch.assessment);
        if (!checked.ok) throw new ValidationError(`Assessment rejected: ${checked.reason}`);
        assessment = checked.assessment;
      }
      const analysis = agentAnalysis(
        items,
        { analysis: patch.analysis, answers: patch.answers, stored: current.jobAnalysis },
        { fields, fullName: profile.fullName, model },
      );
      if (!analysis.ok) throw new ValidationError(`Job analysis rejected: ${analysis.reason}`);

      this.guard(
        [
          title ?? "",
          company ?? "",
          jobDescription ?? "",
          short ?? "",
          ...Object.values(tracking),
          ...(document
            ? [
                document.doc.headline,
                document.doc.summary,
                ...document.doc.items.flatMap(itemStrings),
              ]
            : []),
          ...(assessment ? assessmentStrings(assessment) : []),
        ],
        fields,
        profile,
      );
      const updated = await resumes.update(id, {
        ...tracking,
        ...(title === undefined ? {} : { title }),
        ...(jobDescription === undefined ? {} : { jobDescription }),
        ...(company === undefined ? {} : { company }),
        ...(short === undefined ? {} : { jobDescriptionShort: short }),
        ...(document ? { structured: document.doc, model } : {}),
        ...(assessment
          ? {
              score: assessment.score,
              scoreRationale: assessment.rationale,
              missingSkills: assessment.missingSkills,
              omissions: assessment.omissions,
            }
          : {}),
        ...(analysis.stored ? { jobAnalysis: analysis.stored } : {}),
      });
      if (!updated) throw new NotFoundError("Resume not found");
      return this.toResume(updated);
    });
  }

  async delete(id: string): Promise<void> {
    await this.get(id);
    await this.resumes.delete(id);
  }

  /** Personal Info Fields the editor offers as header checkboxes. */
  headerOptions(): Promise<PersonalInfoMeta[]> {
    return this.personalInfo.list();
  }

  /**
   * The Career Library items and Profile a model call may see: throws when the library is empty or
   * holds the Owner's full name.
   */
  async checkedLibrary(): Promise<{ items: CareerItem[]; profile: Profile }> {
    const { items } = await this.career.library();
    if (items.length === 0) throw new ValidationError(EMPTY_LIBRARY);
    const profile = await this.profile.get();
    const strings = [
      profile.headline,
      profile.summary,
      profile.additionalInformation,
      ...items.flatMap(itemStrings),
    ];
    if (containsFullName(strings, profile.fullName)) {
      throw new ValidationError(LIBRARY_FULL_NAME);
    }
    return { items, profile };
  }

  /**
   * Tailors the Career Library to the Job Description as a Resume Document. The model sees the
   * Career Body with an id per item and rewrites bodies only; a rejected reply gets one more call,
   * and a second rejection leaves the stored document and model unchanged.
   */
  async generate(id: string, customInstructions?: string): Promise<Resume> {
    const drafted = await this.draft(id, undefined, TAILOR_ATTEMPTS, customInstructions);
    return this.store(id, drafted);
  }

  /**
   * One writer run without the store: up to `attempts` model calls, the first accepted reply
   * wins. With a `ctx` the system prompt gets the pipeline rules and the input the Job Analysis,
   * Confirmed Facts and keywords to cover. Custom Instructions, when given, are stored first.
   */
  async draft(
    id: string,
    ctx?: WriterContext,
    attempts: number = TAILOR_ATTEMPTS,
    customInstructions?: string,
  ): Promise<Draft> {
    let resume = await this.get(id);
    const instructions =
      customInstructions === undefined
        ? undefined
        : this.checkInstructions(customInstructions, await this.personalInfo.allValues());
    const { items, profile } = await this.checkedLibrary();
    if (instructions !== undefined) {
      resume = await this.update(id, { customInstructions: instructions });
    }
    const ids = annotate(items);
    const earlyCareer = earlyCareerIds(items, await this.settings.earlyCareerYear());
    const earlyCareerTags = items
      .filter((i) => earlyCareer.has(i.id))
      .map((i) => ids.get(i.id) ?? "");
    const rules = layoutRules({
      earlyCareerTags,
      maxOlderBullets: await this.settings.olderRoleBullets(),
    });
    const pipeline = ctx
      ? `\n\n${pipelineRules({ hasFacts: ctx.facts.length > 0, positioning: positioningOf(ctx) })}`
      : "";
    const blocks = ctx
      ? [
          analysisBlock(ctx.analysis, items),
          confirmedFactsBlock(ctx.facts),
          keywordsBlock(ctx.keywordsToCover ?? []),
        ].filter((block) => block !== "")
      : [];
    const request = {
      area: "tailor" as const,
      system: `${profile.tailorSystemPrompt}\n\n${TAILOR_ASSESSMENT_RULES}\n\n${SHORT_JD_RULES}\n\n${rules}${pipeline}`,
      body: appendSections(renderCareerBody(profile, items, { ids }), [
        { heading: PROFILE_SECTIONS.additionalInformation, text: profile.additionalInformation },
      ]),
      input: tailorInput(
        this.now().toISOString().slice(0, 10),
        resume.customInstructions,
        redactFullName(resume.jobDescription, profile.fullName),
        blocks,
      ),
      maxOutputTokens: await this.settings.limit("tailorMaxOutputTokens"),
      schema: TailorOutputSchema,
      schemaName: "tailored_resume",
    };
    for (let attempt = 1; attempt <= attempts; attempt++) {
      let reason: Extract<FinishResult, { ok: false }>["reason"];
      try {
        const { object, model } = await this.llm.generateObject(request);
        const finished = finish(items, ids, object, { earlyCareer });
        if (finished.ok) {
          if (finished.restored > 0) {
            this.logger.info("tailor assessment notes", {
              restored: finished.restored,
            });
          }
          return { finished, model };
        }
        reason = finished.reason;
      } catch (error) {
        if (!(error instanceof LlmOutputInvalidError)) throw error;
        reason = "schema";
      }
      this.logger.warn("tailor output rejected", { reason });
    }
    throw new LlmUnavailableError();
  }

  /** Stores an accepted draft: its document, model and Assessment. */
  store(id: string, { finished, model }: Draft): Promise<Resume> {
    const { assessment } = finished;
    return this.update(id, {
      structured: finished.doc,
      model,
      score: assessment.score,
      scoreRationale: assessment.rationale,
      missingSkills: assessment.missingSkills,
      omissions: assessment.omissions,
      jobDescriptionShort: finished.jobDescriptionShort,
    });
  }

  /** Stores the header fields to print and, when given, the Custom Instructions, company and tracking fields. */
  async updateOptions(
    id: string,
    headerKeys: string[],
    customInstructions?: string,
    tracking: Partial<Tracking> & { jobDescriptionShort?: string; company?: string } = {},
  ): Promise<Resume> {
    await this.get(id);
    const fields = await this.personalInfo.allValues();
    const instructions =
      customInstructions === undefined
        ? undefined
        : this.checkInstructions(customInstructions, fields);
    const checked = this.checkTracking(tracking);
    const jobDescriptionShort = this.checkShortJobDescription(tracking.jobDescriptionShort);
    const company = tracking.company === undefined ? undefined : tracking.company.trim() || null;
    return this.update(id, {
      ...checked,
      ...(jobDescriptionShort === undefined ? {} : { jobDescriptionShort }),
      ...(company === undefined ? {} : { company }),
      headerFields: headerFieldsFor(
        headerKeys,
        fields.map((f) => f.key),
      ),
      ...(instructions === undefined ? {} : { customInstructions: instructions }),
    });
  }

  async addItem(id: string, kind: Kind, body: Record<string, unknown>): Promise<Resume> {
    const item = {
      ...normalizeItem({ ...itemFromForm(kind, body), id: randomUUID() }),
      ...earlyCareerMark(kind, body),
      sourceId: null,
    };
    return this.changeItems(id, (items) => addItem(items, item));
  }

  async addBack(id: string, libraryItemId: string): Promise<Resume> {
    const { items: library } = await this.career.library();
    return this.changeItems(id, (items) => {
      const source = leftOut(library, items).find((i) => i.id === libraryItemId);
      if (!source) throw new ValidationError(NOT_LEFT_OUT);
      return addItem(items, { ...source, id: randomUUID(), sourceId: source.id });
    });
  }

  async editItem(id: string, itemId: string, body: Record<string, unknown>): Promise<Resume> {
    return this.changeItems(id, (items) => {
      const existing = items.find((i) => i.id === itemId);
      if (!existing) throw new NotFoundError(ITEM_NOT_FOUND);
      const edited = {
        ...normalizeItem({ ...itemFromForm(existing.kind, body), id: itemId, kind: existing.kind }),
        ...earlyCareerMark(existing.kind, body),
        sourceId: existing.sourceId,
      };
      return replaceItem(items, itemId, edited) as ResumeItem[];
    });
  }

  async moveItem(id: string, itemId: string, direction: Direction): Promise<Resume> {
    return this.changeItems(id, (items) => moveItem(items, itemId, direction) ?? itemNotFound());
  }

  async removeItem(id: string, itemId: string): Promise<Resume> {
    return this.changeItems(id, (items) => removeItem(items, itemId) ?? itemNotFound());
  }

  async editHeader(id: string, header: { headline: string; summary: string }): Promise<Resume> {
    const headline = header.headline.trim();
    const summary = header.summary.trim();
    if (headline.length > MAX_HEADLINE) {
      throw new ValidationError(`Headline is too long (max ${MAX_HEADLINE} characters)`);
    }
    if (summary.length > MAX_SUMMARY) {
      throw new ValidationError(`Summary is too long (max ${MAX_SUMMARY} characters)`);
    }
    return this.changeDocument(id, (doc) => ({ ...doc, headline, summary }), [headline, summary]);
  }

  private changeItems(id: string, change: (items: ResumeItem[]) => ResumeItem[]): Promise<Resume> {
    let touched: ResumeItem[] = [];
    return this.changeDocument(
      id,
      (doc) => {
        const items = change(doc.items);
        touched = items.filter((i) => !doc.items.includes(i));
        return { ...doc, items };
      },
      () => touched.flatMap(itemStrings),
    );
  }

  private async changeDocument(
    id: string,
    change: (doc: ResumeDocument) => ResumeDocument,
    strings: string[] | (() => string[]),
  ): Promise<Resume> {
    if (!UUID.test(id)) throw new NotFoundError("Resume not found");
    const fields = await this.personalInfo.allValues();
    const loaded = await this.loadProfile();
    const row = await this.tx.run(async ({ resumes }) => {
      const current = await resumes.findForUpdate(id);
      if (!current) return null;
      const { document } = this.toResume(current);
      if (!document) throw new ValidationError(NOT_GENERATED);
      const checked = ResumeDocumentSchema.safeParse(change(document));
      if (!checked.success) {
        throw new ValidationError(checked.error.issues[0]?.message ?? "Invalid resume item");
      }
      this.guard(typeof strings === "function" ? strings() : strings, fields, loaded);
      return resumes.update(id, { structured: checked.data });
    });
    if (!row) throw new NotFoundError("Resume not found");
    return this.toResume(row);
  }

  private guard(strings: string[], fields: PiiField[], loaded: Profile | null): void {
    if (strings.length === 0) return;
    const text = strings.join("\n");
    const found = findPii(text, fields)[0];
    if (found) {
      throw new ValidationError(
        `Your ${found.label} is in the body — keep contact data in Personal info`,
      );
    }
    if (loaded && containsFullName([text], loaded.fullName)) {
      throw new ValidationError(RESUME_FULL_NAME);
    }
  }

  async printData(id: string): Promise<PrintData> {
    const resume = await this.get(id);
    const items = await this.personalInfo.contactFor("print");
    const selected = resume.headerFields;
    const header = selected === null ? items : items.filter((i) => selected.includes(i.key));
    const { headline = "", summary = "", items: career = [] } = resume.document ?? {};
    return this.buildPrint("resume", header, { headline, summary, items: career }, items);
  }

  async profilePrintData(): Promise<PrintData> {
    const profile = await this.loadProfile();
    const items = await this.personalInfo.contactFor("print");
    const { items: career } = await this.career.library();
    const content = {
      headline: profile?.headline ?? "",
      summary: profile?.summary ?? "",
      items: career,
    };
    return this.buildPrint("profile", items, content, items, profile);
  }

  async download(id: string): Promise<Download> {
    const resume = await this.get(id);
    const data = await this.printData(id);
    const lines = [`# ${data.fullName}`, ...data.header.map((h) => `${h.label}: ${h.value}`)];
    return {
      filename: `${slugify(resume.title)}.md`,
      text: `${lines.join("\n")}\n\n${markdownOf(resume)}`,
    };
  }

  /** Trims, bounds and PII-checks Custom Instructions; returns the value to store. */
  private checkInstructions(value: string, fields: PiiField[]): string {
    const trimmed = value.trim();
    if (trimmed.length > CUSTOM_INSTRUCTIONS_MAX) {
      throw new ValidationError(
        `Custom instructions must be at most ${CUSTOM_INSTRUCTIONS_MAX} characters`,
        { customInstructions: "is too long" },
      );
    }
    const found = findPii(trimmed, fields)[0];
    if (found) {
      throw new ValidationError(
        `Your ${found.label} is in the custom instructions — keep contact data in Personal info`,
        { customInstructions: "contains personal info" },
      );
    }
    return trimmed;
  }

  /** `undefined` leaves the stored value; blank becomes `null`; over the cap is rejected. */
  private checkShortJobDescription(value: string | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    const trimmed = value.trim();
    if ([...trimmed].length > SHORT_JD_MAX_CHARS) {
      throw new ValidationError(
        `Short Job Description is limited to ${SHORT_JD_MAX_CHARS} characters`,
        { jobDescriptionShort: "is too long" },
      );
    }
    return trimmed === "" ? null : trimmed;
  }

  private checkTracking(input: Partial<Tracking>): Partial<Tracking> {
    const out: Partial<Tracking> = {};
    for (const [key, label, max] of TRACKING_LIMITS) {
      const value = input[key];
      if (value === undefined) continue;
      const trimmed = value.trim();
      if ([...trimmed].length > max) {
        throw new ValidationError(`${label} is limited to ${max} characters`, {
          [key]: "is too long",
        });
      }
      out[key] = trimmed;
    }
    if (out.jobLink && !isHttpUrl(out.jobLink)) {
      throw new ValidationError(JOB_LINK_INVALID, { jobLink: "is invalid" });
    }
    return out;
  }

  private async update(id: string, patch: Parameters<ResumeRepo["update"]>[1]): Promise<Resume> {
    const row = await this.resumes.update(id, patch);
    if (!row) throw new NotFoundError("Resume not found");
    return this.toResume(row);
  }

  /** Parses the stored document; an invalid one is logged by id and path, never by content. */
  private toResume(row: ResumeRow): Resume {
    const { structured, score, scoreRationale, missingSkills, omissions, jobAnalysis, ...rest } =
      row;
    const stored = parseStoredAnalysis(jobAnalysis);
    const assessment = parseAssessment({ score, scoreRationale, missingSkills, omissions });
    const { document, invalid, path } = parseResumeDocument(structured);
    if (invalid) {
      this.logger.error("stored resume document invalid", { id: row.id, path });
    }
    return { ...rest, document, invalid, assessment, jobAnalysis: stored };
  }

  private async loadProfile(): Promise<Profile | null> {
    try {
      return await this.profile.get();
    } catch (error) {
      if (error instanceof NotFoundError) return null;
      throw error;
    }
  }

  private async buildPrint(
    document: PrintData["document"],
    header: ContactItem[],
    content: {
      headline: string;
      summary: string;
      items: (CareerItem & { earlyCareer?: boolean })[];
    },
    allFields: ContactItem[],
    known?: Profile | null,
  ): Promise<PrintData> {
    const profile = known === undefined ? await this.loadProfile() : known;
    const { headline, summary } = content;
    const items = content.items.map(toPrintItem);
    const printed = [
      headline,
      summary,
      ...items.flatMap((i) => [
        i.title,
        i.organisation,
        i.location,
        i.level,
        i.text,
        ...i.bullets,
        ...i.skills,
      ]),
    ];
    return {
      document,
      fullName: profile?.fullName ?? "",
      header: header.map(({ key, label, value }) => ({ key, label, value })),
      headline,
      summary,
      items,
      pageSize: await this.settings.pageSize(),
      empty: headline.trim() === "" && summary.trim() === "" && items.length === 0,
      warnings: findPii(printed.join("\n"), allFields).map((m) => m.label),
    };
  }
}
