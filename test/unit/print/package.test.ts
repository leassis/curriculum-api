import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { PrintData, PrintItem, PrintTemplate } from "../../../src/index";
import * as entry from "../../../src/index";

const root = join(__dirname, "../../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

const sourceFiles = (dir: string): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sourceFiles(join(dir, e.name)) : [join(dir, e.name)],
  );

const importsAdmin = (source: string) => /(?:from|import)\s*\(?\s*["'][^"']*\/admin\//.test(source);

describe("print package", () => {
  it("exports the print api without importing admin", () => {
    expect(typeof entry.Inline).toBe("function");
    expect(typeof entry.Text).toBe("function");
    expect(typeof entry.dateRange).toBe("function");
    expect(typeof entry.groupByKind).toBe("function");

    // The types must be usable from the entry (checked by typecheck).
    const item: PrintItem | undefined = undefined;
    const data: PrintData | undefined = undefined;
    const template: PrintTemplate | undefined = undefined;
    expect([item, data, template]).toEqual([undefined, undefined, undefined]);

    expect(importsAdmin(read("src/index.ts"))).toBe(false);
    for (const file of sourceFiles("src/print")) {
      expect(importsAdmin(read(file)), file).toBe(false);
    }
  });

  it("lists hono as a peer and dev dependency only", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.peerDependencies.hono).toBe("^4.13.21");
    expect(pkg.devDependencies.hono).toBeTruthy();
    expect(pkg.dependencies.hono).toBeUndefined();
  });

  it("documents the print template api in the readme", () => {
    const readme = read("README.md");
    for (const term of [
      "printTemplate",
      'jsxImportSource": "hono/jsx"',
      "Inline",
      "Text",
      "dateRange",
      "groupByKind",
      "chrome",
      "async",
      "500",
    ]) {
      expect(readme, term).toContain(term);
    }
  });

  it("shows the jsx pragma for react apps in the readme", () => {
    const readme = read("README.md");
    const fence = readme.match(/```tsx\n([\s\S]*?)```/);
    expect(fence?.[1]?.startsWith("/** @jsxImportSource hono/jsx */")).toBe(true);
  });

  it("defines Print Template and Print Chrome in the glossary", () => {
    const glossary = read("GLOSSARY.md");
    expect(glossary).toMatch(/^\*\*Print Template\*\*:\n\S/m);
    expect(glossary).toMatch(/^\*\*Print Chrome\*\*:\n\S/m);
  });
});
