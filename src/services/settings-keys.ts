import type { LimitName } from "../config.js";

export const MODEL_AREAS = ["public", "tailor", "analyze", "recruiter", "import"] as const;
export type ModelArea = (typeof MODEL_AREAS)[number];

export const LIMIT_NAMES = [
  "publicQuestionsPerIpPerDay",
  "recruiterQuestionsDefault",
  "publicMaxOutputTokens",
  "recruiterMaxOutputTokens",
  "tailorMaxOutputTokens",
  "analyzeMaxOutputTokens",
  "importMaxOutputTokens",
  "maxQuestionChars",
  "maxHistoryMessages",
  "sessionTtlMinutes",
] as const satisfies readonly LimitName[];

export const PAGE_SIZES = ["A4", "Letter"] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export const PAGE_SIZE_KEY = "print.pageSize";
export const TIMEZONE_KEY = "admin.timezone";

export const EARLY_CAREER_YEAR_KEY = "resume.earlyCareerYear";
export const OLDER_ROLE_BULLETS_KEY = "resume.olderRoleBullets";

/** Early Career year used when the Owner has not set one. */
export const DEFAULT_EARLY_CAREER_YEAR = 2007;
/** Early Career override value meaning "no Early Career section". */
export const EARLY_CAREER_OFF = "off";
export const MAX_OLDER_ROLE_BULLETS = 10;

export const modelKey = (area: ModelArea) => `model.${area}`;
export const limitKey = (name: LimitName) => `limits.${name}`;
export const temperatureKey = (area: ModelArea) => `temperature.${area}`;
export const reasoningKey = (area: ModelArea) => `reasoning.${area}`;

/** Every key a Settings Override may use. */
export const SETTINGS_KEYS: readonly string[] = [
  ...MODEL_AREAS.map(modelKey),
  ...LIMIT_NAMES.map(limitKey),
  ...MODEL_AREAS.map(temperatureKey),
  ...MODEL_AREAS.map(reasoningKey),
  PAGE_SIZE_KEY,
  EARLY_CAREER_YEAR_KEY,
  OLDER_ROLE_BULLETS_KEY,
  TIMEZONE_KEY,
];
