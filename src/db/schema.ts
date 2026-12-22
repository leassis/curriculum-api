import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  date,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const curriculum = pgSchema("curriculum_api");

export const profile = curriculum.table(
  "profile",
  {
    id: integer().primaryKey().default(1),
    fullName: text().notNull(),
    headline: text().notNull(),
    summary: text().notNull().default(""),
    additionalInformation: text().notNull().default(""),
    lookingForwardNext: text().notNull().default(""),
    publicSystemPrompt: text().notNull(),
    recruiterSystemPrompt: text().notNull(),
    tailorSystemPrompt: text().notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("profile_singleton", sql`${t.id} = 1`)],
);

export const careerLibrary = curriculum.table(
  "career_library",
  {
    id: integer().primaryKey().default(1),
    document: jsonb().notNull().default(sql`'{"version":1,"items":[]}'::jsonb`),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("career_library_singleton", sql`${t.id} = 1`)],
);

export const settings = curriculum.table("settings", {
  key: text().primaryKey(),
  value: text().notNull(),
});

export const personalInfo = curriculum.table(
  "personal_info",
  {
    key: text().primaryKey(),
    label: text().notNull(),
    sortOrder: integer().notNull().default(0),
    valueEncrypted: text().notNull(),
    visibility: text().notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("personal_info_visibility", sql`${t.visibility} in ('public', 'recruiter', 'print')`),
  ],
);

export const tailoredResumes = curriculum.table(
  "tailored_resumes",
  {
    id: uuid().primaryKey().default(sql`gen_random_uuid()`),
    title: text().notNull(),
    company: text(),
    jobDescription: text().notNull(),
    customInstructions: text().notNull().default(""),
    jobLink: text().notNull().default(""),
    recruiterName: text().notNull().default(""),
    notes: text().notNull().default(""),
    headerFields: text().array(),
    model: text(),
    /** The Resume Document; NULL until the first successful generation. Parsed by the service. */
    structured: jsonb(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Fit of the Career Library to the job, 0-100; NULL until the first successful generation. */
    score: integer(),
    scoreRationale: text().notNull().default(""),
    missingSkills: text().array().notNull().default(sql`'{}'::text[]`),
    /** Array of `{ what, reason }`, parsed by the service. */
    omissions: jsonb().notNull().default(sql`'[]'::jsonb`),
    /** Job Description cut to what a Recruiter Chat needs, at most 2000 characters; NULL until the first successful generation. */
    jobDescriptionShort: text(),
    /** The stored Job Analysis; NULL until the job has been analysed. Parsed by the service. */
    jobAnalysis: jsonb(),
  },
  (t) => [check("tailored_resumes_score", sql`${t.score} between 0 and 100`)],
);

export const recruiterChats = curriculum.table(
  "recruiter_chats",
  {
    id: uuid().primaryKey().default(sql`gen_random_uuid()`),
    token: text().notNull().unique(),
    recruiterName: text().notNull(),
    company: text(),
    jobDescriptionShort: text(),
    tailoredResumeId: uuid().references(() => tailoredResumes.id, { onDelete: "set null" }),
    maxQuestions: integer().notNull().default(10),
    used: integer().notNull().default(0),
    status: text().notNull().default("active"),
    expiresAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp({ withTimezone: true }),
  },
  (t) => [check("recruiter_chats_status", sql`${t.status} in ('active', 'revoked')`)],
);

export const recruiterChatMessages = curriculum.table(
  "recruiter_chat_messages",
  {
    id: uuid().primaryKey().default(sql`gen_random_uuid()`),
    chatId: uuid()
      .notNull()
      .references(() => recruiterChats.id, { onDelete: "cascade" }),
    seq: bigint({ mode: "number" }).generatedAlwaysAsIdentity().notNull(),
    role: text().notNull(),
    content: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("recruiter_chat_messages_role", sql`${t.role} in ('user', 'assistant')`),
    index("recruiter_chat_messages_chat_seq").on(t.chatId, t.seq),
  ],
);

export const publicUsage = curriculum.table(
  "public_usage",
  {
    ipHash: text().notNull(),
    day: date().notNull(),
    used: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.ipHash, t.day] })],
);

export const adminLoginAttempts = curriculum.table(
  "admin_login_attempts",
  {
    ipHash: text().notNull(),
    windowStart: timestamp({ withTimezone: true }).notNull(),
    count: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.ipHash, t.windowStart] })],
);

/** Labelled bearer tokens that let an agent use `/mcp`; only their SHA-256 hashes are stored. */
export const mcpTokens = curriculum.table(
  "mcp_tokens",
  {
    id: uuid().primaryKey().defaultRandom(),
    label: text().notNull(),
    tokenHash: text().notNull(),
    tokenPrefix: text().notNull().default(""),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp({ withTimezone: true }),
    useCount: integer().notNull().default(0),
    revokedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    uniqueIndex("mcp_tokens_token_hash_idx").on(t.tokenHash),
    check("mcp_tokens_label_length", sql`char_length(${t.label}) between 1 and 80`),
  ],
);

/** Configurable statuses for tracking a Tailored Resume's application history. Admin-only. */
export const applicationStatuses = curriculum.table(
  "application_statuses",
  {
    id: uuid().primaryKey().default(sql`gen_random_uuid()`),
    name: text().notNull(),
    sortOrder: integer().notNull(),
    archivedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("application_statuses_name_lower_idx").on(sql`lower(${t.name})`)],
);

/** Dated status entries forming a Tailored Resume's Application Timeline. Admin-only. */
export const applicationUpdates = curriculum.table(
  "application_updates",
  {
    id: uuid().primaryKey().default(sql`gen_random_uuid()`),
    resumeId: uuid()
      .notNull()
      .references(() => tailoredResumes.id, { onDelete: "cascade" }),
    statusId: uuid()
      .notNull()
      .references(() => applicationStatuses.id, { onDelete: "restrict" }),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
    comment: text().notNull().default(""),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("application_updates_comment_length", sql`char_length(${t.comment}) <= 2000`),
    index("application_updates_resume_occurred_idx").on(
      t.resumeId,
      t.occurredAt.desc(),
      t.createdAt.desc(),
    ),
  ],
);
