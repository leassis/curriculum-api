import { describe, expect, it } from "vitest";
import { LlmUnavailableError, PiiLeakError } from "../../../src/services/errors";
import { analysisReply, requirementOut, storedAnalysis } from "../../support/analysis";
import { item, sampleDocumentV2, sampleLibrary } from "../../support/career";
import { FULL_NAME, failingFactory, JD, resumeSetup } from "../../support/resumes";

const draft = { title: "Backend at Acme", company: "Acme", jobDescription: JD };
const reply = (overrides?: Parameters<typeof analysisReply>[0]) =>
  JSON.stringify(analysisReply(overrides));
const EMPTY_LIBRARY = "Add Career Items to your profile before generating";

describe("TailorService", () => {
  describe("analyze", () => {
    it("makes one analyze call and no tailor call", async () => {
      const { resumes, tailor, calls, repo } = await resumeSetup({
        mock: { replies: [reply()] },
        config: { models: { tailor: "vendor/tailor", analyze: "vendor/analyze" } },
      });
      const { id } = await resumes.create(draft);
      await tailor.analyze(id);
      expect(calls).toHaveLength(1);
      expect(calls[0]?.modelId).toBe("vendor/analyze");
      expect(calls[0]?.structured).toBe(true);
      // the annotated Career Body and the Job Description
      expect(calls[0]?.system).toContain("[c1]");
      expect(calls[0]?.system).toContain("Staff Engineer");
      expect(calls[0]?.prompt).toContain(JD);
      expect(repo.rows[0]).toMatchObject({ structured: null, model: null });
    });

    it("stores the checked analysis with its model", async () => {
      const { resumes, tailor, repo } = await resumeSetup({ mock: { replies: [reply()] } });
      const { id } = await resumes.create(draft);
      const resume = await tailor.analyze(id);
      const library = sampleLibrary().items;
      expect(resume.jobAnalysis).toMatchObject({ version: 1, model: "vendor/tailor", facts: [] });
      expect(resume.jobAnalysis?.analysis.positionTitle).toBe("Senior Backend Engineer");
      // `c1` is stored as the library id of the Globex role
      expect(resume.jobAnalysis?.analysis.requirements[0]).toMatchObject({
        evidenceIds: [library[0]?.id],
        status: "match",
      });
      expect(repo.rows[0]?.jobAnalysis).toEqual(resume.jobAnalysis);
    });

    it("retries an invalid analysis once and stores nothing", async () => {
      const keywordless = reply({ requirements: [requirementOut({ keywords: [] })] });
      const { resumes, tailor, repo, calls } = await resumeSetup({
        mock: { replies: [keywordless, "{}"] },
      });
      const { id } = await resumes.create(draft);
      await expect(tailor.analyze(id)).rejects.toBeInstanceOf(LlmUnavailableError);
      expect(calls).toHaveLength(2);
      expect(repo.rows[0]?.jobAnalysis).toBeNull();
    });

    it("stores the retry's analysis when only the first reply is invalid", async () => {
      const { resumes, tailor, calls } = await resumeSetup({ mock: { replies: ["{}", reply()] } });
      const { id } = await resumes.create(draft);
      const resume = await tailor.analyze(id);
      expect(calls).toHaveLength(2);
      expect(resume.jobAnalysis?.analysis.positionTitle).toBe("Senior Backend Engineer");
    });

    it("keeps the resume when the provider fails during analysis", async () => {
      const { resumes, tailor, repo } = await resumeSetup({ factory: failingFactory });
      const { id } = await resumes.create(draft);
      await expect(tailor.analyze(id)).rejects.toBeInstanceOf(LlmUnavailableError);
      expect(repo.rows).toHaveLength(1);
      expect(repo.rows[0]).toMatchObject({ id, jobDescription: JD, jobAnalysis: null });
    });

    it("the analysis call passes the pii guard", async () => {
      const { resumes, tailor, calls, addField } = await resumeSetup({
        mock: { replies: [reply()] },
      });
      await addField("EMAIL", "Email", "ada@example.com", 1);
      await addField("PHONE", "Phone", "+44 20 7946 0958", 2);
      const { id } = await resumes.create({
        ...draft,
        jobDescription: `${JD} Write to ada@example.com`,
      });
      await tailor.analyze(id);
      expect(calls).toHaveLength(1);
      for (const secret of ["ada@example.com", "+44 20 7946 0958", FULL_NAME]) {
        expect(calls[0]?.prompt).not.toContain(secret);
      }
    });

    it("blocks the analysis call when the library holds a personal info value", async () => {
      const items = [item("honour", { title: "Award", text: "Reach me at ada@example.com" })];
      const { resumes, tailor, calls, addField, repo } = await resumeSetup({ items });
      await addField("EMAIL", "Email", "ada@example.com", 1);
      const { id } = await resumes.create(draft);
      await expect(tailor.analyze(id)).rejects.toBeInstanceOf(PiiLeakError);
      expect(calls).toHaveLength(0);
      expect(repo.rows[0]?.jobAnalysis).toBeNull();
    });

    it("the analysis call sends no temperature and low reasoning by default", async () => {
      const { resumes, tailor, calls } = await resumeSetup({ mock: { replies: [reply()] } });
      const { id } = await resumes.create(draft);
      await tailor.analyze(id);
      expect(calls[0]?.temperature).toBeUndefined();
      expect(calls[0]?.reasoningEffort).toBe("low");
    });

    it("rejects analysis on an empty library", async () => {
      const { resumes, tailor, calls } = await resumeSetup({ items: [] });
      const { id } = await resumes.create(draft);
      await expect(tailor.analyze(id)).rejects.toMatchObject({
        status: 400,
        message: EMPTY_LIBRARY,
      });
      expect(calls).toHaveLength(0);
    });

    it("rejects analysis when the library holds the full name", async () => {
      const { resumes, tailor, calls } = await resumeSetup({
        items: [item("honour", { title: `Award for ${FULL_NAME}` })],
      });
      const { id } = await resumes.create(draft);
      await expect(tailor.analyze(id)).rejects.toMatchObject({
        status: 400,
        message: "Your full name is in the career library — it is added when printed",
      });
      expect(calls).toHaveLength(0);
    });
  });

  describe("re-analyze", () => {
    const fact = { questionId: "q1", question: "How many engineers did you lead?", answer: "Six" };

    async function analysed(mock: Parameters<typeof resumeSetup>[0]) {
      const setup = await resumeSetup(mock);
      const { id } = await setup.resumes.create(draft);
      const previous = storedAnalysis({ position_title: "Previous Title" }, [fact]);
      await setup.repo.update(id, { jobAnalysis: previous, structured: sampleDocumentV2() });
      return { ...setup, id, previous };
    }

    it("re-analyze replaces the analysis, clears facts and keeps the document", async () => {
      const { tailor, repo, id } = await analysed({
        mock: { replies: [reply({ position_title: "New Title" })] },
      });
      const resume = await tailor.analyze(id);
      expect(resume.jobAnalysis?.analysis.positionTitle).toBe("New Title");
      expect(resume.jobAnalysis?.facts).toEqual([]);
      expect(repo.rows[0]?.structured).toEqual(sampleDocumentV2());
      expect(resume.document).toEqual(sampleDocumentV2());
    });

    it("failed re-analyze keeps the previous analysis and facts", async () => {
      const { tailor, resumes, repo, id, previous } = await analysed({ mock: { text: "{}" } });
      await expect(tailor.analyze(id)).rejects.toBeInstanceOf(LlmUnavailableError);
      expect(repo.rows[0]?.jobAnalysis).toEqual(previous);
      expect((await resumes.get(id)).jobAnalysis?.facts).toEqual([fact]);
    });
  });
});
