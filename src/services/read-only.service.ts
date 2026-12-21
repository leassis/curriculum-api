import type { ProfileRepo, ProfileRow } from "../repositories/profile.repository.js";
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

export type ReadOnlyProfileRepo = Pick<ProfileRepo, "find">;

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
