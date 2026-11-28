import { type CareerItem, KIND_META, KINDS, type Kind } from "./item";

export const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const RANGE_SEPARATOR = " – ";
export const META_SEPARATOR = " · ";

const END_LABELS: Partial<Record<Kind, string>> = {
  experience: "Present",
  project: "Present",
  certification: "No expiry",
};

export function endLabel(kind: Kind): string | undefined {
  return END_LABELS[kind];
}

export function formatDate(year: number, month?: number | null): string {
  return month ? `${MONTHS[month - 1]} ${year}` : `${year}`;
}

/** The fields `dateRange` reads, so print items (which carry no `id`) work too. */
export type Dated = Pick<
  CareerItem,
  "kind" | "startYear" | "startMonth" | "endYear" | "endMonth" | "current"
>;

export function dateRange(item: Dated): string {
  const start = item.startYear === null ? "" : formatDate(item.startYear, item.startMonth);
  let end = "";
  if (item.current) end = endLabel(item.kind) ?? "";
  else if (item.endYear !== null) end = formatDate(item.endYear, item.endMonth);
  if (start && end) return `${start}${RANGE_SEPARATOR}${end}`;
  if (end) return `– ${end}`;
  return start;
}

/** The fields `metaLine` reads, so print items (which carry no `id`) work too. */
export type Metadata = Dated & Pick<CareerItem, "organisation" | "location" | "level">;

export function metaLine(item: Metadata): string {
  switch (item.kind) {
    case "skill_group":
      return "";
    case "language":
      return item.level;
    case "experience":
      return [item.organisation, item.location, dateRange(item)]
        .filter(Boolean)
        .join(META_SEPARATOR);
    default:
      return [item.organisation, dateRange(item)].filter(Boolean).join(META_SEPARATOR);
  }
}

export interface KindGroup<T extends { kind: Kind } = CareerItem> {
  kind: Kind;
  section: string;
  items: T[];
}

export function groupByKind<T extends { kind: Kind }>(items: T[]): KindGroup<T>[] {
  return KINDS.map((kind) => ({
    kind,
    section: KIND_META[kind].section,
    items: items.filter((i) => i.kind === kind),
  }));
}
