import { groupByKind } from "../services/career/display.js";
import type { Kind } from "../services/career/item.js";
import type { PrintItem } from "./template.js";

/** A resume print section: `key` says how the default template draws it. */
export interface ResumeSection {
  key: Kind | "early_career" | "education_certification";
  heading: string;
  items: PrintItem[];
}

export const EARLY_CAREER_HEADING = "Early Career";
export const EDUCATION_CERTIFICATION_HEADING = "Education & Certification";

/**
 * The sections of a resume print, in Career Library order: Early Career roles leave Experience
 * and form their own section after it; education and certification items share one section at
 * Education's place. Empty sections are left out.
 */
export function resumeSections(items: PrintItem[]): ResumeSection[] {
  const early = items.filter((i) => i.kind === "experience" && i.earlyCareer);
  const rest = items.filter((i) => !(i.kind === "experience" && i.earlyCareer));
  const sections: ResumeSection[] = [];
  for (const group of groupByKind(rest)) {
    if (group.kind === "certification") continue;
    if (group.kind === "education") {
      sections.push({
        key: "education_certification",
        heading: EDUCATION_CERTIFICATION_HEADING,
        items: [...group.items, ...rest.filter((i) => i.kind === "certification")],
      });
    } else {
      sections.push({ key: group.kind, heading: group.section, items: group.items });
    }
    if (group.kind === "experience") {
      sections.push({ key: "early_career", heading: EARLY_CAREER_HEADING, items: early });
    }
  }
  return sections.filter((s) => s.items.length > 0);
}

/** Escapes the characters `<Inline>` reads as markdown, so a title prints as written. */
const plain = (s: string): string => s.replace(/[\\*_`[\]()!]/g, "\\$&");

/** ` (2003 – 2007)`: years only, never months or "No expiry"; one year when the other is missing or equal. */
const years = (item: PrintItem): string => {
  const { startYear, endYear } = item;
  const end = item.current ? null : endYear;
  if (startYear !== null && end !== null && end !== startYear) return ` (${startYear} – ${end})`;
  const year = startYear ?? end;
  return year === null ? "" : ` (${year})`;
};

/** `**Title**, Company, City (years): first bullet`; the city and the bullet are left out when absent. */
export function earlyCareerLine(item: PrintItem): string {
  const place = [item.organisation, item.location].filter((s) => s !== "").map(plain);
  const head = [`**${plain(item.title)}**`, ...place].join(", ");
  const bullet = item.bullets[0];
  return `${head}${years(item)}${bullet ? `: ${bullet}` : ""}`;
}

/** `**Title**, Organisation (years)` for an education or certification item. */
export function educationLine(item: PrintItem): string {
  const head = [
    `**${plain(item.title)}**`,
    ...(item.organisation ? [plain(item.organisation)] : []),
  ];
  return `${head.join(", ")}${years(item)}`;
}

/** `English (C1) · Portuguese (Native)`; a language without a level is its title alone. */
export function languagesLine(items: PrintItem[]): string {
  return items
    .map((i) => (i.level ? `${plain(i.title)} (${plain(i.level)})` : plain(i.title)))
    .join(" · ");
}
