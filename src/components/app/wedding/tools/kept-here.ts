/**
 * What the wedding tools keep in this browser: what can be undone, and what
 * the server hasn't got yet. Guests' names and allergies are in it, so all of
 * it goes when somebody signs out.
 */

import { keptUnder, type ToolsStore } from "@wedding-tools/host/store.mjs";

const BEGINS = "signal-wedding-tools:";
let signedOut = false;

/** `keep`: another word for each wedding and each person. */
export function keptFor(keep: string): ToolsStore {
  const store = keptUnder(`${BEGINS}${keep}:`);
  return { ...store, setItem: (key, value) => { if (!signedOut) store.setItem(key, value); } };
}

/** They are signing out: nothing stays, and nothing more is kept while the page goes. */
export function forgetKept(): void {
  signedOut = true;
  try {
    for (const key of Object.keys(window.localStorage)) if (key.startsWith(BEGINS)) window.localStorage.removeItem(key);
  } catch {
    // A browser that keeps nothing has nothing to forget.
  }
}
