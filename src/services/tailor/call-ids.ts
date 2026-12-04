import { describeItem } from "./assessment.js";

/** An item that can be named: its title and organisation, as the evidence list labels it. */
export type NamedItem = { title: string; organisation: string };

export const UNKNOWN_ITEM = "a library item";

const CALL_ID = /\[?\b[cC](\d+)\b\]?/g;

/**
 * Replaces the per-call ids of the annotated Career Body (`c3`, `[c3]`, `C3`, `c3's`) in free text
 * with the item's "Title at Organisation" label, so the Owner never reads an internal id. One
 * pass over whole tokens: `c1` never matches inside `c10`. An id `byCall` does not know becomes
 * "a library item".
 */
export function nameCallIds(text: string, byCall: Map<string, NamedItem>): string {
  return text.replace(CALL_ID, (_match, digits: string) => {
    const found = byCall.get(`c${digits}`);
    return found ? describeItem(found) : UNKNOWN_ITEM;
  });
}
