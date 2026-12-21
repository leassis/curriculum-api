import { z } from "zod";
import { closeDb, createDb } from "./db/client.js";
import { CareerRepository } from "./repositories/career.repository.js";
import { ProfileRepository } from "./repositories/profile.repository.js";
import { ResumeRepository } from "./repositories/resume.repository.js";
import { ConfigError } from "./services/errors.js";
import {
  createReadOnlyCareerService,
  createReadOnlyProfileService,
  createReadOnlyResumeService,
  type ReadOnlyCareerService,
  type ReadOnlyProfileService,
  type ReadOnlyResumeService,
} from "./services/read-only.service.js";

export interface ReadServicesConfig {
  databaseUrl: string;
}

export interface ReadServices {
  readonly profile: ReadOnlyProfileService;
  readonly career: ReadOnlyCareerService;
  readonly resumes: ReadOnlyResumeService;
  close(): Promise<void>;
  [Symbol.asyncDispose](): Promise<void>;
}

const configSchema = z.object({
  databaseUrl: z.string().trim().min(1, "databaseUrl is required"),
});

/**
 * Constructs a read-only service handle backed by a lazy Postgres pool.
 * Requires only `databaseUrl` and performs no I/O until the first query.
 */
export function createReadServices(config: ReadServicesConfig): ReadServices {
  const parsed = configSchema.safeParse(config ?? {});
  if (!parsed.success) {
    throw new ConfigError(["databaseUrl"]);
  }

  const db = createDb(parsed.data.databaseUrl);
  let closed = false;
  let closing: Promise<void> | null = null;

  const assertOpen = (): void => {
    if (closed) {
      throw new Error("Read services handle is closed");
    }
  };

  const close = (): Promise<void> => {
    closed = true;
    closing ??= closeDb(db);
    return closing;
  };

  const profileRepo = new ProfileRepository(db);
  const careerRepo = new CareerRepository(db);
  const resumeRepo = new ResumeRepository(db);

  return {
    profile: createReadOnlyProfileService(profileRepo, assertOpen),
    career: createReadOnlyCareerService(careerRepo, assertOpen),
    resumes: createReadOnlyResumeService(resumeRepo, assertOpen),
    close,
    [Symbol.asyncDispose]: () => close(),
  };
}
