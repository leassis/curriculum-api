import { describe, expect, it } from "vitest";
import { pageCount, pageNote } from "../../../src/admin/print/page-count";

describe("page count", () => {
  it("counts pages from content and page height", () => {
    expect(pageCount(100, 250)).toBe(1);
    expect(pageCount(250, 250)).toBe(1);
    expect(pageCount(251, 250)).toBe(2);
    expect(pageCount(500, 250)).toBe(2);
    expect(pageCount(1001, 250)).toBe(5);
  });

  it("counts one page for no content or no page height", () => {
    expect(pageCount(0, 250)).toBe(1);
    expect(pageCount(-5, 250)).toBe(1);
    expect(pageCount(300, 0)).toBe(1);
    expect(pageCount(Number.NaN, 250)).toBe(1);
  });

  it("notes the page count within the target", () => {
    expect(pageNote(1, 2)).toEqual({ text: "Prints on 1 page", warn: false });
    expect(pageNote(2, 2)).toEqual({ text: "Prints on 2 pages", warn: false });
  });

  it("warns above the target", () => {
    expect(pageNote(3, 2)).toEqual({ text: "Prints on 3 pages — the target is 2", warn: true });
  });

  it("never warns without a target", () => {
    expect(pageNote(1, null)).toEqual({ text: "Prints on 1 page", warn: false });
    expect(pageNote(7, null)).toEqual({ text: "Prints on 7 pages", warn: false });
  });
});
