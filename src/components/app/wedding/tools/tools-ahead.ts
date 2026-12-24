/**
 * What the three tools need, fetched before anybody goes there.
 *
 * Whoever rests on another page of their wedding is likely to go to Guests or
 * Money next. So once that page is quiet the browser fetches what holds the
 * tools, these two and the letters, and only the wedding itself is left to ask
 * for. Seating is far the largest: it comes when the pointer is on its row.
 */

import { useEffect } from "react";
import { whenLettersAreIn } from "./letters";
import { TOOLS_ON } from "./which";

const PARTS: Readonly<Record<string, () => Promise<unknown>>> = {
  "wedding-guests": () => import("./guests-tool"),
  "wedding-money": () => import("./money-tool"),
  "wedding-seating": () => import("./seating-tool"),
};

/** Somebody saves on their connection, or it is a slow one. Not every browser says so. */
function sparing(): boolean {
  const line = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return Boolean(line?.saveData || (line?.effectiveType && line.effectiveType !== "4g"));
}

/** By the row that leads there. It is only ahead of time: whoever really goes there hears when it can't be fetched. */
export function fetchTool(row: string): Promise<unknown> {
  return TOOLS_ON && PARTS[row] && !sparing() ? PARTS[row]().catch(() => null) : Promise.resolve(null);
}

/** `likely`: a page of a wedding is open, and it isn't one of the three. */
export function useToolsAhead(likely: boolean) {
  useEffect(() => {
    if (!likely || !TOOLS_ON || sparing()) return;
    let left = false;
    const quiet = window.requestIdleCallback ? (then: () => void) => void window.requestIdleCallback(then) : (then: () => void) => void window.setTimeout(then, 200);
    // The page itself comes first, with everything it still asks for.
    const soon = window.setTimeout(() => quiet(async () => {
      for (const row of ["wedding-guests", "wedding-money"]) if (!left) await fetchTool(row);
      if (!left) whenLettersAreIn(() => {});
    }), 1200);
    return () => { left = true; window.clearTimeout(soon); };
  }, [likely]);
}
