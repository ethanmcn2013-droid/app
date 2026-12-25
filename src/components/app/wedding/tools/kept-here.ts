/**
 * What the wedding tools keep in this browser: what can be undone, what the
 * server hasn't got yet, and the photo for their save the date. Guests' names
 * and allergies are in it, so it goes when somebody signs out, whichever way
 * they do it, and when somebody else comes in after them.
 *
 * Only what the server hasn't got yet stays, for the one it belongs to: it is
 * the only copy. Nobody else is ever shown it, and nobody else sends it.
 */

import { keptUnder, type ToolsStore } from "@wedding-tools/host/store.mjs";
import { hasUnsent, sendKept } from "@/lib/wedding/tools/send-kept";

const BEGINS = "signal-wedding-tools:";
/** When somebody last signed out here. A tab opened before that keeps nothing more. */
const SIGNED_OUT = `${BEGINS}out`;
/** Who is in now: the mark their names begin with (`kept-mark.ts`). */
const WHO = `${BEGINS}who`;
/** Which weddings were deleted here, by their id and by what they were kept under, and when. A tab that still has one open keeps nothing more of it. */
const GONE = `${BEGINS}gone`;
const A_DAY = 86_400_000;

const now = (): string | null => { try { return window.localStorage.getItem(WHO); } catch { return null; } };
/** What a wedding is kept under: everything before its last word. The app's own three words above have none. */
const placeOf = (key: string): string | null => (key.startsWith(BEGINS) && key.indexOf(":", BEGINS.length) > 0 ? key.slice(0, key.indexOf(":", BEGINS.length) + 1) : null);
/** Takes away what `which` picks out of everything kept here. */
function clear(which: (key: string) => boolean): void {
  try {
    const store = window.localStorage;
    for (const key of Object.keys(store)) if (placeOf(key) && which(key)) store.removeItem(key);
  } catch {
    // A browser that keeps nothing has nothing to take away.
  }
}

/**
 * Their photo for the save the date is too large for the store above, so it has
 * one of its own, a line for each wedding and person under the same names
 * (`wedding-tools/seating/savedate.js`). It never leaves this computer, and it
 * goes whenever the rest goes.
 */
const PHOTOS = "signal-wedding-photos";
function clearPhotos(which: (keep: string) => boolean): void {
  if (typeof indexedDB === "undefined") return;
  try {
    const asked = indexedDB.open(PHOTOS, 1);
    asked.onupgradeneeded = () => { asked.result.createObjectStore("photos"); };
    asked.onsuccess = () => {
      const db = asked.result, all = db.transaction("photos", "readwrite"), photos = all.objectStore("photos"), keys = photos.getAllKeys();
      keys.onsuccess = () => { for (const key of keys.result) if (which(String(key))) photos.delete(key); };
      all.oncomplete = all.onabort = () => db.close();
    };
  } catch {
    // As above.
  }
}

const gone = (): Record<string, number> => { try { return (JSON.parse(window.localStorage.getItem(GONE) ?? "{}") ?? {}) as Record<string, number>; } catch { return {}; } };
const setGone = (to: Record<string, number>) => { try { if (Object.keys(to).length) window.localStorage.setItem(GONE, JSON.stringify(to)); else window.localStorage.removeItem(GONE); } catch { /* Nothing is kept here at all. */ } };
/** The copy of a wedding says which one it is (`wedding-tools/core/net.js`). */
const isOf = (text: string | null, project: string): boolean => Boolean(text?.includes(`"project":${JSON.stringify(project)}`));

/** A wedding was deleted, so its guests go from this browser too. The tools may still be open on it, here or in another tab. */
export function forgetWedding(project: string): void {
  let places: string[] = [];
  try {
    const store = window.localStorage;
    places = Object.keys(store).filter((key) => placeOf(key) && isOf(store.getItem(key), project)).map((key) => placeOf(key)!);
  } catch {
    // As above.
  }
  setGone({ ...gone(), ...Object.fromEntries([project, ...places].map((of) => [of, Date.now()])) });
  clear((key) => places.includes(placeOf(key)!));
  clearPhotos((keep) => places.includes(`${BEGINS}${keep}:`));
}
const theirs = (person: string) => (key: string): boolean => key.startsWith(`${BEGINS}${person}-`);
const unsent = (key: string): boolean => hasUnsent(window.localStorage, key);

/** Somebody opens the app: what others left here goes, unless it isn't saved yet. */
export function cameIn(person: string): void {
  try { window.localStorage.setItem(WHO, person); } catch { /* Nothing is kept here at all. */ }
  const old = Date.now() - A_DAY;
  if (Object.values(gone()).some((at) => at < old)) setGone(Object.fromEntries(Object.entries(gone()).filter(([, at]) => at >= old)));
  clear((key) => !theirs(person)(key) && !unsent(key));
  clearPhotos((keep) => !keep.startsWith(`${person}-`));
}

/** `keep`: another word for each wedding and each person. It begins with the person's mark. */
export function keptFor(keep: string): ToolsStore {
  const place = `${BEGINS}${keep}:`, store = keptUnder(place);
  try { window.localStorage.setItem(WHO, keep.split("-")[0]!); } catch { /* As above. */ }
  const since = Date.now();
  let over = false;
  const deleted = (text: string): boolean => {
    // Most of what they keep doesn't say which wedding it is about: how a paper lies, or a name that was typed and not added yet.
    if (over || !Object.entries(gone()).some(([of, at]) => at >= since && (of === place || isOf(text, of)))) return over;
    clear((key) => placeOf(key) === place);
    return (over = true);
  };
  const signedOut = () => Number(window.localStorage.getItem(SIGNED_OUT)) >= since;
  return { ...store, setItem: (key, value) => { if (!signedOut() && !deleted(value)) store.setItem(key, value); } };
}

/** How long somebody who logs out waits for what isn't saved yet. */
const WAITS = 4000;
type Ask = (within: number) => Promise<boolean>;
let ask: Ask | null = null;
const asking = new Set<{ asked: Ask; go: (saved: boolean) => void }>();

/** The tools are open, or closed with something still on its way. What it gives back ends that. */
export function tellUnsaved(asked: Ask): () => void {
  ask = asked;
  return () => {
    if (ask === asked) ask = null;
    for (const one of asking) if (one.asked === asked) one.go(true);
  };
}

/**
 * What the tools say. Whoever presses Log out can go on to another page before
 * they do, and closing them stops their clocks: then what this browser has kept
 * says the rest, and this page has the last word.
 */
const answerOf = (asked: Ask): Promise<boolean> => new Promise((done) => {
  const one = { asked, go: (saved: boolean): void => { clearTimeout(late); asking.delete(one); done(saved); } };
  const late = setTimeout(one.go, WAITS + 500, false);
  asking.add(one);
  asked(WAITS).then(one.go, () => one.go(false));
});

/**
 * Somebody wants to log out, so what isn't saved yet goes first. False when it
 * can't. On a page without the tools, or for a wedding that isn't the one that
 * is open, it goes out of what this browser has kept.
 */
export async function savedKept(): Promise<boolean> {
  const open = ask ? await answerOf(ask) : true, person = now();
  return (person ? await sendKept(`${BEGINS}${person}-`, WAITS) : true) && open;
}

/** Nobody keeps anything more in a tab that is still open. */
const out = () => { try { window.localStorage.setItem(SIGNED_OUT, String(Date.now())); } catch { /* As above. */ } };

/**
 * They are logging out: nothing of theirs stays, and no tab keeps anything
 * more. What somebody else hasn't saved yet does stay. What it gives back is
 * for when they couldn't be logged out after all.
 */
export function forgetKept(): () => void {
  const person = now();
  clear((key) => (person !== null && theirs(person)(key)) || !unsent(key));
  clearPhotos(() => true);
  setGone({});
  out();
  return () => { try { window.localStorage.removeItem(SIGNED_OUT); } catch { /* As above. */ } };
}

let listens = false;
/**
 * Clerk's own button signed somebody out, and nobody asked them. So what isn't
 * saved yet stays for when they come back, and the rest goes. The page may draw
 * itself anew before Clerk says so, so this listens for as long as it is there.
 */
export function goesWithClerk(clerk: { user?: unknown; addListener: (heard: (to: { user?: unknown }) => void) => unknown }): void {
  if (listens) return;
  listens = true;
  let was = Boolean(clerk.user);
  clerk.addListener(({ user }) => {
    if (user) was = true;
    else if (user === null && was) { was = false; clear((key) => !unsent(key)); clearPhotos(() => true); out(); }
  });
}
