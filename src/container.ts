import type { ResolvedConfig } from "./config.js";
import { createDb } from "./db/client.js";
import { createTransactionRunner } from "./db/transaction.js";
import { createProvider } from "./llm/openrouter.js";
import { AdminLoginAttemptRepository } from "./repositories/admin-login-attempt.repository.js";
import { ApplicationRepository } from "./repositories/application.repository.js";
import { CareerRepository } from "./repositories/career.repository.js";
import { McpTokenRepository } from "./repositories/mcp-token.repository.js";
import { PersonalInfoRepository } from "./repositories/personal-info.repository.js";
import { ProfileRepository } from "./repositories/profile.repository.js";
import { PublicUsageRepository } from "./repositories/public-usage.repository.js";
import { RecruiterChatRepository } from "./repositories/recruiter-chat.repository.js";
import { ResumeRepository } from "./repositories/resume.repository.js";
import { SettingsRepository } from "./repositories/settings.repository.js";
import { AdminAuthService } from "./security/admin-auth.js";
import { McpTokenService } from "./security/mcp-token.js";
import { ApplicationService } from "./services/application.service.js";
import { CareerService } from "./services/career.service.js";
import { LlmService } from "./services/llm.service.js";
import { PersonalInfoService } from "./services/personal-info.service.js";
import { ProfileService } from "./services/profile.service.js";
import { PublicChatService } from "./services/public-chat.service.js";
import { RecruiterChatService } from "./services/recruiter-chat.service.js";
import { ResumeService } from "./services/resume.service.js";
import { SettingsService } from "./services/settings.service.js";
import { TailorService } from "./services/tailor.service.js";

export interface Services {
  config: ResolvedConfig;
  profile: ProfileService;
  career: CareerService;
  settings: SettingsService;
  personalInfo: PersonalInfoService;
  llm: LlmService;
  publicChat: PublicChatService;
  recruiterChat: RecruiterChatService;
  resumes: ResumeService;
  applications: ApplicationService;
  tailor: TailorService;
  adminAuth: AdminAuthService;
  mcpToken: McpTokenService;
}

/** Composition root: db, repositories, services. Performs no I/O. */
export function createContainer(config: ResolvedConfig): Services {
  const db = createDb(config.databaseUrl);
  const repos = {
    profile: new ProfileRepository(db),
    career: new CareerRepository(db),
    settings: new SettingsRepository(db),
    personalInfo: new PersonalInfoRepository(db),
    publicUsage: new PublicUsageRepository(db),
    recruiterChats: new RecruiterChatRepository(db),
    resumes: new ResumeRepository(db),
    applications: new ApplicationRepository(db),
    loginAttempts: new AdminLoginAttemptRepository(db),
    mcpTokens: new McpTokenRepository(db),
  };
  const settings = new SettingsService(repos.settings, config);
  const personalInfo = new PersonalInfoService(repos.personalInfo, config.piiEncryptionKey);
  const profile = new ProfileService(repos.profile);
  const llm = new LlmService(
    config,
    settings,
    personalInfo,
    createProvider(config.openrouterApiKey),
  );
  const career = new CareerService(
    repos.career,
    personalInfo,
    profile,
    settings,
    llm,
    createTransactionRunner(db, (tx) => ({ career: new CareerRepository(tx) })),
  );
  const resumes = new ResumeService(
    repos.resumes,
    profile,
    settings,
    personalInfo,
    llm,
    career,
    createTransactionRunner(db, (tx) => ({ resumes: new ResumeRepository(tx) })),
  );
  return {
    config,
    profile,
    career,
    settings,
    personalInfo,
    llm,
    publicChat: new PublicChatService(repos.publicUsage, profile, settings, llm, career),
    recruiterChat: new RecruiterChatService(
      repos.recruiterChats,
      profile,
      settings,
      personalInfo,
      llm,
      career,
    ),
    resumes,
    applications: new ApplicationService(
      repos.applications,
      settings,
      createTransactionRunner(db, (tx) => ({ applications: new ApplicationRepository(tx) })),
    ),
    tailor: new TailorService(repos.resumes, resumes, profile, settings, personalInfo, llm),
    adminAuth: new AdminAuthService(repos.loginAttempts, config),
    mcpToken: new McpTokenService(
      repos.mcpTokens,
      createTransactionRunner(db, (tx) => ({ mcpTokens: new McpTokenRepository(tx) })),
    ),
  };
}
