"use client";

/**
 * Page-owned places in the shell's top bar. The top bar renders two empty
 * slots: "crumb", at the end of the breadcrumb, and "actions", where the
 * search field sits on other pages. A page fills them with `TopbarPortal`,
 * so its controls keep the page's own context (state, menus, handlers)
 * while they sit in the shell. An empty slot takes no room.
 */

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { PRODUCT_APP_PATHS } from "@/lib/product-urls";
import { splitWeddingPath } from "@/lib/projects/wedding-address";

export type TopbarSlotName = "crumb" | "actions";

export const TOPBAR_SLOT_ATTRIBUTE = "data-topbar-slot";

/** The Tasks floor: board, list and calendar. Its top bar carries the
 *  project's progress and actions in place of the search field. */
export function isTasksFloorPath(pathname: string): boolean {
  const { page } = splitWeddingPath(pathname);
  return page === PRODUCT_APP_PATHS.tasks || page.startsWith(`${PRODUCT_APP_PATHS.tasks}/`);
}

// The slots live in the persistent top bar, so they exist before any page
// mounts and never move; nothing to subscribe to.
const noSubscribe = () => () => {};

export function TopbarPortal({ slot, children }: { slot: TopbarSlotName; children: React.ReactNode }) {
  const node = useSyncExternalStore(
    noSubscribe,
    () => document.querySelector<HTMLElement>(`[${TOPBAR_SLOT_ATTRIBUTE}="${slot}"]`),
    () => null,
  );
  return node ? createPortal(children, node) : null;
}
