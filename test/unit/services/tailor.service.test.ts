import { describe, expect, it } from "vitest";
import { LlmUnavailableError, PiiLeakError } from "../../../src/services/errors";
import { analysisReply, requirementOut, storedAnalysis } from "../../support/analysis";
import {
  item,
  SAMPLE_IDS,
  sampleDocumentV2,
  sampleLibrary,
  sampleReplyV2,
} from "../../support/career";
import { FULL_NAME, failingFactory, JD, resumeSetup } from "../../support/resumes";

const draft = { title: "Backend at Acme", company: "Acme", jobDescription: JD };
const reply = (overrides?: Parameters<typeof analysisReply>[0]) =>
  JSON.stringify(analysisReply(overrides));
const EMPTY_LIBRARY = "Add Career Items to your profile before generating";

describe("TailorService", () => {
  const questions = [
    { text: "How many engineers did you lead?", requirement: "Leadership", kind: "metric" },
    { text: "Where did you run Kubernetes?", requirement: "Kubernetes", kind: "evidence" },
  ] as const;
  const fact = { questionId: "q1", question: questions[0].text, answer: "Six engineers" };

  it("analyze makes one analyze call and no tailor call", async () => {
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

  it("analyze stores the checked analysis with its model", async () => {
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

  it("sends the analyze limit: the override, else the host's, else 12000", async () => {
    const config = { limits: { analyzeMaxOutputTokens: 9000 } };
    for (const [opts, override, expected] of [
      [{ config }, "30000", 30_000],
      [{ config }, undefined, 9000],
      [{}, undefined, 12_000],
    ] as const) {
      const { resumes, tailor, settings, calls } = await resumeSetup({
        ...opts,
        mock: { replies: [reply()] },
      });
      if (override) await settings.set("limits.analyzeMaxOutputTokens", override);
      const { id } = await resumes.create(draft);
      await tailor.analyze(id);
      expect(calls[0]?.maxOutputTokens).toBe(expected);
    }
  });

  it("keeps the stored analysis and resume when a reply is cut or empty", async () => {
    for (const text of ["", '{"positionTitle": "Senior']) {
      const { resumes, tailor, repo } = await resumeSetup({
        mock: { text, finishReason: "length" },
        analysed: true,
      });
      const { id } = await resumes.create(draft);
      const before = structuredClone(repo.rows[0]);
      await expect(tailor.analyze(id)).rejects.toBeInstanceOf(LlmUnavailableError);
      await expect(resumes.generate(id)).rejects.toBeInstanceOf(LlmUnavailableError);
      expect(repo.rows[0]).toEqual(before);
    }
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
      jobDescription: `${JD} Write to ada@example.com or ask for ${FULL_NAME}`,
    });
    await tailor.analyze(id);
    expect(calls).toHaveLength(1);
    for (const secret of ["ada@example.com", "+44 20 7946 0958", FULL_NAME]) {
      expect(calls[0]?.prompt).not.toContain(secret);
    }

    // a value that leaks through the library blocks the call
    const leaking = await resumeSetup({
      items: [item("honour", { title: "Award", text: "Reach me at ada@example.com" })],
    });
    await leaking.addField("EMAIL", "Email", "ada@example.com", 1);
    const created = await leaking.resumes.create(draft);
    await expect(leaking.tailor.analyze(created.id)).rejects.toBeInstanceOf(PiiLeakError);
    expect(leaking.calls).toHaveLength(0);
  });

  it("the analysis call redacts the full name from the job description", async () => {
    const { resumes, tailor, calls, repo } = await resumeSetup({ mock: { replies: [reply()] } });
    const jobDescription = `${JD} Ask for ${FULL_NAME} or ${FULL_NAME.toUpperCase()}.`;
    const { id } = await resumes.create({ ...draft, jobDescription });
    await tailor.analyze(id);
    expect(calls[0]?.prompt).toContain(JD);
    expect(calls[0]?.prompt.toLowerCase()).not.toContain(FULL_NAME.toLowerCase());
    expect(calls[0]?.system.toLowerCase()).not.toContain(FULL_NAME.toLowerCase());
    // the stored Job Description is untouched
    expect(repo.rows[0]?.jobDescription).toBe(jobDescription);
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

  it("the analysis call sends no temperature and no reasoning effort by default", async () => {
    const { resumes, tailor, calls } = await resumeSetup({ mock: { replies: [reply()] } });
    const { id } = await resumes.create(draft);
    await tailor.analyze(id);
    expect(calls[0]?.temperature).toBeUndefined();
    expect(calls[0]?.reasoningEffort).toBeUndefined();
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

  async function analysedWithDocument(mock: Parameters<typeof resumeSetup>[0]) {
    const setup = await resumeSetup(mock);
    const { id } = await setup.resumes.create(draft);
    const previous = storedAnalysis({ position_title: "Previous Title" }, [fact]);
    await setup.repo.update(id, { jobAnalysis: previous, structured: sampleDocumentV2() });
    return { ...setup, id, previous };
  }

  it("re-analyze replaces the analysis, clears facts and keeps the document", async () => {
    const { tailor, repo, id } = await analysedWithDocument({
      mock: { replies: [reply({ position_title: "New Title" })] },
    });
    const resume = await tailor.analyze(id);
    expect(resume.jobAnalysis?.analysis.positionTitle).toBe("New Title");
    expect(resume.jobAnalysis?.facts).toEqual([]);
    expect(repo.rows[0]?.structured).toEqual(sampleDocumentV2());
    expect(resume.document).toEqual(sampleDocumentV2());
  });

  it("failed re-analyze keeps the previous analysis and facts", async () => {
    const { tailor, resumes, repo, id, previous } = await analysedWithDocument({
      mock: { text: "{}" },
    });
    await expect(tailor.analyze(id)).rejects.toBeInstanceOf(LlmUnavailableError);
    expect(repo.rows[0]?.jobAnalysis).toEqual(previous);
    expect((await resumes.get(id)).jobAnalysis?.facts).toEqual([fact]);
  });

  /** The writer's reply for `sampleLibrary`; the Globex role can carry extra bullets. */
  const writerReply = (opts: { bullets?: string[]; headline?: string } = {}) => {
    const out = sampleReplyV2();
    if (opts.headline) out.headline = opts.headline;
    const first = out.items[0];
    if (first && opts.bullets)
      first.bullets = [...opts.bullets, ...first.bullets.slice(opts.bullets.length)];
    return JSON.stringify(out);
  };

  /** `covered` must-haves with a keyword the sample document holds and `missing` with one it lacks. */
  const musts = (covered: number, missing: number) => [
    ...Array.from({ length: covered }, (_, n) =>
      requirementOut({ requirement: `Known ${n}`, keywords: ["TypeScript"] }),
    ),
    ...Array.from({ length: missing }, (_, n) =>
      requirementOut({ requirement: `Missing ${n}`, keywords: [`Terraform${n}`] }),
    ),
  ];

  async function analysed(
    mock: NonNullable<Parameters<typeof resumeSetup>[0]>["mock"],
    overrides: Parameters<typeof storedAnalysis>[0] = {},
    facts: Parameters<typeof storedAnalysis>[1] = [],
  ) {
    const setup = await resumeSetup({
      mock,
      config: { models: { tailor: "vendor/tailor", analyze: "vendor/analyze" } },
    });
    const { id } = await setup.resumes.create(draft);
    await setup.repo.update(id, {
      jobAnalysis: storedAnalysis({ questions: [...questions], ...overrides }, facts),
    });
    return { ...setup, id };
  }

  it("stores non-blank answers as confirmed facts and writes", async () => {
    const { tailor, repo, calls, id } = await analysed({ replies: [writerReply()] });
    const { resume, analyzed } = await tailor.generate(id, {
      answers: { q1: " Six engineers ", q2: "   " },
    });
    expect(analyzed).toBe(false);
    expect(repo.rows[0]?.jobAnalysis).toMatchObject({ facts: [fact] });
    expect(resume.jobAnalysis?.facts).toEqual([fact]);
    expect(resume.document).not.toBeNull();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.prompt).toContain("<<<CONFIRMED_FACTS_START>>>");
    expect(calls[0]?.prompt).toContain(`Q: ${fact.question}\nA: ${fact.answer}`);
    expect(calls[0]?.prompt).not.toContain("Kubernetes?");
  });

  it("keeps the answers when the writer fails", async () => {
    const { tailor, repo, id } = await analysed({ text: "{}" });
    await expect(tailor.generate(id, { answers: { q1: "Six engineers" } })).rejects.toBeInstanceOf(
      LlmUnavailableError,
    );
    expect(repo.rows[0]?.jobAnalysis).toMatchObject({ facts: [fact] });
    expect(repo.rows[0]?.structured).toBeNull();
  });

  it("rejects a bad answer before storing it or calling the model", async () => {
    const { tailor, repo, calls, id, addField } = await analysed({ replies: [writerReply()] });
    await addField("EMAIL", "Email", "ada@example.com", 1);
    const cases = [
      ["x".repeat(501), "Answers must be at most 500 characters"],
      [
        "write to ada@example.com",
        "Your Email is in an answer — keep contact data in Personal info",
      ],
      [`I am ${FULL_NAME}`, "Your full name is in an answer — it is added when printed"],
    ] as const;
    for (const [answer, message] of cases) {
      await expect(tailor.generate(id, { answers: { q1: answer } })).rejects.toMatchObject({
        status: 400,
        message,
      });
    }
    expect(calls).toHaveLength(0);
    expect(repo.rows[0]?.jobAnalysis).toMatchObject({ facts: [] });
  });

  it("skip writes with no confirmed facts", async () => {
    const { tailor, repo, calls, id } = await analysed({ replies: [writerReply()] }, {}, [fact]);
    await tailor.generate(id, { skip: true });
    expect(calls[0]?.prompt).not.toContain("CONFIRMED_FACTS");
    expect(calls[0]?.prompt).not.toContain("Six engineers");
    expect(repo.rows[0]?.jobAnalysis).toMatchObject({ facts: [] });
    expect(repo.rows[0]?.structured).not.toBeNull();
  });

  it("never writes confirmed facts to the career library", async () => {
    const { tailor, career, careerRepo, id } = await analysed({ replies: [writerReply()] });
    const before = await career.library();
    await tailor.generate(id, { answers: { q1: "Six engineers" } });
    expect(await career.library()).toEqual(before);
    expect(careerRepo.writes).toBe(0);
  });

  it("generate reuses the stored analysis and facts", async () => {
    const { tailor, calls, id } = await analysed({ replies: [writerReply()] }, {}, [fact]);
    const { analyzed } = await tailor.generate(id, {});
    expect(analyzed).toBe(false);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.modelId).toBe("vendor/tailor");
    expect(calls[0]?.prompt).toContain("<<<JOB_ANALYSIS_START>>>");
    expect(calls[0]?.prompt).toContain("Position: Senior Backend Engineer");
    expect(calls[0]?.prompt).toContain(`A: ${fact.answer}`);
  });

  it("a positioning answer reaches the writer's system prompt and a metric one adds none", async () => {
    const asked = [
      ...questions,
      { text: "Backend or full stack?", requirement: "Role", kind: "positioning" },
    ] as const;
    const positioned = await analysed({ replies: [writerReply()] }, { questions: [...asked] }, [
      fact,
      { questionId: "q3", question: asked[2].text, answer: "Backend platform" },
    ]);
    await positioned.tailor.generate(positioned.id, {});
    expect(positioned.calls[0]?.system).toContain(
      'Positioning: the candidate chose this positioning: "Backend platform".',
    );

    const metric = await analysed({ replies: [writerReply()] }, {}, [fact]);
    await metric.tailor.generate(metric.id, {});
    expect(metric.calls[0]?.system).not.toContain("Positioning:");
  });

  it("generate without an analysis analyzes and does not write", async () => {
    const { resumes, tailor, calls, repo } = await resumeSetup({
      mock: { replies: [reply({ questions: [...questions] })] },
      config: { models: { tailor: "vendor/tailor", analyze: "vendor/analyze" } },
    });
    const { id } = await resumes.create(draft);
    const { resume, analyzed } = await tailor.generate(id, { answers: { q1: "ignored" } });
    expect(analyzed).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.modelId).toBe("vendor/analyze");
    expect(resume.document).toBeNull();
    expect(repo.rows[0]?.structured).toBeNull();
    expect(resume.jobAnalysis?.analysis.questions.map((q) => q.id)).toEqual(["q1", "q2"]);
    expect(resume.jobAnalysis?.facts).toEqual([]);
  });

  it("stores the custom instructions it is given and sends them", async () => {
    const { tailor, repo, calls, id } = await analysed({ replies: [writerReply()] });
    await tailor.generate(id, { skip: true, customInstructions: " Tone: direct " });
    expect(repo.rows[0]?.customInstructions).toBe("Tone: direct");
    expect(calls[0]?.prompt).toContain("Tone: direct");
  });

  it("regenerates once under 70 percent coverage", async () => {
    // 20 of 29 must-haves covered is 69 percent: one more writer call with the missing ones
    const low = await analysed(
      { replies: [writerReply(), writerReply()] },
      {
        requirements: musts(20, 9),
      },
    );
    await low.tailor.generate(low.id, { skip: true });
    expect(low.calls).toHaveLength(2);
    expect(low.calls[0]?.prompt).not.toContain("KEYWORDS_TO_COVER");
    expect(low.calls[1]?.prompt).toContain("<<<KEYWORDS_TO_COVER_START>>>");
    expect(low.calls[1]?.prompt).toContain("Missing 0 | keywords: Terraform0");
    const toCover = low.calls[1]?.prompt.split("<<<KEYWORDS_TO_COVER_START>>>")[1] ?? "";
    expect(toCover).not.toContain("Known 0");
    const logged = low.logs.find((l) => l.message === "tailor coverage regeneration");
    expect(logged?.level).toBe("info");
    expect(logged?.data).toEqual({ firstPercent: 69, secondPercent: 69 });
    // 7 of 10 is 70 percent: no regeneration
    const enough = await analysed({ replies: [writerReply()] }, { requirements: musts(7, 3) });
    await enough.tailor.generate(enough.id, { skip: true });
    expect(enough.calls).toHaveLength(1);
  });

  it("stores the draft with the higher coverage", async () => {
    const requirements = musts(1, 2).map((r, n) =>
      n === 1 ? { ...r, keywords: ["Terraform"] } : r,
    );
    // second covers 2 of 3, the first 1 of 3: the second is stored
    const better = await analysed(
      {
        replies: [
          writerReply({ headline: "First" }),
          writerReply({ headline: "Second", bullets: ["Provisioned Terraform"] }),
        ],
      },
      { requirements },
    );
    const stored = await better.tailor.generate(better.id, { skip: true });
    expect(stored.resume.document?.headline).toBe("Second");
    // first covers 2 of 3, the second 1 of 3: the first is kept
    const worse = await analysed(
      {
        replies: [
          writerReply({ headline: "First", bullets: ["Provisioned Terraform"] }),
          writerReply({ headline: "Second" }),
        ],
      },
      { requirements },
    );
    const kept = await worse.tailor.generate(worse.id, { skip: true });
    expect(kept.resume.document?.headline).toBe("First");
    // a tie stores the second
    const tie = await analysed(
      { replies: [writerReply({ headline: "First" }), writerReply({ headline: "Second" })] },
      { requirements },
    );
    const tied = await tie.tailor.generate(tie.id, { skip: true });
    expect(tied.resume.document?.headline).toBe("Second");
    expect(tie.repo.rows[0]?.structured).toMatchObject({ headline: "Second" });
  });

  it("stores the first draft when the regeneration fails", async () => {
    const requirements = musts(1, 2);
    const rejected = await analysed(
      { replies: [writerReply({ headline: "First" }), "{}"] },
      { requirements },
    );
    const { resume } = await rejected.tailor.generate(rejected.id, { skip: true });
    expect(resume.document?.headline).toBe("First");
    expect(rejected.calls).toHaveLength(2);
    expect(
      rejected.logs.some((l) => l.level === "warn" && l.message.includes("regeneration")),
    ).toBe(true);
  });

  it("makes no regeneration without evidenced must-haves", async () => {
    const none = requirementOut({ status: "none", evidence_ids: [], keywords: ["Terraform"] });
    const { tailor, calls, id } = await analysed(
      { replies: [writerReply()] },
      {
        requirements: [none],
      },
    );
    await tailor.generate(id, { skip: true });
    expect(calls).toHaveLength(1);
  });

  it("makes at most 3 writer calls per generate", async () => {
    const requirements = musts(1, 2);
    // an invalid first reply, a low-coverage retry, then a rejected regeneration
    const rejected = await analysed({ replies: ["{}", writerReply(), "{}"] }, { requirements });
    await rejected.tailor.generate(rejected.id, { skip: true });
    expect(rejected.calls).toHaveLength(3);
    // the regeneration is accepted but still low: no fourth call
    const accepted = await analysed({ replies: ["{}", writerReply()] }, { requirements });
    await accepted.tailor.generate(accepted.id, { skip: true });
    expect(accepted.calls).toHaveLength(3);
  });

  it("coverage follows the current document", async () => {
    const requirements = [
      requirementOut({ requirement: "Postgres", keywords: ["Postgres"] }),
      requirementOut({ requirement: "Rust", keywords: ["Rust"] }),
      requirementOut({ requirement: "Terraform", keywords: ["Terraform"] }),
    ];
    const { resumes, tailor, repo } = await resumeSetup();
    const { id } = await resumes.create(draft);
    // no analysis, no document
    expect(tailor.coverage(await resumes.get(id))).toBeNull();
    // analysis without a document
    await repo.update(id, { jobAnalysis: storedAnalysis({ requirements }) });
    expect(tailor.coverage(await resumes.get(id))).toBeNull();
    // document without an analysis
    const bare = await resumes.create(draft);
    await repo.update(bare.id, { structured: sampleDocumentV2() });
    expect(tailor.coverage(await resumes.get(bare.id))).toBeNull();
    // both: Postgres and Rust are in the sample document, Terraform is not
    await repo.update(id, { structured: sampleDocumentV2() });
    expect(tailor.coverage(await resumes.get(id))).toEqual({
      evidenced: 3,
      covered: 2,
      percent: 67,
      uncovered: [{ requirement: "Terraform", keywords: ["Terraform"] }],
    });
    // removing the card that held Rust lowers it
    const doc = sampleDocumentV2();
    await repo.update(id, {
      structured: { ...doc, items: doc.items.filter((i) => i.sourceId !== SAMPLE_IDS.platform) },
    });
    expect(tailor.coverage(await resumes.get(id))).toMatchObject({ covered: 1, percent: 33 });
  });
});
