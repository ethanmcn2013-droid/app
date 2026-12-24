"use client";

/**
 * What the shell shows of the wedding tools: which page is open (its lit row
 * and its breadcrumb), and which keys lead to the three.
 *
 * The page is the one in the address. Between Guests, Money and Seating the
 * address is written at once and the router follows a moment later, so the
 * tools say here where they are, and the shell is right in the same frame.
 */

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

/** One value outside React, for the shell above the tools. */
function shared<T>(first: T) {
  let value = first;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next: T) => {
      if (value === next) return;
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

const ahead = shared<string | null>(null);
/** Null once the router has caught up. */
export const showPage = ahead.set;

/** `usePathname()`, and a moment ahead of it inside the wedding tools. */
export function useShownPathname(): string {
  const pathname = usePathname() ?? "";
  const shown = useSyncExternalStore(ahead.subscribe, ahead.get, () => null);
  useEffect(() => { if (shown === pathname) showPage(null); }, [shown, pathname]);
  return shown ?? pathname;
}

/**
 * Alt and 1, 2 or 3 lead to Guests, Money and Seating while the tools are up.
 * "shown": somebody gets about with the keyboard, so the rows say so too.
 */
export type ToolKeys = "off" | "there" | "shown";
const keys = shared<ToolKeys>("off");
export const tellToolKeys = keys.set;

export function useToolKeys(): ToolKeys {
  return useSyncExternalStore(keys.subscribe, keys.get, () => "off" as const);
}
