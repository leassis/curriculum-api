import { Inline } from "./inline.js";

/** A list line once trimmed: `- item`, or a bare `-` left by a trailing `- `. */
const LIST_LINE = /^-(?: |$)/;

/**
 * Renders multi-line text: blank lines split paragraphs, consecutive `- ` lines become a list,
 * a single line break inside a paragraph becomes `<br>`, and each line goes through `<Inline>`.
 */
export const Text = ({ text }: { text: string }) => {
  const blocks = text.split(/\r?\n[ \t]*(?:\r?\n[ \t]*)+/);
  return <>{blocks.flatMap((block) => renderBlock(block.split(/\r?\n/).map((l) => l.trim())))}</>;
};

function renderBlock(lines: string[]) {
  const out = [];
  for (let i = 0; i < lines.length; ) {
    const list = LIST_LINE.test(lines[i] as string);
    let end = i;
    while (end < lines.length && LIST_LINE.test(lines[end] as string) === list) end++;
    const run = lines.slice(i, end).filter(Boolean);
    i = end;
    if (run.length === 0) continue;
    if (list) {
      const entries = run.map((line) => line.slice(2).trim()).filter(Boolean);
      if (entries.length === 0) continue;
      out.push(
        <ul>
          {entries.map((entry) => (
            <li>
              <Inline text={entry} />
            </li>
          ))}
        </ul>,
      );
    } else {
      out.push(
        <p>
          {run.map((line, n) => (
            <>
              {n > 0 ? <br /> : null}
              <Inline text={line} />
            </>
          ))}
        </p>,
      );
    }
  }
  return out;
}
