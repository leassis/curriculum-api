import { describe, expect, it } from "vitest";
import { CARLITO_FONTS } from "../../../src/print/fonts.generated.js";

describe("print fonts", () => {
  it("vendors Carlito latin and latin-ext at 400 and 700, normal and italic", () => {
    const keys = CARLITO_FONTS.map((f) => `${f.subset}/${f.weight}/${f.style}`).sort();
    const expected = ["latin", "latin-ext"].flatMap((subset) =>
      [400, 700].flatMap((weight) =>
        ["normal", "italic"].map((style) => `${subset}/${weight}/${style}`),
      ),
    );
    expect(keys).toEqual(expected.sort());
    for (const font of CARLITO_FONTS) {
      // woff2 magic number "wOF2" in base64
      expect(font.base64.startsWith("d09GMg")).toBe(true);
    }
  });
});
