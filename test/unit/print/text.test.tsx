import { describe, expect, it } from "vitest";
import { Inline } from "../../../src/print/inline";
import { Text } from "../../../src/print/text";

const render = (text: string): string => String(<Text text={text} />);
const inline = (text: string): string => String(<Inline text={text} />);

describe("Text", () => {
  it("splits blank lines into paragraphs", () => {
    expect(render("a\n\nb")).toBe("<p>a</p><p>b</p>");
    expect(render("a\n  \n\nb")).toBe("<p>a</p><p>b</p>");
  });

  it("renders dash lines as one list", () => {
    expect(render("- one\n- two\n- three")).toBe("<ul><li>one</li><li>two</li><li>three</li></ul>");
    expect(render("intro\n\n- one\n- two")).toBe("<p>intro</p><ul><li>one</li><li>two</li></ul>");
    expect(render("- a\n- ")).toBe("<ul><li>a</li></ul>");
    expect(render("- ")).toBe("");
  });

  it("renders a single line break as br", () => {
    expect(render("a\nb")).toBe("<p>a<br/>b</p>");
  });

  it("renders inline markdown in paragraphs and list lines", () => {
    const line = "**bold** and [site](https://example.com) <b>";
    expect(render(line)).toBe(`<p>${inline(line)}</p>`);
    expect(render(`- ${line}`)).toBe(`<ul><li>${inline(line)}</li></ul>`);
    expect(render(line)).toContain("<strong>bold</strong>");
    expect(render(line)).toContain("&lt;b&gt;");
  });

  it("renders nothing for blank text", () => {
    expect(render("")).toBe("");
    expect(render("  \n \n\t")).toBe("");
  });
});
