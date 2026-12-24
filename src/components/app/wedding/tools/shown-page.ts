"use client";

/**
 * The page the shell shows as open: its lit row and its breadcrumb.
 *
 * It is the one in the address. Between Guests, Money and Seating the address
 * is written at once and the router follows a moment later, so the tools say
 * here where they are, and the shell is right in the same frame as they are.
 */

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

let ahead: string | null = null;
const listeners = new Set<() => void>();

/** Null once the router has caught up. */
export function showPage(pathname: string | null) {
  if (ahead === pathname) return;
  ahead = pathname;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** `usePathname()`, and a moment ahead of it inside the wedding tools. */
export function useShownPathname(): string {
  const pathname = usePathname() ?? "";
  const shown = useSyncExternalStore(subscribe, () => ahead, () => null);
  useEffect(() => { if (shown === pathname) showPage(null); }, [shown, pathname]);
  return shown ?? pathname;
}
