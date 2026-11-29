import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { PRINT_JS } from "../../../src/admin/static/print-js.generated";

const mm = (v: number) => v * (96 / 25.4);
const sleep = () => new Promise((resolve) => setTimeout(resolve, 0));

interface Options {
  /** Declarations of the document's `@page` rule; `null` = no `@page` rule at all. */
  page?: Record<string, string> | null;
  /** Content height reported for the width the script lays the body out at. */
  height: (width: number) => number;
  target?: string;
  /** Fonts of the document; the script must load them before it measures. */
  fonts?: { load(): Promise<unknown> }[];
  /** Sheets placed before the document's own, e.g. a cross-origin sheet whose rules throw. */
  sheetsBefore?: object[];
}

/** Runs the script against a fake document; `height` answers `body.offsetHeight`. */
async function run({
  page = { size: "A4", margin: "18mm 20mm 20mm 20mm" },
  height,
  target,
  fonts,
  sheetsBefore = [],
}: Options) {
  const style: Record<string, string> = {
    width: "",
    maxWidth: "48rem",
    padding: "1rem",
    margin: "0 auto",
    display: "",
  };
  const measured: { width: string; padding: string; display: string; hiddenNote: boolean }[] = [];
  const classes = new Set<string>();
  const note = {
    hidden: true,
    textContent: "",
    dataset: target === undefined ? {} : { target },
    classList: { add: (c: string) => classes.add(c) },
    style: { display: "" },
  };
  const screenOnly = { style: { display: "" } };
  const body = {
    style,
    get offsetHeight() {
      measured.push({
        width: style.width ?? "",
        padding: style.padding ?? "",
        display: style.display ?? "",
        hiddenNote: screenOnly.style.display === "none",
      });
      return height(Number.parseFloat(style.width ?? "0"));
    },
  };
  const rule = (declarations: Record<string, string>) => ({
    type: 6,
    style: { getPropertyValue: (name: string) => declarations[name] ?? "" },
  });
  const sandbox = {
    window: { print() {} },
    document: {
      getElementById: (id: string) => (id === "page-note" ? note : null),
      querySelectorAll: () => [screenOnly],
      styleSheets: [...sheetsBefore, { cssRules: [{ type: 1 }, ...(page ? [rule(page)] : [])] }],
      body,
      ...(fonts ? { fonts: Object.assign([...fonts], { ready: Promise.resolve() }) } : {}),
    },
  };
  vm.runInNewContext(PRINT_JS, sandbox);
  await sleep();
  return { note, classes, body, measured, screenOnly };
}

describe("print script", () => {
  it("measures the page of the document it runs in", async () => {
    // A4 with 18/20/20/20 mm margins: printable 170mm wide, 259mm high.
    const printable = mm(297 - 18 - 20);
    const page = await run({ height: () => printable * 1.5 });
    expect(page.note.textContent).toBe("Prints on 2 pages");
    expect(page.note.hidden).toBe(false);
    expect(page.classes.has("banner")).toBe(false);
    expect(page.measured).toHaveLength(1);
    expect(Number.parseFloat(page.measured[0]?.width ?? "")).toBeCloseTo(mm(170), 3);
    expect(page.measured[0]?.padding).toBe("0");
    expect(page.measured[0]?.hiddenNote).toBe(true);
  });

  it("uses the Letter size of the page rule", async () => {
    // Letter: 11in high minus 38mm of margins.
    const printable = 11 * 96 - mm(38);
    const page = await run({
      page: { size: "Letter", margin: "18mm 20mm 20mm 20mm" },
      height: (width) => {
        expect(width).toBeCloseTo(8.5 * 96 - mm(40), 3);
        return printable * 1.01;
      },
    });
    expect(page.note.textContent).toBe("Prints on 2 pages");
  });

  it("notes one page for short content", async () => {
    const page = await run({ height: () => 100 });
    expect(page.note.textContent).toBe("Prints on 1 page");
  });

  it("warns above the page target and restores the screen layout", async () => {
    const page = await run({ height: () => mm(259) * 2.1, target: "2" });
    expect(page.note.textContent).toBe("Prints on 3 pages — the target is 2");
    expect(page.classes.has("banner")).toBe(true);
    expect(page.body.style).toMatchObject({
      width: "",
      maxWidth: "48rem",
      padding: "1rem",
      margin: "0 auto",
    });
    expect(page.screenOnly.style.display).toBe("");
  });

  it("never warns without a target", async () => {
    const page = await run({ height: () => mm(259) * 6 });
    expect(page.note.textContent).toBe("Prints on 6 pages");
    expect(page.classes.has("banner")).toBe(false);
  });

  it("keeps the note hidden when the page has no @page rule", async () => {
    const page = await run({ page: null, height: () => 100 });
    expect(page.note.hidden).toBe(true);
    expect(page.note.textContent).toBe("");
  });

  it("keeps the note hidden when measuring throws", async () => {
    const page = await run({
      height: () => {
        throw new Error("no layout");
      },
    });
    expect(page.note.hidden).toBe(true);
    expect(page.note.textContent).toBe("");
    expect(page.body.style.width).toBe("");
  });

  it("loads the document fonts before it measures", async () => {
    const order: string[] = [];
    const font = {
      load: async () => {
        await sleep();
        order.push("loaded");
      },
    };
    const page = await run({
      fonts: [font, font],
      height: () => {
        order.push("measured");
        return 100;
      },
    });
    expect(order).toEqual(["loaded", "loaded", "measured"]);
    expect(page.note.textContent).toBe("Prints on 1 page");
  });

  it("still measures when a font fails to load", async () => {
    const page = await run({
      fonts: [{ load: () => Promise.reject(new Error("blocked")) }],
      height: () => 100,
    });
    expect(page.note.textContent).toBe("Prints on 1 page");
  });

  it("reads the page rule of a later sheet when an earlier sheet cannot be read", async () => {
    const crossOrigin = {
      get cssRules(): never {
        throw new Error("SecurityError");
      },
    };
    const page = await run({ sheetsBefore: [crossOrigin], height: () => 100 });
    expect(page.note.textContent).toBe("Prints on 1 page");
    expect(page.note.hidden).toBe(false);
  });

  it("counts a landscape page with its own width and height", async () => {
    // A4 landscape, 18/20/20/20 mm margins: printable 257mm wide, 172mm high.
    const page = await run({
      page: { size: "A4 landscape", margin: "18mm 20mm 20mm 20mm" },
      height: (width) => {
        expect(width).toBeCloseTo(mm(257), 3);
        return mm(172) * 1.4;
      },
    });
    expect(page.note.textContent).toBe("Prints on 2 pages");
    const portrait = await run({ height: () => mm(172) * 1.4 });
    expect(portrait.note.textContent).toBe("Prints on 1 page");
  });

  it("keeps the last block's margin in the measured height and restores the display", async () => {
    const page = await run({ height: () => 100 });
    expect(page.measured[0]?.display).toBe("flow-root");
    expect(page.body.style.display).toBe("");
  });
});
