import type { JSX } from "hono/jsx/jsx-runtime";

type Node = string | JSX.Element;

const SAFE_URL = /^(?:https?:|mailto:)/i;
const ESCAPABLE = new Set(["\\", "*", "_", "`", "[", "]", "(", ")", "!"]);
const WORD = /[\p{L}\p{N}]/u;
/** Opener attempts allowed per text, so a string of unmatched markers cannot blow up. */
const ATTEMPTS = 2000;

interface State {
  s: string;
  attempts: number;
}

const isSpace = (ch: string | undefined): boolean => ch === undefined || /\s/.test(ch);
const isWord = (ch: string | undefined): boolean => ch !== undefined && WORD.test(ch);

/** The URL with control characters and whitespace removed, as a browser would read its scheme. */
function safeHref(raw: string): string | null {
  const href = [...raw.trim()]
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code > 0x20 && (code < 0x7f || code > 0x9f);
    })
    .join("");
  return SAFE_URL.test(href) ? href : null;
}

/** Index of the `]` that closes the `[` at `open`, skipping escapes and code spans. */
function closingBracket(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\\") i++;
    else if (ch === "`") {
      const end = s.indexOf("`", i + 1);
      if (end > 0) i = end;
    } else if (ch === "[") depth++;
    else if (ch === "]" && --depth === 0) return i;
  }
  return -1;
}

/** Index of the `)` that closes the `(` at `open`, allowing balanced parentheses. */
function closingParen(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    const ch = s[i];
    if (ch === "(") depth++;
    else if (ch === ")" && --depth === 0) return i;
    else if (ch === undefined || /\s/.test(ch)) return -1;
  }
  return -1;
}

interface Parsed {
  nodes: Node[];
  pos: number;
  closed: boolean;
}

/** A closer is a run of the delimiter after non-space text; `_` also needs a non-word char after. */
function canClose(s: string, pos: number, closer: string): boolean {
  if (!s.startsWith(closer, pos) || isSpace(s[pos - 1])) return false;
  return closer[0] !== "_" || !isWord(s[pos + closer.length]);
}

/** An opener is a delimiter run before non-space text; `_` also needs a non-word char before. */
function canOpen(s: string, pos: number, width: number): boolean {
  if (isSpace(s[pos + width])) return false;
  return s[pos] !== "_" || !isWord(s[pos - 1]);
}

function parse(state: State, start: number, closer: string | null, inLink: boolean): Parsed {
  const { s } = state;
  const nodes: Node[] = [];
  let buf = "";
  const flush = () => {
    if (buf) nodes.push(buf);
    buf = "";
  };
  let i = start;
  while (i < s.length) {
    const ch = s[i] as string;
    if (closer !== null && i > start && canClose(s, i, closer)) {
      flush();
      return { nodes, pos: i + closer.length, closed: true };
    }
    if (ch === "\\" && ESCAPABLE.has(s[i + 1] ?? "")) {
      buf += s[i + 1];
      i += 2;
    } else if (ch === "`") {
      const end = s.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        nodes.push(<code>{s.slice(i + 1, end)}</code>);
        i = end + 1;
      } else {
        buf += ch;
        i++;
      }
    } else if (ch === "!" && s[i + 1] === "[") {
      buf += "![";
      i += 2;
    } else if (ch === "[" && !inLink) {
      const link = parseLink(state, i);
      if (link) {
        flush();
        nodes.push(...link.nodes);
        i = link.end;
      } else {
        buf += ch;
        i++;
      }
    } else if (ch === "*" || ch === "_") {
      let run = 1;
      while (s[i + run] === ch) run++;
      const attempt = tryEmphasis(state, i, ch, run, inLink);
      if (attempt) {
        flush();
        nodes.push(attempt.node);
        i = attempt.end;
      } else {
        buf += ch.repeat(run);
        i += run;
      }
    } else {
      buf += ch;
      i++;
    }
  }
  flush();
  return { nodes, pos: i, closed: false };
}

function tryEmphasis(
  state: State,
  pos: number,
  ch: string,
  run: number,
  inLink: boolean,
): { node: JSX.Element; end: number } | null {
  const widths = run >= 2 ? [2, 1] : [1];
  for (const width of widths) {
    if (!canOpen(state.s, pos, width) || state.attempts-- <= 0) continue;
    const closer = ch.repeat(width);
    const inner = parse(state, pos + width, closer, inLink);
    if (!inner.closed) continue;
    const node = width === 2 ? <strong>{inner.nodes}</strong> : <em>{inner.nodes}</em>;
    return { node, end: inner.pos };
  }
  return null;
}

function parseLink(state: State, pos: number): { nodes: Node[]; end: number } | null {
  const { s } = state;
  const close = closingBracket(s, pos);
  if (close < 0 || s[close + 1] !== "(") return null;
  const urlEnd = closingParen(s, close + 1);
  if (urlEnd < 0) return null;
  const label = parse({ s: s.slice(pos + 1, close), attempts: state.attempts }, 0, null, true);
  const href = safeHref(s.slice(close + 2, urlEnd));
  const nodes =
    href === null
      ? label.nodes
      : [
          <a href={href} rel="noopener noreferrer">
            {label.nodes}
          </a>,
        ];
  return { nodes, end: urlEnd + 1 };
}

/**
 * Renders inline markdown as elements: `**strong**`, `*em*`, `` `code` `` and `[label](url)`.
 * Strong and em nest, `\` escapes a marker, unmatched markers stay literal and every
 * other character, HTML included, is escaped text. Only http, https and mailto links render.
 */
export const Inline = ({ text }: { text: string }) => (
  <>{parse({ s: text, attempts: ATTEMPTS }, 0, null, false).nodes}</>
);
