import { describe, expect, it } from "vitest";
import { z } from "zod";
import { annotate, TailorOutputSchema } from "../../../../src/services/tailor/output";
import { item, sampleLibrary } from "../../../support/career";

type Node = Record<string, unknown>;

function walk(node: unknown, visit: (n: Node) => void): void {
  if (Array.isArray(node)) {
    for (const n of node) walk(n, visit);
  } else if (node && typeof node === "object") {
    visit(node as Node);
    for (const v of Object.values(node)) walk(v, visit);
  }
}

describe("tailor output schema", () => {
  const json = z.toJSONSchema(TailorOutputSchema) as Node;

  it("describes every property and array of the model-facing schema", () => {
    const missing: string[] = [];
    const check = (path: string, n: Node) => {
      if (typeof n.description !== "string" || n.description.trim() === "") missing.push(path);
    };
    const visit = (schema: Node, path: string) => {
      if (schema.properties) {
        for (const [name, prop] of Object.entries(schema.properties as Record<string, Node>)) {
          check(`${path}.${name}`, prop);
          visit(prop, `${path}.${name}`);
        }
      }
      if (schema.items) {
        // Object items are described through their properties; scalar items need their own text.
        if (!(schema.items as Node).properties) check(`${path}[]`, schema.items as Node);
        visit(schema.items as Node, `${path}[]`);
      }
    };
    visit(json, "$");
    expect(missing).toEqual([]);
  });

  it("requires every field and carries no length keywords", () => {
    const keywords = ["maxLength", "minLength", "maxItems", "minItems"];
    walk(json, (n) => {
      for (const k of keywords) expect(n).not.toHaveProperty(k);
      if (n.properties) expect(n.required).toEqual(Object.keys(n.properties as Node));
    });
  });

  it("accepts a well-formed reply and rejects a missing field", () => {
    const ok = {
      headline: "h",
      summary: "s",
      items: [{ source_id: "c1", text: "", bullets: ["b"], skills: ["Go"] }],
      skill_groups: [{ title: "Backend", skills: ["Go"] }],
      score: 50,
      score_rationale: "r",
      missing_skills: [],
      omissions: [],
      job_description_short: "- Role",
    };
    expect(TailorOutputSchema.safeParse(ok).success).toBe(true);
    expect(
      TailorOutputSchema.safeParse({ ...ok, items: [{ source_id: "c1", text: "" }] }).success,
    ).toBe(false);
    expect(
      TailorOutputSchema.safeParse({
        ...ok,
        items: [{ source_id: "c1", text: "", bullets: ["b"] }],
      }).success,
    ).toBe(false);
    expect(TailorOutputSchema.safeParse({ ...ok, headline: undefined }).success).toBe(false);
    expect(TailorOutputSchema.safeParse({ ...ok, summary: undefined }).success).toBe(false);
  });

  it("requires and describes job_description_short", () => {
    const field = (json.properties as Record<string, Node>).job_description_short as Node;
    expect(json.required).toContain("job_description_short");
    expect(field.type).toBe("string");
    expect(field.description).toContain("recruiter chat");
    expect(field.description).toContain("at most 2000 characters");
  });

  it("describes the id the model must return as the bracketed id after a title", () => {
    const items = (json.properties as Record<string, Node>).items as Node;
    const props = (items.items as Node).properties as Record<string, Node>;
    expect(Object.keys(props)).toEqual(["source_id", "text", "bullets", "skills"]);
    expect(props.source_id?.description).toContain("in brackets");
  });

  it("requires each item's stack ordered by the job", () => {
    const items = (json.properties as Record<string, Node>).items as Node;
    const entry = items.items as Node;
    expect(entry.required).toContain("skills");
    const skills = (entry.properties as Record<string, Node>).skills as Node;
    expect(skills.type).toBe("array");
    expect(skills.description).toContain("Every entry of that item's stack");
    expect(skills.description).toContain("ordered with the technologies the job asks for first");
    expect((skills.items as Node).description).toContain("spelled as the CV spells it");
  });
});

describe("tailor assessment schema", () => {
  const json = z.toJSONSchema(TailorOutputSchema) as Node;
  const props = json.properties as Record<string, Node>;

  it("requires and describes every assessment field", () => {
    for (const name of ["score", "score_rationale", "missing_skills", "omissions"]) {
      expect(json.required, name).toContain(name);
      expect(typeof props[name]?.description, name).toBe("string");
      expect(String(props[name]?.description).trim(), name).not.toBe("");
    }
    expect(props.score?.type).toBe("integer");
    const skill = (props.missing_skills as Node).items as Node;
    expect(skill.type).toBe("string");
    expect(typeof skill.description).toBe("string");
    const omission = (props.omissions as Node).items as Node;
    const fields = omission.properties as Record<string, Node>;
    expect(Object.keys(fields)).toEqual(["what", "reason"]);
    expect(omission.required).toEqual(["what", "reason"]);
    expect(typeof fields.what?.description).toBe("string");
    expect(typeof fields.reason?.description).toBe("string");
  });

  it("asks omissions to name items by title, never by id", () => {
    const omission = (props.omissions as Node).items as Node;
    const what = (omission.properties as Record<string, Node>).what?.description as string;
    expect(what).toContain("Name the item by its title and organisation, never by its id");
  });

  it("score rates the original career library", () => {
    const description = props.score?.description as string;
    expect(description).toContain("original career library");
    expect(description).toContain("not the rewritten resume");
  });
});

describe("annotate", () => {
  it("numbers items c1..cn in library order", () => {
    const lib = sampleLibrary().items;
    const ids = annotate(lib);
    expect([...ids.values()]).toEqual(lib.map((_, n) => `c${n + 1}`));
    expect([...ids.keys()]).toEqual(lib.map((i) => i.id));
  });

  it("is empty for an empty library", () => {
    expect(annotate([]).size).toBe(0);
  });

  it("numbers per call from one regardless of kind", () => {
    const a = item("honour");
    const b = item("experience");
    expect(annotate([a, b]).get(b.id)).toBe("c2");
  });
});
