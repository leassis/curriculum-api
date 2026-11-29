import { randomUUID } from "node:crypto";
import type { CareerItem } from "../career/item.js";
import { cleanLine, type ResumeItem } from "./document.js";

export interface SkillGroupReply {
  title: string;
  skills: string[];
}

const key = (s: string) => s.trim().toLowerCase();

/** Every skill the library holds in a stack or skill group, by lowercase key, in library spelling. */
function librarySkills(library: CareerItem[]): Map<string, string> {
  const known = new Map<string, string>();
  for (const item of library) {
    for (const skill of item.skills) {
      const k = key(skill);
      if (k !== "" && !known.has(k)) known.set(k, skill.trim());
    }
  }
  return known;
}

/**
 * Turns the model's regrouped skills into skill-group resume items. An entry the library does not
 * hold is dropped, a kept entry takes the library spelling, a group left empty is dropped. When no
 * group survives, the library's own skill groups are copied.
 */
export function checkSkillGroups(groups: SkillGroupReply[], library: CareerItem[]): ResumeItem[] {
  const known = librarySkills(library);
  const checked: ResumeItem[] = [];
  for (const group of groups) {
    const title = cleanLine(group.title);
    const seen = new Set<string>();
    const skills: string[] = [];
    for (const entry of group.skills) {
      const k = key(entry);
      const spelled = known.get(k);
      if (spelled === undefined || seen.has(k)) continue;
      seen.add(k);
      skills.push(spelled);
    }
    if (title === "" || skills.length === 0) continue;
    checked.push({
      id: randomUUID(),
      sourceId: null,
      kind: "skill_group",
      title,
      organisation: "",
      location: "",
      startYear: null,
      startMonth: null,
      endYear: null,
      endMonth: null,
      current: false,
      text: "",
      bullets: [],
      skills,
      level: "",
    });
  }
  if (checked.length > 0) return checked;
  return library
    .filter((item) => item.kind === "skill_group")
    .map((item) => ({ ...item, id: randomUUID(), sourceId: item.id }));
}
