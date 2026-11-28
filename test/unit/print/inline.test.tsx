import { describe, expect, it } from "vitest";
import { Inline } from "../../../src/print/inline";

const render = (text: string): string => String(<Inline text={text} />);

describe("Inline", () => {
  it("renders strong from double stars and double underscores", () => {
    expect(render("a **b** and __c__")).toBe("a <strong>b</strong> and <strong>c</strong>");
  });

  it("renders em from single stars and single underscores", () => {
    expect(render("a *b* and _c_")).toBe("a <em>b</em> and <em>c</em>");
  });

  it("renders code without parsing markdown inside", () => {
    expect(render("run `npm **x** [a](https://b.c)` now")).toBe(
      "run <code>npm **x** [a](https://b.c)</code> now",
    );
  });

  it("renders a safe link with noopener noreferrer", () => {
    expect(render("see [the site](https://example.com) now")).toBe(
      'see <a href="https://example.com" rel="noopener noreferrer">the site</a> now',
    );
    expect(render("[mail](mailto:ada@example.com)")).toBe(
      '<a href="mailto:ada@example.com" rel="noopener noreferrer">mail</a>',
    );
  });

  it("drops links with an unsafe scheme", () => {
    for (const url of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,x", "/rel"]) {
      const out = render(`[label](${url}) tail`);
      expect(out).toBe("label tail");
      expect(out).not.toContain("<a");
    }
  });

  it("nests strong and em inside each other and inside links", () => {
    expect(render("**a *b***")).toBe("<strong>a <em>b</em></strong>");
    expect(render("*a **b***")).toBe("<em>a <strong>b</strong></em>");
    expect(render("[**a *b***](https://example.com)")).toBe(
      '<a href="https://example.com" rel="noopener noreferrer"><strong>a <em>b</em></strong></a>',
    );
  });

  it("renders escaped markers literally", () => {
    expect(render("\\*x\\*")).toBe("*x*");
    expect(render("\\**x**")).toBe("*<em>x</em>*");
  });

  it("keeps unmatched markers as text", () => {
    expect(render("a ** b")).toBe("a ** b");
    expect(render("**open")).toBe("**open");
    expect(render("a `open")).toBe("a `open");
    expect(render("[label](https://example.com")).toBe("[label](https://example.com");
  });

  it("escapes html", () => {
    expect(render("<script>alert(1)</script> & <b>x</b>")).toBe(
      "&lt;script&gt;alert(1)&lt;/script&gt; &amp; &lt;b&gt;x&lt;/b&gt;",
    );
    expect(render('**<img src="x" onerror="y">**')).toBe(
      "<strong>&lt;img src=&quot;x&quot; onerror=&quot;y&quot;&gt;</strong>",
    );
  });

  it("leaves autolinks, strikethrough and images as text", () => {
    expect(render("visit https://example.com today")).toBe("visit https://example.com today");
    expect(render("~~x~~")).toBe("~~x~~");
    const image = render("![alt](https://example.com/a.png)");
    expect(image).toBe("![alt](https://example.com/a.png)");
    expect(image).not.toMatch(/<img|<a/);
  });
});
