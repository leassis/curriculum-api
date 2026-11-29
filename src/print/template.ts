import type { JSX } from "hono/jsx/jsx-runtime";

/** One Career Item as the print template sees it: no `id` or `sourceId`, inline markdown in `text` and `bullets`. */
export interface PrintItem {
  kind:
    | "experience"
    | "project"
    | "education"
    | "certification"
    | "course"
    | "skill_group"
    | "language"
    | "publication"
    | "honour";
  title: string;
  organisation: string;
  location: string;
  startYear: number | null;
  startMonth: number | null;
  endYear: number | null;
  endMonth: number | null;
  current: boolean;
  /** Inline markdown; render it with `<Text>`. */
  text: string;
  /** Inline markdown; render each with `<Inline>`. */
  bullets: string[];
  /** Tech stack for experience and projects, or the skills of a skill group. */
  skills: string[];
  level: string;
  /** Resume only: the role belongs in the Early Career section. Always false on the profile print. */
  earlyCareer: boolean;
}

/** Everything a print page shows, already resolved: plain text except `text` and `bullets`. */
export interface PrintData {
  /** `"resume"` for a Tailored Resume, `"profile"` for the full curriculum print. */
  document: "resume" | "profile";
  fullName: string;
  /** The Personal Header, resolved for print. */
  header: { key: string; label: string; value: string }[];
  headline: string;
  summary: string;
  /** In resume order. */
  items: PrintItem[];
  pageSize: "A4" | "Letter";
  /** No headline, summary or items. */
  empty: boolean;
  /** Labels of Personal Info Fields found in the printed content. */
  warnings: string[];
}

/** The host's component that renders the whole print page (`<html>` included). */
export type PrintTemplate = (props: {
  data: PrintData;
  /** The Print Chrome: print button, back link, tip, warnings banner and script. */
  chrome: JSX.Element;
}) => JSX.Element | Promise<JSX.Element>;
