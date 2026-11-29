import { randomUUID } from "node:crypto";
import { type CareerItem, KIND_META, KINDS } from "../career/item.js";
import { cleanLine, cleanText, parseDocument, type ResumeDocument } from "./document.js";
import type { TailorOutput } from "./output.js";
import { checkSkillGroups } from "./skills.js";

export type AssembleFailure = "unknown_id" | "duplicate_id" | "schema";
export type AssembleResult =
  | { ok: true; doc: ResumeDocument; restored: CareerItem[] }
  | { ok: false; reason: AssembleFailure };

const RESTORED_KINDS: readonly string[] = ["experience", "education", "certification", "language"];

/**
 * The CV stack in the model's order: each returned entry takes the first unused CV entry it matches
 * (case-insensitive, CV spelling), then the unused CV entries follow in CV order. Every CV entry is
 * kept once per occurrence; nothing is added.
 */
export function orderStack(cv: string[], returned: string[]): string[] {
  const key = (s: string) => s.trim().toLowerCase();
  const used = cv.map(() => false);
  const ordered: string[] = [];
  for (const entry of returned) {
    const index = cv.findIndex((s, i) => !used[i] && key(s) === key(entry));
    if (index < 0) continue;
    used[index] = true;
    ordered.push(cv[index] as string);
  }
  return [...ordered, ...cv.filter((_, i) => !used[i])];
}

/** The model's text, except an empty CV text stays empty and an emptied CV text is kept. */
function textOf(cv: string, rewritten: string): string {
  if (cv.trim() === "" || rewritten === "") return cv;
  return rewritten;
}

function bodyOf(item: CareerItem, returned?: TailorOutput["items"][number]) {
  const meta = KIND_META[item.kind];
  if (!returned) return { text: item.text, bullets: item.bullets };
  return {
    skills: orderStack(item.skills, returned.skills),
    text: meta.fields.includes("text") ? textOf(item.text, cleanText(returned.text)) : item.text,
    bullets: meta.fields.includes("bullets")
      ? returned.bullets
          .map(cleanLine)
          .filter((b) => b !== "")
          .slice(0, item.bullets.length)
      : item.bullets,
  };
}

/**
 * Builds the Resume Document from the Career Library. Typed fields are copied by code; the model
 * supplies the headline, the summary, item order per kind, and text and bullets only.
 */
export function assemble(
  library: CareerItem[],
  ids: Map<string, string>,
  out: TailorOutput,
): AssembleResult {
  const byTag = new Map(library.map((item) => [ids.get(item.id), item]));
  const seen = new Set<string>();
  const kept: ResumeDocument["items"] = [];
  for (const returned of out.items) {
    const source = byTag.get(returned.source_id);
    if (!source) return { ok: false, reason: "unknown_id" };
    // Skill groups come from out.skill_groups, checked against the library; an item entry is ignored.
    if (source.kind === "skill_group") continue;
    if (seen.has(source.id)) return { ok: false, reason: "duplicate_id" };
    seen.add(source.id);
    kept.push({ ...source, ...bodyOf(source, returned), id: randomUUID(), sourceId: source.id });
  }
  const restored = library.filter(
    (item) => RESTORED_KINDS.includes(item.kind) && !seen.has(item.id),
  );
  const restoredItems = restored.map((item) => ({
    ...item,
    id: randomUUID(),
    sourceId: item.id,
  }));
  const skillGroups = checkSkillGroups(out.skill_groups, library);
  const items = [...kept, ...restoredItems, ...skillGroups].sort(
    (a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind),
  );
  const result = parseDocument({
    version: 2,
    headline: cleanLine(out.headline),
    summary: cleanText(out.summary),
    items,
  });
  return result.ok ? { ok: true, doc: result.doc, restored } : { ok: false, reason: "schema" };
}
