import type { ResumeRepo } from "../repositories/resume.repository.js";
import { appendSections, PROFILE_SECTIONS, renderCareerBody } from "./career/body.js";
import { LlmOutputInvalidError, LlmUnavailableError } from "./errors.js";
import type { LlmService } from "./llm.service.js";
import type { PersonalInfoService } from "./personal-info.service.js";
import type { ProfileService } from "./profile.service.js";
import {
  type Resume,
  type ResumeLogger,
  type ResumeService,
  tailorInput,
} from "./resume.service.js";
import {
  type ConfirmedFact,
  checkAnalysis,
  JobAnalysisOutputSchema,
  type StoredAnalysis,
} from "./tailor/analysis.js";
import { ANALYZE_SYSTEM_PROMPT } from "./tailor/analysis-prompt.js";
import { checkAnswers } from "./tailor/answers.js";
import { COVERAGE_THRESHOLD, type Coverage, keywordCoverage } from "./tailor/coverage.js";
import { annotate } from "./tailor/output.js";

/** One model call, then one more when its output is rejected. */
const ANALYZE_ATTEMPTS = 2;
/** Reasoning counts against it too; the analyze reasoning effort is a Settings Override. */
export const ANALYZE_MAX_OUTPUT_TOKENS = 6000;

/** The Owner's full name must not reach the model; a Job Description that holds it says "the Candidate". */
function redactFullName(text: string, fullName: string): string {
  const name = fullName.trim();
  if (name === "") return text;
  return text.replace(
    new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"),
    "the Candidate",
  );
}

/**
 * The tailor pipeline: analyse the job description against the Career Library, collect the
 * Candidate's answers, then write. `ResumeService` keeps the writer call itself.
 */
export class TailorService {
  constructor(
    private readonly resumes: ResumeRepo,
    private readonly writer: ResumeService,
    private readonly profile: ProfileService,
    private readonly personalInfo: PersonalInfoService,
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
      input: tailorInput(
        this.now().toISOString().slice(0, 10),
        "",
        redactFullName(resume.jobDescription, profile.fullName),
      ),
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

  /**
   * Writes the resume from the stored Job Analysis. A resume with no analysis is analysed and not
   * written (`analyzed: true`), so the Owner sees the questions first. `skip` writes with no
   * Confirmed Facts, `answers` are checked and stored as the facts before any model call, and
   * neither reuses the stored facts. A first draft under the coverage threshold gets one more
   * writer call with the keywords it missed; the draft with the higher coverage is stored, the
   * second on a tie.
   */
  async generate(
    id: string,
    opts: { answers?: Record<string, string>; skip?: boolean; customInstructions?: string },
  ): Promise<{ resume: Resume; analyzed: boolean }> {
    const current = await this.writer.get(id);
    if (!current.jobAnalysis) return { resume: await this.analyze(id), analyzed: true };
    const stored = current.jobAnalysis;
    const { analysis } = stored;

    let facts: ConfirmedFact[] = stored.facts;
    if (opts.skip) facts = [];
    else if (opts.answers) {
      const { fullName } = await this.profile.get();
      facts = checkAnswers(
        analysis.questions,
        opts.answers,
        await this.personalInfo.allValues(),
        fullName,
      );
    }
    if (opts.skip || opts.answers) {
      await this.resumes.update(id, { jobAnalysis: { ...stored, facts } satisfies StoredAnalysis });
    }

    const ctx = { analysis, facts };
    const first = await this.writer.draft(id, ctx, undefined, opts.customInstructions);
    const firstCoverage = keywordCoverage(first.finished.doc, analysis);
    let chosen = first;
    if (firstCoverage.percent !== null && firstCoverage.percent < COVERAGE_THRESHOLD) {
      try {
        const second = await this.writer.draft(
          id,
          { ...ctx, keywordsToCover: firstCoverage.uncovered },
          1,
        );
        const secondPercent = keywordCoverage(second.finished.doc, analysis).percent;
        this.logger.info("tailor coverage regeneration", {
          firstPercent: firstCoverage.percent,
          secondPercent,
        });
        if ((secondPercent ?? 0) >= firstCoverage.percent) chosen = second;
      } catch (error) {
        if (!(error instanceof LlmUnavailableError)) throw error;
        this.logger.warn("tailor coverage regeneration failed", {
          firstPercent: firstCoverage.percent,
        });
      }
    }
    return { resume: await this.writer.store(id, chosen), analyzed: false };
  }

  /**
   * The editor's Keyword Coverage of the resume's current document; null without a Job Analysis or
   * a document. It is computed on every call, so card edits move it.
   */
  coverage(resume: Resume): Coverage | null {
    if (!resume.jobAnalysis || !resume.document) return null;
    return keywordCoverage(resume.document, resume.jobAnalysis.analysis);
  }
}
