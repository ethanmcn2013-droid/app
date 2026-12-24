"use client";

/**
 * Guests, Money and Seating are one thing in the browser: one wedding, and
 * three tools of which one is up. This holds them, for the three pages that
 * share a layout, so going from one to another is a change in the page and no
 * trip to the server.
 *
 * The tools' own code is in wedding-tools/. It runs inside a shadow root in the
 * box below, with a window and a document of its own (host/open.mjs), so
 * nothing of theirs reaches the app and nothing of the app's reaches them. What
 * the shell and the tools have to tell each other goes through here: the
 * address, the sidebar's width and its lit row, the theme, a press on a link.
 *
 * Each page still asks for itself who may see it. The tools only open when one
 * of the three pages has said so (ToolsPage).
 */

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { byPath } from "@wedding-tools/host/address.mjs";
import { openTools, type ToolName, type Tools, type WeddingTool } from "@wedding-tools/host/open.mjs";
import { inMemory, keptUnder } from "@wedding-tools/host/store.mjs";
import { makeCore } from "@wedding-tools/made/core";
import { frameCss, makeWhole } from "@wedding-tools/made/frame";
import "@wedding-tools/made/document.css";
import { useToast } from "@/components/primitives/toast";
import { useShell } from "@/components/shell/app-shell";
import type { ToolsDoor } from "@/lib/wedding/tools/door";
import { readThemeChoice, subscribeThemeChoice } from "@/lib/theme-mode";
import { showPage } from "./shown-page";
import { glideLight } from "./sidebar-light";
import { addressOf, LABELS, sameWedding, thingIn, toolIn, wordIn } from "./tools-address";
import { ToolsBroken } from "./tools-broken";
import { HIDE_WRONG_GUESS, OLD_SCREENS_COOKIE, showsTools } from "./which";
import styles from "./tools.module.css";

/** Each is a chunk of its own. The one in the address comes with its page, the others when the page is quiet. */
const TOOLS: Readonly<Record<ToolName, () => Promise<{ tool: WeddingTool }>>> = {
  guests: () => import("@wedding-tools/made/guests"),
  money: () => import("@wedding-tools/made/money"),
  seating: () => import("@wedding-tools/made/seating"),
};

/** What a page of the three gives. */
export type OpenedTools = Readonly<{
  /** Whose wedding this is, for what is kept in this browser. Null in the demo, where nothing is. */
  keep: string | null;
  /** The way to the server. Null in the demo. */
  door: ToolsDoor | null;
}>;
type Page = OpenedTools & Readonly<{ tool: WeddingTool }>;

/** The demo's wedding is as they left it until the page is closed. */
const sample = inMemory();

/** A tool that couldn't be fetched, as from a device that has gone offline. */
class Absent extends Error {
  constructor(readonly tool: ToolName, cause: unknown) {
    super(`${tool} couldn't be fetched`, { cause });
  }
}

const DRAWER_BELOW = 900;
const sidebarWidth = (collapsed: boolean) => (window.innerWidth < DRAWER_BELOW ? 0 : collapsed ? 60 : 248);
function subscribeLook(changed: () => void) {
  window.addEventListener("resize", changed);
  const theme = subscribeThemeChoice(changed);
  return () => { window.removeEventListener("resize", changed); theme(); };
}

type Host = Readonly<{ give: (page: Page) => () => void; /** Null until the browser has said. */ fits: boolean | null }>;
const HostContext = createContext<Host | null>(null);

export function ToolsHost({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const running = useRef<Tools | null>(null);
  const { collapsed } = useShell();
  const { toast } = useToast();
  const [page, setPage] = useState<Page | null>(null);
  const [broken, setBroken] = useState(false);
  const fits = useSyncExternalStore(subscribeLook, () => showsTools({ width: window.innerWidth, side: sidebarWidth(collapsed), theme: readThemeChoice() }), () => null);

  // The page that goes and the one that comes meet in one commit, so between
  // two of the three there is always one.
  const give = useCallback((next: Page) => {
    setPage(next);
    return () => setPage((now) => (now === next ? null : now));
  }, []);
  const host = useMemo<Host>(() => ({ give, fits }), [give, fits]);

  const side = useRef(248);
  const folded = useRef(collapsed);
  useLayoutEffect(() => { folded.current = collapsed; side.current = sidebarWidth(collapsed); running.current?.sidebar(); }, [collapsed]);

  const up = Boolean(page) && fits === true && !broken;
  const opened = useRef(page);
  useLayoutEffect(() => { opened.current = page; }, [page]);
  const keep = page?.keep ?? null;

  useLayoutEffect(() => {
    const place = box.current, first = opened.current;
    if (!up || !place || !first) return;
    let at = window.location.pathname, width = window.innerWidth;
    const failed = (error: unknown) => {
      if (!(error instanceof Absent)) { console.error("wedding tools:", error); setBroken(true); return; }
      // A new version of the app no longer has the old one's files: the page
      // itself still opens. Without a connection it wouldn't, so they stay.
      if (navigator.onLine) window.location.assign(addressOf(error.tool === "seating" ? "seat" : error.tool));
      else toast(`${LABELS[error.tool]} didn’t open`, { body: "You’re offline. Try again when you’re back.", tone: "warn", key: "wedding-tools" });
    };
    side.current = sidebarWidth(folded.current);
    let tools: Tools;
    try {
      tools = openTools({
        host: place,
        made: { makeWhole, makeCore, frameCss },
        parts: [first.tool],
        fetch: (name) => TOOLS[name]().then((made) => made.tool, (cause) => { throw new Absent(name, cause); }),
        address: byPath({ read: () => wordIn(window.location), url: addressOf, titled: (title) => { document.title = `${title} · Signal Studio`; } }),
        store: first.keep === null ? sample : keptUnder(first.keep),
        door: first.door,
        side: () => side.current,
        theme: readThemeChoice(),
        // Before the browser draws: the shell is right in the same frame.
        changed: () => {
          const now = window.location.pathname;
          if (now === at) return;
          showPage(now);
          glideLight(at, now, styles.light!);
          at = now;
        },
        failed,
      });
    } catch (error) {
      failed(error);
      return;
    }
    running.current = tools;
    const thing = thingIn(window.location);
    if (thing) tools.show(thing);

    // The box also changes when the window doesn't: the sidebar folds. The
    // window says so itself.
    const room = new ResizeObserver(() => { if (width === window.innerWidth) tools.tell("resize"); width = window.innerWidth; side.current = sidebarWidth(folded.current); tools.sidebar(); });
    room.observe(place);
    const theme = subscribeThemeChoice(() => tools.look(readThemeChoice()));

    // A link to one of the three, anywhere in the app's own page.
    const press = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link?.href || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const to = new URL(link.href), name = to.origin === window.location.origin ? toolIn(to) : null;
      if (!name || !sameWedding(to, window.location)) return;
      event.preventDefault(); // next/link leaves it alone then
      const keyboard = event.detail === 0;
      if (!keyboard) tools.focus();
      const wanted = thingIn(to);
      if (wanted) tools.show(wanted);
      else if (name !== tools.up) tools.open(LABELS[name]);
      else if (keyboard) tools.enter();
    };
    document.addEventListener("click", press, true);
    return () => {
      document.removeEventListener("click", press, true);
      theme();
      room.disconnect();
      running.current = null;
      tools.shut();
      showPage(null);
    };
  }, [up, keep, toast]);

  // The app has gone from one to another by itself, as its search does.
  const pathname = usePathname(), query = useSearchParams();
  useEffect(() => { running.current?.moved(); }, [pathname, query]);

  return (
    <HostContext.Provider value={host}>
      {children}
      <div ref={box} className={styles.box} data-wedding-tools="" hidden={!up} />
      {broken ? <ToolsBroken /> : null}
    </HostContext.Provider>
  );
}

/**
 * One of the three pages. Its children are the screen it had before, for a
 * window or a theme the tools have no look for yet. The server guesses whether
 * they are needed (which.ts), and is asked again when it was wrong.
 */
export function ToolsPage({ tool, keep, door, children }: OpenedTools & { tool: WeddingTool; children?: ReactNode }) {
  const { give, fits } = useContext(HostContext)!;
  const router = useRouter();
  useLayoutEffect(() => give({ tool, keep, door }), [give, tool, keep, door]);
  const absent = fits === false && !children;
  useEffect(() => {
    if (fits === null) return;
    document.cookie = `${OLD_SCREENS_COOKIE}=${fits ? "new" : "old"}; path=/; samesite=lax`;
    if (absent) router.refresh();
  }, [fits, absent, router]);
  if (fits || !children) return null;
  return <>{fits === null ? <style>{HIDE_WRONG_GUESS}</style> : null}<div className={styles.old} data-old-screens={fits === null ? "guess" : ""}>{children}</div></>;
}
