"use client";

/**
 * The open wedding, for every link a component writes.
 *
 * A link names the wedding the page has proved, by its current name. Until the
 * page has said, it names the one in the address, which the next page checks
 * for itself. On a page the reader can't open there is none, and links go to
 * the bare address: the last wedding they chose.
 */

import { useCallback, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useActiveProject } from "@/components/app/active-project-provider";
import { splitWeddingPath, weddingSegment, weddingUrl } from "@/lib/projects/wedding-address";

/* Outside React because the shell sits above the page that says so, and has to
   hear it with the Active Project provider on or off. */
let refusedSegment: string | null = null;
const listeners = new Set<() => void>();

function setRefused(segment: string | null) {
  if (refusedSegment === segment) return;
  refusedSegment = segment;
  for (const listener of listeners) listener();
}

/** The page for this wedding is the neutral refusal. Returns the undo, for when it goes. */
export function refuseWedding(segment: string): () => void {
  setRefused(segment);
  return () => {
    if (refusedSegment === segment) setRefused(null);
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The first part of the address for the open wedding, or null when there is none. */
export function useOpenWedding(): string | null {
  const chrome = useActiveProject()?.chrome;
  const inAddress = splitWeddingPath(usePathname() ?? "").wedding;
  const refused = useSyncExternalStore(subscribe, () => refusedSegment, () => null);
  if (chrome?.kind === "verified") return weddingSegment(chrome.project);
  return inAddress !== refused ? inAddress : null;
}

/** `const to = useWeddingUrl()`, then `to("/tasks")`: that page, on the open wedding. */
export function useWeddingUrl(): (page?: string) => string {
  const wedding = useOpenWedding();
  return useCallback((page?: string) => weddingUrl(wedding, page), [wedding]);
}
