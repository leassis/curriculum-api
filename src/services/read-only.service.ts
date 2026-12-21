import type { CareerRepo } from "../repositories/career.repository.js";
import type { ProfileRepo, ProfileRow } from "../repositories/profile.repository.js";
import type { ResumeRepo, ResumeRow } from "../repositories/resume.repository.js";
import {
  type CareerItem,
  type CareerLibrary,
  CareerLibrarySchema,
  type Kind,
} from "./career/item.js";
import { renderItemsMarkdown } from "./career/markdown.js";
import { NotFoundError } from "./errors.js";
import type { Assessment } from "./tailor/assessment.js";
import type { ResumeDocument } from "./tailor/document.js";
import { parseAssessment, parseResumeDocument, RESUME_UUID } from "./tailor/row-parser.js";

/** Public, sanitized view of the Owner's Profile (omits `id` and internal LLM system prompts). */
export interface ReadOnlyProfile {
  fullName: string;
  headline: string;
  summary: string;
  additionalInformation: string;
  lookingForwardNext: string;
  updatedAt: Date;
}

export interface ReadOnlyProfileService {
  get(): Promise<ReadOnlyProfile>;
}

export interface CareerItemFilter {
  kind?: Kind | readonly Kind[];
}

export interface ReadOnlyCareerService {
  library(): Promise<CareerLibrary>;
  items(filter?: CareerItemFilter): Promise<CareerItem[]>;
  markdown(): Promise<string>;
}

/** Public, sanitized view of a Tailored Resume (omits private tracking, JD, and analysis fields). */
export interface ReadOnlyResume {
  id: string;
  title: string;
  company: string | null;
  model: string | null;
  document: ResumeDocument | null;
  invalid: boolean;
  assessment: Assessment | null;
  jobDescriptionShort: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReadOnlyResumeService {
  list(): Promise<ReadOnlyResume[]>;
  get(id: string): Promise<ReadOnlyResume>;
}

export type ReadOnlyProfileRepo = Pick<ProfileRepo, "find">;
export type ReadOnlyCareerRepo = Pick<CareerRepo, "get">;
export type ReadOnlyResumeRepo = Pick<ResumeRepo, "list" | "find">;

function toReadOnlyProfile(row: ProfileRow): ReadOnlyProfile {
  return {
    fullName: row.fullName,
    headline: row.headline,
    summary: row.summary,
    additionalInformation: row.additionalInformation,
    lookingForwardNext: row.lookingForwardNext,
    updatedAt: row.updatedAt,
  };
}

function toReadOnlyResume(row: ResumeRow): ReadOnlyResume {
  const assessment = parseAssessment(row);
  const { document, invalid } = parseResumeDocument(row.structured);
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    model: row.model,
    document,
    invalid,
    assessment,
    jobDescriptionShort: row.jobDescriptionShort,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createReadOnlyProfileService(
  repo: ReadOnlyProfileRepo,
  assertOpen: () => void,
): ReadOnlyProfileService {
  return {
    async get(): Promise<ReadOnlyProfile> {
      assertOpen();
      const row = await repo.find();
      if (!row) throw new NotFoundError("Profile not found");
      return toReadOnlyProfile(row);
    },
  };
}

export function createReadOnlyCareerService(
  repo: ReadOnlyCareerRepo,
  assertOpen: () => void,
): ReadOnlyCareerService {
  const loadLibrary = async (): Promise<CareerLibrary> => {
    assertOpen();
    return CareerLibrarySchema.parse(await repo.get());
  };

  return {
    library: loadLibrary,
    async items(filter?: CareerItemFilter): Promise<CareerItem[]> {
      const { items } = await loadLibrary();
      const kind = filter?.kind;
      if (kind === undefined) return items;
      if (Array.isArray(kind)) {
        if (kind.length === 0) return [];
        const allowed = new Set<Kind>(kind);
        return items.filter((item) => allowed.has(item.kind));
      }
      return items.filter((item) => item.kind === kind);
    },
    async markdown(): Promise<string> {
      return renderItemsMarkdown((await loadLibrary()).items);
    },
  };
}

export function createReadOnlyResumeService(
  repo: ReadOnlyResumeRepo,
  assertOpen: () => void,
): ReadOnlyResumeService {
  return {
    async list(): Promise<ReadOnlyResume[]> {
      assertOpen();
      return (await repo.list()).map(toReadOnlyResume);
    },
    async get(id: string): Promise<ReadOnlyResume> {
      assertOpen();
      const row = RESUME_UUID.test(id) ? await repo.find(id) : null;
      if (!row) throw new NotFoundError("Resume not found");
      return toReadOnlyResume(row);
    },
  };
}
