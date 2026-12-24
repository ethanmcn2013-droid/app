/* ===== what is kept in this browser =====
   The tools ask for `localStorage` under names of their own. In the app two weddings, and two people at one computer, may not see each other's. */

/** Kept here under `prefix`. own(key): which of the tools' names that is, or null when it isn't one of these. */
export const keptUnder = (prefix, real = window.localStorage) => ({ getItem: (k) => real.getItem(prefix + k), setItem: (k, v) => real.setItem(prefix + k, v), removeItem: (k) => real.removeItem(prefix + k), own: (k) => (k?.startsWith(prefix) ? k.slice(prefix.length) : null) });
/** Kept until the page is closed, and nowhere else. */
export const inMemory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), own: () => null }; };
