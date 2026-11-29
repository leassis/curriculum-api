import { z } from "zod";
import { CareerItemObject, MAX_ITEMS, refineItem } from "../career/item.js";

export const MAX_DOCUMENT_CHARS = 100_000;

/** `earlyCareer` is absent on documents stored before Early Career existed; absent reads as false. */
const DocumentItemSchema = CareerItemObject.extend({
  sourceId: z.uuid().nullable(),
  earlyCareer: z.boolean().optional(),
}).superRefine(refineItem);

/** The single definition of a stored Tailored Resume. */
export const ResumeDocumentSchema = z
  .object({
    version: z.literal(2),
    headline: z.string().max(200),
    summary: z.string().max(4000),
    items: z
      .array(DocumentItemSchema)
      .max(MAX_ITEMS, `The resume is limited to ${MAX_ITEMS} items`),
  })
  .superRefine((doc, ctx) => {
    if (JSON.stringify(doc).length > MAX_DOCUMENT_CHARS) {
      ctx.addIssue({
        code: "custom",
        message: `document exceeds ${MAX_DOCUMENT_CHARS} characters`,
      });
    }
  });

export type ResumeDocument = z.infer<typeof ResumeDocumentSchema>;
export type ResumeItem = ResumeDocument["items"][number];

export type ParseDocumentResult = { ok: true; doc: ResumeDocument } | { ok: false; path: string };

/** Validates a value; on failure returns the first failing field path, e.g. `items.2.title`. */
export function parseDocument(value: unknown): ParseDocumentResult {
  const parsed = ResumeDocumentSchema.safeParse(value);
  if (parsed.success) return { ok: true, doc: parsed.data };
  const path = parsed.error.issues[0]?.path.join(".") ?? "";
  return { ok: false, path: path || "document" };
}

const PREFIX = /^(?:#{1,6}|[-*]) /;

/** Removes one leading markdown heading or bullet marker (`# `..`###### `, `- `, `* `). */
export function stripPrefix(s: string): string {
  return s.replace(PREFIX, "");
}

/** A text field: a heading or bullet marker is stripped from the start of every line. */
export function cleanText(s: string): string {
  return s
    .split(/\r?\n/)
    .map((line) => stripPrefix(line.trimStart()).trimEnd())
    .join("\n")
    .trim();
}

/** A heading or bullet: one line, each line break replaced by one space, leading marker stripped. */
export function cleanLine(s: string): string {
  return stripPrefix(s.replace(/[ \t]*\r?\n[ \t]*/g, " ").trimStart()).trim();
}
