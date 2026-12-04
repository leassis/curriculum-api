import { describe, expect, it } from "vitest";
import { nameCallIds, UNKNOWN_ITEM } from "../../../../src/services/tailor/call-ids";

const byCall = new Map([
  ["c1", { title: "Alpha", organisation: "One" }],
  ["c3", { title: "Gamma", organisation: "" }],
  ["c10", { title: "Omega", organisation: "Ten" }],
  ["c2", { title: "Beta", organisation: "Two" }],
]);

describe("nameCallIds", () => {
  it("maps c1 and c10 each to its own item", () => {
    expect(nameCallIds("c1 and c10", byCall)).toBe("Alpha at One and Omega at Ten");
    expect(nameCallIds("c10, c1", byCall)).toBe("Omega at Ten, Alpha at One");
  });

  it("handles brackets and upper case", () => {
    expect(nameCallIds("see [c3] and C3", byCall)).toBe("see Gamma and Gamma");
  });

  it("keeps the possessive", () => {
    expect(nameCallIds("c2's work", byCall)).toBe("Beta at Two's work");
  });

  it("names an unknown id a library item", () => {
    expect(nameCallIds("c99 shows it", byCall)).toBe(`${UNKNOWN_ITEM} shows it`);
  });

  it("leaves text without ids and words that only contain one", () => {
    for (const plain of ["No ids here", "c1ty abc1 c1x ac10 x-c", "C# and C++"]) {
      const out = nameCallIds(plain, byCall);
      expect(out).toBe(plain);
    }
  });
});
