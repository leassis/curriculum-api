/** N = max(1, ceil(H ÷ P)): H is the content height, P the printable page height, both in the same unit. */
export function pageCount(contentHeight: number, pageHeight: number): number {
  if (!(pageHeight > 0) || !(contentHeight > 0)) return 1;
  return Math.max(1, Math.ceil(contentHeight / pageHeight));
}

/** The note shown in the Print Chrome. It warns only when a target is set and the count is above it. */
export function pageNote(count: number, target: number | null): { text: string; warn: boolean } {
  const text = `Prints on ${count} ${count === 1 ? "page" : "pages"}`;
  if (target !== null && count > target)
    return { text: `${text} — the target is ${target}`, warn: true };
  return { text, warn: false };
}
