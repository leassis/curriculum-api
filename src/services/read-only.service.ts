import type { CareerRepo } from "../repositories/career.repository.js";
import type { ProfileRepo, ProfileRow } from "../repositories/profile.repository.js";
import {
  type CareerItem,
  type CareerLibrary,
  CareerLibrarySchema,
  type Kind,
} from "./career/item.js";
import { renderItemsMarkdown } from "./career/markdown.js";
import { NotFoundError } from "./errors.js";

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

export type ReadOnlyProfileRepo = Pick<ProfileRepo, "find">;
export type ReadOnlyCareerRepo = Pick<CareerRepo, "get">;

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
