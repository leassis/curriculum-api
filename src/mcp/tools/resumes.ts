import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { AgentResumeInput, AgentResumePatch, Resume } from "../../services/resume.service.js";
import { JobAnalysisOutputSchema } from "../../services/tailor/analysis.js";
import { runTool } from "../result.js";
import type { McpContext } from "../server.js";

const TailoredSchema = z.object({
  headline: z.string().describe("The resume headline for this job: one plain line, no markdown"),
  summary: z
    .string()
    .describe("The professional summary. Plain text with inline markdown only; no headings"),
  items: z
    .array(
      z.object({
        source_id: z.string().describe("The id of the Career Item, from get_career_library"),
        text: z.string().describe("The rewritten description; empty when the item has none"),
        bullets: z.array(z.string()).describe("The bullets to keep, most relevant first"),
        skills: z
          .array(z.string())
          .describe("The item's Tech stack or skill list, as the library spells it"),
      }),
    )
    .describe(
      "One entry per Career Item to show, in display order. Title, organisation, dates and Tech stack are copied from the library whatever you send. Skill groups go in skill_groups",
    ),
  skill_groups: z
    .array(
      z.object({
        title: z.string().describe("The group title, for example Backend"),
        skills: z.array(z.string()).describe("Skills the library already lists"),
      }),
    )
    .describe("The skills regrouped for this job, must-haves first"),
});

const AssessmentSchema = z.object({
  score: z.number().int().describe("Integer 0-100: how well the Career Library fits the job"),
  score_rationale: z.string().describe("Why the library earns that score, in one short paragraph"),
  missing_skills: z.array(z.string()).describe("Requirements of the job the library does not show"),
  omissions: z
    .array(
      z.object({
        what: z.string().describe("What was cut, named by title and organisation"),
        reason: z.string().describe("Why it was cut"),
      }),
    )
    .describe("Every cut you made inside a kept item or left out entirely"),
});

const answers = z
  .record(z.string(), z.string())
  .describe(
    "Confirmed Facts: the Candidate's answers keyed by the job analysis question id (q1..q5), at most 500 characters each. Needs a job_analysis in this call or already stored",
  );
const jobAnalysis = JobAnalysisOutputSchema.describe(
  "The Job Analysis of the posting. Each requirement's evidence_ids are Career Item ids from get_career_library. Question ids are assigned q1..q5 in order",
);

/** What a resume writes into the model column: `mcp:<client name>`. */
function modelOf(ctx: McpContext): string {
  return `mcp:${ctx.clientName}`;
}

function summary(r: Resume) {
  return {
    id: r.id,
    title: r.title,
    company: r.company,
    fitScore: r.assessment?.score ?? null,
    model: r.model,
    updatedAt: r.updatedAt.toISOString(),
  };
}

export function registerResumeTools(server: McpServer, ctx: McpContext): void {
  const { services, logger } = ctx;
  const editorUrl = (id: string) => `${ctx.origin}${ctx.basePath}/admin/resumes/${id}`;

  server.registerTool(
    "list_resumes",
    {
      description:
        "List the Tailored Resumes, newest first, each with its id, title, company, Fit Score, model and last update time.",
    },
    () =>
      runTool(logger, "list_resumes", async () => ({
        resumes: (await services.resumes.list()).map(summary),
      })),
  );

  server.registerTool(
    "get_resume",
    {
      description:
        "Read one Tailored Resume: its title, company, Job Description, Short Job Description, Job Link, Recruiter Name, Resume Notes, Resume Document (each item has sourceId, the Career Item it came from), Assessment, model, Job Analysis (evidence by Career Item id), Confirmed Facts and Keyword Coverage (null without a Job Analysis or a document).",
      inputSchema: { id: z.string().describe("The resume id, from list_resumes") },
    },
    ({ id }) =>
      runTool(logger, "get_resume", async () => {
        const r = await services.resumes.get(id);
        return {
          ...summary(r),
          createdAt: r.createdAt.toISOString(),
          jobDescription: r.jobDescription,
          jobDescriptionShort: r.jobDescriptionShort,
          jobLink: r.jobLink,
          recruiterName: r.recruiterName,
          notes: r.notes,
          document: r.document,
          assessment: r.assessment,
          jobAnalysis: r.jobAnalysis
            ? {
                version: r.jobAnalysis.version,
                model: r.jobAnalysis.model,
                analysis: r.jobAnalysis.analysis,
              }
            : null,
          confirmedFacts: r.jobAnalysis?.facts ?? [],
          keywordCoverage: services.tailor.coverage(r),
          editorUrl: editorUrl(r.id),
        };
      }),
  );

  server.registerTool(
    "create_resume",
    {
      description:
        "Create a Tailored Resume from a Job Description and your own tailored document. The document is assembled under the app's tailor rules: every item must name a Career Item id from get_career_library, and title, organisation, dates and Tech stack are copied from the library; Early Career roles are marked. Nothing is invented and nothing is stored when any check fails. The Owner's name and contact data must not appear in any text. Optionally send the Assessment, a Short Job Description (at most 2000 characters), tracking fields, and the Job Analysis with the Candidate's answers so the editor shows its questions, facts and Keyword Coverage. Returns the id and the admin editor URL.",
      inputSchema: {
        title: z.string().describe("The resume title, for example 'Backend at Acme'"),
        job_description: z.string().describe("The full Job Description"),
        tailored: TailoredSchema,
        company: z.string().optional(),
        job_link: z.string().optional().describe("Starts with http:// or https://"),
        recruiter_name: z.string().optional(),
        notes: z.string().optional().describe("Resume Notes, at most 10000 characters"),
        assessment: AssessmentSchema.optional(),
        job_description_short: z
          .string()
          .optional()
          .describe(
            "The Job Description cut to role, company, requirements; at most 2000 characters",
          ),
        job_analysis: jobAnalysis.optional(),
        answers: answers.optional(),
      },
    },
    (args) =>
      runTool(logger, "create_resume", async () => {
        const input: AgentResumeInput = {
          title: args.title,
          jobDescription: args.job_description,
          tailored: args.tailored,
          company: args.company,
          jobLink: args.job_link,
          recruiterName: args.recruiter_name,
          notes: args.notes,
          assessment: args.assessment,
          jobDescriptionShort: args.job_description_short,
          analysis: args.job_analysis,
          answers: args.answers,
        };
        const resume = await services.resumes.createFromAgent(input, modelOf(ctx));
        return { id: resume.id, editorUrl: editorUrl(resume.id) };
      }),
  );

  server.registerTool(
    "update_resume",
    {
      description:
        "Update a Tailored Resume. Only the fields you send are replaced, under the same checks as create_resume; if any field fails, nothing changes. A tailored document replaces the whole Resume Document and sets the model. A new job_analysis without answers clears the stored Confirmed Facts.",
      inputSchema: {
        id: z.string().describe("The resume id, from list_resumes"),
        title: z.string().optional(),
        job_description: z.string().optional(),
        tailored: TailoredSchema.optional(),
        company: z.string().optional(),
        job_link: z.string().optional().describe("Starts with http:// or https://"),
        recruiter_name: z.string().optional(),
        notes: z.string().optional(),
        assessment: AssessmentSchema.optional(),
        job_description_short: z.string().optional(),
        job_analysis: jobAnalysis.optional(),
        answers: answers.optional(),
      },
    },
    (args) =>
      runTool(logger, "update_resume", async () => {
        const patch: AgentResumePatch = {
          title: args.title,
          jobDescription: args.job_description,
          tailored: args.tailored,
          company: args.company,
          jobLink: args.job_link,
          recruiterName: args.recruiter_name,
          notes: args.notes,
          assessment: args.assessment,
          jobDescriptionShort: args.job_description_short,
          analysis: args.job_analysis,
          answers: args.answers,
        };
        const resume = await services.resumes.updateFromAgent(args.id, patch, modelOf(ctx));
        return { id: resume.id, editorUrl: editorUrl(resume.id) };
      }),
  );
}
