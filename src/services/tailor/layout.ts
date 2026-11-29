import type { CareerItem } from "../career/item.js";

/**
 * Library ids of the experience items that go to Early Career: ended roles whose end year is at
 * or before `year`. A current role or one without an end year never qualifies; a null year (the
 * setting is off) picks nothing.
 */
export function earlyCareerIds(library: CareerItem[], year: number | null): Set<string> {
  const ids = new Set<string>();
  if (year === null) return ids;
  for (const item of library) {
    if (
      item.kind === "experience" &&
      !item.current &&
      item.endYear !== null &&
      item.endYear <= year
    ) {
      ids.add(item.id);
    }
  }
  return ids;
}

/** Code-owned layout rules appended to the tailor system prompt. */
export function layoutRules(opts: {
  earlyCareerTags: string[];
  maxOlderBullets: number | null;
}): string {
  const lines = ["## Resume layout rules", ""];
  if (opts.earlyCareerTags.length > 0) {
    lines.push(
      `Early Career roles (${opts.earlyCareerTags.join(", ")}): the resume prints each of these as one line. Return each with exactly one bullet, one sentence, the highlight of that role most relevant to the job. Keep every one of them in items.`,
      "",
    );
  }
  if (opts.maxOlderBullets !== null) {
    lines.push(
      `Roles that are neither the current role nor an Early Career role: return 1 to ${opts.maxOlderBullets} bullets each, the ones most relevant to the job.`,
      "",
    );
  }
  lines.push(
    "Skills: return skill_groups, the skills regrouped for the job with the job's must-haves first. Group titles may be new (for example Leadership), but every skill must be one the career library already lists; never add one.",
    "",
    "Courses: leave out any course that does not help for this job; do not return it in items.",
  );
  return lines.join("\n");
}
