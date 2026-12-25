"use client";

/**
 * What the sidebar's Wedding hub lists, for the search to list as well.
 *
 * Which wedding the hub opens comes from a list only the sidebar reads, and
 * the search stands elsewhere in the shell. So the sidebar says it here, and
 * both lead to the same pages of the same wedding, open or folded.
 */

import { useMemo, useSyncExternalStore } from "react";
import { useWeddingUrl } from "@/components/app/use-wedding-url";
import { WEDDING_HUB_DESTINATION, WEDDING_HUB_ROWS, weddingHubRows, type ShellDestination } from "@/components/shell/shell-nav";
import { weddingKey, weddingUrl } from "@/lib/projects/wedding-address";

export type HubPage = ShellDestination & Readonly<{ promise: string; searchTerms: string; href: string }>;

/** `wedding` is the first part of the address of the one the hub opens, or null when there is none. */
export type Hub = Readonly<{ demo: boolean; wedding: string | null }>;

const SAID: Readonly<Record<string, Readonly<{ promise: string; searchTerms: string }>>> = {
  "wedding-guests": {
    promise: "Who is coming, and who still has to reply.",
    searchTerms: "wedding guest list rsvp replies reply link invitations invited families dietary allergies meals children",
  },
  "wedding-money": {
    promise: "What it costs, and what is due next.",
    searchTerms: "wedding budget costs prices payments deposits suppliers venue due",
  },
  "wedding-seating": {
    promise: "Who sits where, and the plan to print.",
    searchTerms: "wedding tables chairs seats seating plan room print sign table cards",
  },
  "wedding-run": {
    promise: "The day hour by hour, to hand to somebody.",
    searchTerms: "wedding day order timings schedule hours times running order maid of honour best man coordinator",
  },
  [WEDDING_HUB_DESTINATION.id]: {
    promise: "Guests, Money, Seating and Run sheet for a wedding.",
    searchTerms: "guest list rsvp replies invitations budget costs payments tables chairs seating plan day order timings",
  },
};

/** The hub's rows with where each leads. With no wedding it is the hub itself, by its own name. */
export function hubPages(hub: Hub, open: (page: string) => string): readonly HubPage[] {
  const rows = weddingHubRows({ demo: hub.demo, hasWedding: Boolean(hub.wedding) });
  return (rows === WEDDING_HUB_ROWS ? [WEDDING_HUB_DESTINATION] : rows).map((row) => ({
    ...row,
    ...SAID[row.id]!,
    href: hub.wedding ? weddingUrl(hub.wedding, row.page) : open(row.page),
  }));
}

let hub: Hub | null = null;
const listeners = new Set<() => void>();

/** The sidebar says it, and null while it is still reading the list. */
export function sayHub(next: Hub | null) {
  if (hub?.demo === next?.demo && hub?.wedding === next?.wedding) return;
  hub = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Whether the project at this address is a wedding. Null until the sidebar knows. */
export function useIsWedding(segment: string | null): boolean | null {
  const said = useSyncExternalStore(subscribe, () => hub, () => null);
  return said && (said.demo || (said.wedding !== null && weddingKey(said.wedding) === weddingKey(segment)));
}

/** The pages the Wedding hub leads to now; none until the sidebar knows. */
export function useHubPages(): readonly HubPage[] {
  const said = useSyncExternalStore(subscribe, () => hub, () => null);
  const to = useWeddingUrl();
  return useMemo(() => (said ? hubPages(said, to) : []), [said, to]);
}
