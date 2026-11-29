import { describe, expect, it } from "vitest";
import { NotFoundError } from "../../../src/services/errors";
import { item } from "../../support/career";
import { recruiterSetup } from "../../support/recruiter-chat";

const ID = "00000000-0000-4000-8000-000000000042";

describe("recruiter chat service resume context", () => {
  it("returns the company and short job description of a resume", async () => {
    const { repo, recruiterChat } = await recruiterSetup();
    repo.resumes.set(ID, { title: "T", company: "Acme", jobDescriptionShort: "- Postgres" });
    repo.resumes.set("00000000-0000-4000-8000-000000000043", { title: "Bare" });

    expect(await recruiterChat.resumeContext(ID)).toEqual({
      company: "Acme",
      jobDescriptionShort: "- Postgres",
    });
    expect(await recruiterChat.resumeContext("00000000-0000-4000-8000-000000000043")).toEqual({
      company: null,
      jobDescriptionShort: null,
    });
  });

  it("answers not found for a missing or malformed id", async () => {
    const { recruiterChat } = await recruiterSetup();
    for (const id of ["00000000-0000-4000-8000-00000000ffff", "not-a-uuid", ""]) {
      const error = await recruiterChat.resumeContext(id).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(NotFoundError);
      expect((error as NotFoundError).message).toBe("Tailored Resume not found");
    }
  });

  it("sends an Early Career section after Experience", async () => {
    const { recruiterChat, repo, calls, newChat } = await recruiterSetup();
    const id = "00000000-0000-4000-8000-000000000049";
    const old = item("experience", { title: "Old role", organisation: "Crefisa", startYear: 2003 });
    const recent = item("experience", {
      title: "Recent role",
      organisation: "UOL",
      startYear: 2015,
    });
    repo.resumes.set(id, {
      title: "Tailored",
      structured: {
        version: 2,
        headline: "",
        summary: "",
        items: [
          { ...old, sourceId: null, earlyCareer: true },
          { ...recent, sourceId: null },
        ],
      },
    });
    const chat = await newChat({ tailoredResumeId: id });
    const { stream } = await recruiterChat.ask(chat, [{ role: "user", content: "Hi" }]);
    const reader = stream.getReader();
    while (!(await reader.read()).done);
    const system = calls[0]?.system ?? "";
    const experience = system.indexOf("## Experience");
    const early = system.indexOf("## Early Career");
    expect(experience).toBeGreaterThan(-1);
    expect(early).toBeGreaterThan(experience);
    expect(system.slice(experience, early)).toContain("### Recent role");
    expect(system.slice(early)).toContain("### Old role");
  });
});
