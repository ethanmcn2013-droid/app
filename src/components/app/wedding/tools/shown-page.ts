"use client";

/**
 * What the shell shows of the wedding tools: which page is open (its lit row
 * and its breadcrumb), which keys lead to the three, and whether they need the
 * room of an open sidebar.
 *
 * The page is the one in the address. Between Guests, Money and Seating the
 * address is written at once and the router follows a moment later, so the
 * tools say here where they are, and the shell is right in the same frame.
 */

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { readThemeChoice, subscribeThemeChoice } from "@/lib/theme-mode";
import { opensSettings, toolIn } from "./tools-address";
import { showsTools } from "./which";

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

/** The page that is drawn. Null until the first one is. */
let standing: string | null = null;
export const standingPage = () => standing;

/** The page the shell shows. */
export const shownPage = () => ahead.get() ?? standing;

/** `usePathname()`, and a moment ahead of it inside the wedding tools. */
export function useShownPathname(): string {
  const pathname = usePathname() ?? "";
  useLayoutEffect(() => { standing = pathname; }, [pathname]);
  const shown = useSyncExternalStore(ahead.subscribe, ahead.get, () => null);
  useEffect(() => { if (shown === pathname) showPage(null); }, [shown, pathname]);
  return shown ?? pathname;
}

const pressed = shared<string | null>(null);
let tired: number | undefined;
/** Somebody has pressed what leads to this page, and it isn't here yet. Null: it isn't going to be. */
export function lightPage(path: string | null) {
  window.clearTimeout(tired);
  // Only a net: a page that comes, or doesn't, always says so.
  if (path !== null) tired = window.setTimeout(() => pressed.set(null), 60_000);
  pressed.set(path);
}
/** The way to this page is over. When it hasn't come by now it won't. */
export function wayOver(path: string) {
  window.setTimeout(() => { if (pressed.get() === path) lightPage(null); });
}

/** The page whose row is the lit one: the one that was pressed, and else the one that is shown. */
export function useLitPathname(shown: string): string {
  const to = useSyncExternalStore(pressed.subscribe, pressed.get, () => null);
  useEffect(() => {
    if (pressed.get() === null) return;
    // Into the tools the address can be written in the same breath (tools-host.tsx), so another page only counts when that is over.
    if (pressed.get() === shown) { lightPage(null); return; }
    const other = window.setTimeout(() => lightPage(null));
    return () => window.clearTimeout(other);
  }, [shown]);
  useEffect(() => {
    const back = () => lightPage(null);
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  return to ?? shown;
}

function subscribeLook(changed: () => void) {
  window.addEventListener("resize", changed);
  const theme = subscribeThemeChoice(changed);
  return () => { window.removeEventListener("resize", changed); theme(); };
}

/** Whether the tools have a look for this window and this theme (which.ts). Null until the browser has said. */
export function useToolsFit(): boolean | null {
  return useSyncExternalStore(subscribeLook, () => showsTools({ width: window.innerWidth, theme: readThemeChoice() }), () => null);
}

const up = shared(false);
/** Told by what holds them (tools-host.tsx). */
export const tellToolsUp = up.set;
export const toolsUp = up.get;
export const useToolsUp = () => useSyncExternalStore(up.subscribe, up.get, () => false);

/** The tools are in the page, or on their way. Settings lies over them, with an address of its own. */
export function useToolsHere(): boolean {
  const pathname = usePathname() ?? "", fits = useToolsFit();
  const there = useToolsUp();
  return there || fits !== false && toolIn({ pathname }) !== null;
}

/** Has the router take the page in the address, and goes on then. Null while no tools are up. */
type Settle = (go: () => void) => void;
const settle = shared<Settle | null>(null);
export const tellSettle = settle.set;

/**
 * `router.push`, for whoever can lead to Settings by code: a link to it is heard
 * by the tools themselves. Between two of the three the router isn't asked, so
 * it may still hold the one they came from. Settings lies over the page the
 * router holds and asks for that page again after a change, so the router takes
 * the right one first.
 */
export function openPage(router: Readonly<{ push: (href: string) => void }>, href: string) {
  const go = () => router.push(href), first = settle.get();
  if (first && opensSettings(new URL(href, window.location.href))) first(go);
  else go();
}

/** Where a press on the ground's menu button waits when it comes before the shell can hear it (tools-wait.tsx). Null once it can. */
export const GROUND_MENU = "__toolsMenu";

/**
 * On a phone the tools' ground has the button for the app's menu. The ground is
 * in the first answer of the server, and React doesn't take over what is only
 * waiting there. So the shell hears that button itself. It hears it on the way
 * down, because React stops a press on what it hasn't taken over at the
 * document.
 */
export function useGroundMenu(open: () => void) {
  useEffect(() => {
    const early = window as unknown as Record<typeof GROUND_MENU, 1 | null | undefined>;
    if (early[GROUND_MENU]) open();
    early[GROUND_MENU] = null;
    const press = (event: MouseEvent) => { if (event.target instanceof Element && event.target.closest("[data-tools-menu]")) open(); };
    window.addEventListener("click", press, true);
    return () => window.removeEventListener("click", press, true);
  }, [open]);
}

/**
 * Alt and 1, 2, 3 or 4 lead to Guests, Money, Seating and Run sheet while the tools are up.
 * "shown": somebody gets about with the keyboard, so the rows say so too.
 */
export type ToolKeys = "off" | "there" | "shown";
const keys = shared<ToolKeys>("off");
export const tellToolKeys = keys.set;

export function useToolKeys(): ToolKeys {
  return useSyncExternalStore(keys.subscribe, keys.get, () => "off" as const);
}
