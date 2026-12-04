import type { ResumeRepo } from "../repositories/resume.repository.js";
import { appendSections, PROFILE_SECTIONS, renderCareerBody } from "./career/body.js";
import { LlmOutputInvalidError, LlmUnavailableError } from "./errors.js";
import type { LlmService } from "./llm.service.js";
import {
  type Resume,
  type ResumeLogger,
  type ResumeService,
  tailorInput,
} from "./resume.service.js";
import { checkAnalysis, JobAnalysisOutputSchema, type StoredAnalysis } from "./tailor/analysis.js";
import { ANALYZE_SYSTEM_PROMPT } from "./tailor/analysis-prompt.js";
import { annotate } from "./tailor/output.js";

/** One model call, then one more when its output is rejected. */
const ANALYZE_ATTEMPTS = 2;
/** Reasoning counts against it too; the analyze reasoning effort is a Settings Override. */
export const ANALYZE_MAX_OUTPUT_TOKENS = 6000;

/**
 * The tailor pipeline: analyse the job description against the Career Library, collect the
 * Candidate's answers, then write. `ResumeService` keeps the writer call itself.
 */
export class TailorService {
  constructor(
    private readonly resumes: ResumeRepo,
    private readonly writer: ResumeService,
    private readonly llm: LlmService,
    private readonly now: () => Date = () => new Date(),
    private readonly logger: ResumeLogger = console,
  ) {}

  /**
   * Analyses the resume's Job Description against the Career Library and stores the Job Analysis
   * with an empty list of Confirmed Facts. A rejected reply gets one more call; a second rejection
   * throws `LlmUnavailableError` and leaves the stored analysis and facts as they were.
   */
  async analyze(id: string): Promise<Resume> {
    const resume = await this.writer.get(id);
    const { items, profile } = await this.writer.checkedLibrary();
    const ids = annotate(items);
    const request = {
      area: "analyze" as const,
      system: ANALYZE_SYSTEM_PROMPT,
      body: appendSections(renderCareerBody(profile, items, { ids }), [
        { heading: PROFILE_SECTIONS.additionalInformation, text: profile.additionalInformation },
      ]),
      input: tailorInput(this.now().toISOString().slice(0, 10), "", resume.jobDescription),
      maxOutputTokens: ANALYZE_MAX_OUTPUT_TOKENS,
      schema: JobAnalysisOutputSchema,
      schemaName: "job_analysis",
    };
    for (let attempt = 1; attempt <= ANALYZE_ATTEMPTS; attempt++) {
      let reason: string;
      try {
        const { object, model } = await this.llm.generateObject(request);
        const checked = checkAnalysis(object, items, ids);
        if (checked.ok) {
          const stored: StoredAnalysis = {
            version: 1,
            model,
            analysis: checked.analysis,
            facts: [],
          };
          await this.resumes.update(id, { jobAnalysis: stored });
          return this.writer.get(id);
        }
        reason = checked.reason;
      } catch (error) {
        if (!(error instanceof LlmOutputInvalidError)) throw error;
        reason = "schema";
      }
      this.logger.warn("job analysis rejected", { reason });
    }
    throw new LlmUnavailableError();
  }
}
