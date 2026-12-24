/**
 * What the wedding tools keep in this browser: what can be undone, and what
 * the server hasn't got yet. Guests' names and allergies are in it, so all of
 * it goes when somebody signs out.
 */

import { keptUnder, type ToolsStore } from "@wedding-tools/host/store.mjs";

const BEGINS = "signal-wedding-tools:";
/** When somebody last signed out here. A tab opened before that keeps nothing more. */
const SIGNED_OUT = `${BEGINS}out`;

/** `keep`: another word for each wedding and each person. */
export function keptFor(keep: string): ToolsStore {
  const store = keptUnder(`${BEGINS}${keep}:`);
  const since = Date.now();
  const signedOut = () => Number(window.localStorage.getItem(SIGNED_OUT)) >= since;
  return { ...store, setItem: (key, value) => { if (!signedOut()) store.setItem(key, value); } };
}

/** How long somebody who logs out waits for what isn't saved yet. */
const WAITS = 4000;
let ask: ((within: number) => Promise<boolean>) | null = null;

/** The tools are open, or closed with something still on its way. What it gives back ends that. */
export function tellUnsaved(asked: (within: number) => Promise<boolean>): () => void {
  ask = asked;
  return () => { if (ask === asked) ask = null; };
}

/** Somebody wants to log out, so what isn't saved yet goes first. False when it can't. */
export async function savedKept(): Promise<boolean> {
  return ask ? ask(WAITS) : true;
}

/**
 * They are logging out: nothing stays, and no tab keeps anything more. What it
 * gives back is for when they couldn't be logged out after all.
 */
export function forgetKept(): () => void {
  try {
    for (const key of Object.keys(window.localStorage)) if (key.startsWith(BEGINS)) window.localStorage.removeItem(key);
    window.localStorage.setItem(SIGNED_OUT, String(Date.now()));
  } catch {
    // A browser that keeps nothing has nothing to forget.
  }
  return () => { try { window.localStorage.removeItem(SIGNED_OUT); } catch { /* As above. */ } };
}
