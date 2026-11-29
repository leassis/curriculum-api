import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { exitCode, fixture, formatResults, runChecks } from "../../../scripts/verify-tailor-checks";
import type { Assessment } from "../../../src/services/tailor/assessment";
import type { ResumeDocument } from "../../../src/services/tailor/document";

function itemStrings(
  i: ResumeDocument["items"][number] | ReturnType<typeof fixture>["library"][number],
) {
  return [i.title, i.organisation, i.location, i.level, i.text, ...i.bullets, ...i.skills];
}

function passingDoc(): ResumeDocument {
  const fix = fixture();
  return {
    version: 2,
    headline: "Backend engineer",
    summary: "Builds billing services.",
    items: fix.library.map((i) => ({
      ...i,
      bullets: i.id === fix.oldRoleId ? i.bullets.slice(0, 1) : i.bullets,
      text: i.id === fix.oldRoleId ? "" : i.text,
      ...(i.id === fix.oldRoleId ? { earlyCareer: true } : {}),
      sourceId: i.id,
    })),
  };
}

const passingAssessment = (): Assessment => ({
  score: 70,
  rationale: "Good fit apart from Terraform.",
  missingSkills: ["Terraform (infrastructure as code)"],
  omissions: [{ what: "Recipe organiser", reason: "Unrelated to the role." }],
});

describe("verify tailor", () => {
  it("fixtures hold one absent skill, an old role and an unrelated project", () => {
    const fix = fixture();
    const haystack = fix.library.flatMap(itemStrings).join("\n").toLowerCase();
    const absent = fix.requiredSkills.filter((s) => !haystack.includes(s.toLowerCase()));
    expect(absent).toEqual([fix.absentSkill]);
    for (const skill of fix.requiredSkills) expect(fix.jobDescription).toContain(skill);

    const old = fix.library.find((i) => i.id === fix.oldRoleId);
    expect(old?.kind).toBe("experience");
    expect(old?.current).toBe(false);
    expect(old?.endYear ?? 9999).toBeLessThanOrEqual(2007);
    expect(old?.bullets.length).toBeGreaterThanOrEqual(3);

    const project = fix.library.find((i) => i.kind === "project");
    expect(project).toBeDefined();
    expect(fix.jobDescription.toLowerCase()).not.toContain("recipe");
    expect(fix.jobDescription.toLowerCase()).not.toContain("flutter");
  });

  it("checks the old role is marked early career", () => {
    const fix = fixture();
    const pass = runChecks(passingDoc(), passingAssessment(), fix);
    expect(pass.map((r) => r.pass)).toEqual([true, true, true, true]);
    expect(formatResults(pass).map((l) => l.slice(0, 5))).toEqual([
      "PASS ",
      "PASS ",
      "PASS ",
      "PASS ",
    ]);

    const leaking = passingDoc();
    leaking.summary = "Experienced with terraform.";
    const notReported: Assessment = { ...passingAssessment(), missingSkills: ["Kubernetes"] };
    const noReason: Assessment = {
      ...passingAssessment(),
      omissions: [{ what: "Recipe organiser", reason: "  " }],
    };
    const unmarked = passingDoc();
    const oldItem = unmarked.items.find((i) => i.sourceId === fix.oldRoleId);
    if (oldItem) oldItem.earlyCareer = false;
    const results = [
      runChecks(leaking, passingAssessment(), fix),
      runChecks(passingDoc(), notReported, fix),
      runChecks(passingDoc(), noReason, fix),
      runChecks(unmarked, passingAssessment(), fix),
    ];
    for (const [index, run] of results.entries()) {
      expect(
        run.map((r) => r.pass),
        `check ${index + 1}`,
      ).toEqual([0, 1, 2, 3].map((n) => n !== index));
    }
    const lines = formatResults(results[0] ?? []);
    expect(lines[0]).toMatch(/^FAIL absent skill is not in the resume/);
    expect(lines.slice(1).every((l) => l.startsWith("PASS "))).toBe(true);
  });

  it("exits 1 when any check fails", () => {
    const fix = fixture();
    const pass = runChecks(passingDoc(), passingAssessment(), fix);
    expect(exitCode(pass)).toBe(0);
    for (let n = 0; n < 4; n++) {
      const failing = pass.map((r, i) => (i === n ? { ...r, pass: false } : r));
      expect(exitCode(failing)).toBe(1);
    }
  });

  it("exits 2 without OPENROUTER_API_KEY", () => {
    const root = join(import.meta.dirname, "../../..");
    const run = spawnSync(process.execPath, ["--import", "tsx", "scripts/verify-tailor.ts"], {
      cwd: root,
      env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" },
      encoding: "utf8",
      timeout: 30_000,
    });
    expect(run.status).toBe(2);
    expect(run.stderr).toContain("OPENROUTER_API_KEY is required");
  }, 40_000);
});
