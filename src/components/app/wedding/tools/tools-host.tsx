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
 * address, the sidebar's width and its rows, the theme, a press on a link.
 *
 * Each page still asks for itself who may see it. The tools only open when one
 * of the three pages has said so (ToolsPage).
 */

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { byPath } from "@wedding-tools/host/address.mjs";
import { openTools, type ToolName, type Tools, type ToolsVenue, type WeddingTool } from "@wedding-tools/host/open.mjs";
import { inMemory } from "@wedding-tools/host/store.mjs";
import { makeCore } from "@wedding-tools/made/core";
import { frameCss, makeWhole } from "@wedding-tools/made/frame";
import { useToast } from "@/components/primitives/toast";
import { useShell } from "@/components/shell/app-shell";
import type { ToolsDoor, WeddingDoc } from "@/lib/wedding/tools/door";
import { useWaitingRouter } from "@/lib/connection/navigation-wait";
import { readThemeChoice, subscribeThemeChoice } from "@/lib/theme-mode";
import { keptFor, tellUnsaved } from "./kept-here";
import { LEAVES } from "./leaves";
import { whenLettersAreIn } from "./letters";
import { showPage, tellSettle, tellToolKeys, tellToolsUp, useIsComing, useToolsFit } from "./shown-page";
import { glideLight, lightBack, pressLight } from "./sidebar-light";
import { addressOf, LABELS, opensSettings, sameWedding, thingIn, titleOf, toolIn, waysFrom, wordIn } from "./tools-address";
import { ToolsBroken } from "./tools-broken";
import { Before, Ground } from "./tools-wait";
import { NEVER_OLD, OLD_SCREENS_COOKIE, sidebarWidth } from "./which";
import styles from "./tools.module.css";

/** Each is a chunk of its own. The one in the address comes with its page, the others when the page is quiet. */
const TOOLS: Readonly<Record<ToolName, () => Promise<{ tool: WeddingTool }>>> = {
  guests: () => import("@wedding-tools/made/guests"),
  money: () => import("@wedding-tools/made/money"),
  // Its signs and cards are set in letters the app has nowhere else.
  seating: () => Promise.all([import("@wedding-tools/made/seating"), import("./print-letters")]).then(([made]) => made),
};

/** What a page of the three gives. */
export type OpenedTools = Readonly<{
  /** Whose wedding this is, for what is kept in this browser. Null in the demo, where nothing is. */
  keep: string | null;
  /** The way to the server. Null in the demo. */
  door: ToolsDoor | null;
  /** Whether this person can set the wedding's date, which is done on the Project page. */
  setDate: boolean;
  /** The demo's wedding, and only there. */
  sample?: WeddingDoc;
  /** What the couple's venue has told them, for Seating. */
  venue?: ToolsVenue | null;
}>;
type Page = OpenedTools & Readonly<{ tool: WeddingTool }>;

/** The demo's wedding is as they left it until the page is closed. */
const untilClosed = inMemory();

/** A tool that couldn't be fetched, as from a device that has gone offline. */
class Absent extends Error {
  constructor(readonly tool: ToolName, cause: unknown) {
    super(`${tool} couldn't be fetched`, { cause });
  }
}

type Host = Readonly<{ give: (page: Page) => () => void; /** Null until the browser has said. */ fits: boolean | null }>;
const HostContext = createContext<Host | null>(null);

export function ToolsHost({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const running = useRef<Tools | null>(null);
  const said = useRef<HTMLParagraphElement>(null);
  const { collapsed, setMobileOpen } = useShell();
  const { toast } = useToast();
  const router = useWaitingRouter();
  const routes = useRef(router);
  useLayoutEffect(() => { routes.current = router; }, [router]);
  const [broken, setBroken] = useState(false);
  const fits = useToolsFit();

  // The page the router holds. When it takes another of the three, or the same
  // one anew, that can be a while on its way: the tools stay up for as long.
  const [given, setGiven] = useState<Readonly<{ page: Page; gone: boolean }> | null>(null);
  const coming = useIsComing();
  const page = given && (!given.gone || coming) ? given.page : null;
  const give = useCallback((next: Page) => {
    setGiven({ page: next, gone: false });
    return () => setGiven((now) => (now?.page === next ? { page: next, gone: true } : now));
  }, []);
  const host = useMemo<Host>(() => ({ give, fits }), [give, fits]);

  const side = useRef(248);
  const folded = useRef(collapsed);
  useLayoutEffect(() => { folded.current = collapsed; side.current = sidebarWidth(collapsed); running.current?.sidebar(); }, [collapsed]);

  // The first picture is whole, so it waits for its letters.
  const here = Boolean(page) && fits === true && !broken;
  const [lettered, setLettered] = useState(false);
  const tool = page?.tool.name;
  useLayoutEffect(() => (here && !lettered ? whenLettersAreIn(() => setLettered(true), tool) : undefined), [here, lettered, tool]);
  const up = here && lettered;
  useLayoutEffect(() => { tellToolsUp(up); return () => tellToolsUp(false); }, [up]);
  const opened = useRef(page);

  // Between two of the three the router isn't asked, and it still holds the one
  // they came from. That does for everything but Settings (openPage in
  // shown-page.ts). Not after every move: it is the whole wedding once more, a
  // screen reader says the page a second time, and without a connection the
  // router would load everything again.
  const waits = useRef<{ go: () => void; kept: object } | null>(null);
  const inStep = useCallback(() => { const here = toolIn(window.location); return !here || here === opened.current?.tool.name; }, []);
  const settle = useCallback((go: () => void) => {
    if (inStep()) { go(); return; }
    // On a phone the tools keep with a place in the history how many pages lie
    // over the list there. The router writes over that.
    const kept = waits.current?.kept ?? Object.fromEntries(Object.entries(window.history.state ?? {}).filter(([key]) => !key.startsWith("__")));
    waits.current = { go, kept };
    routes.current.replace(window.location.pathname + window.location.search, { scroll: false });
  }, [inStep]);
  useLayoutEffect(() => {
    opened.current = page;
    const then = waits.current;
    if (!then || (page && !inStep())) return;
    waits.current = null;
    if (Object.keys(then.kept).length) window.history.replaceState(then.kept, "");
    then.go();
  }, [page, inStep]);
  const keep = page?.keep ?? null;

  useLayoutEffect(() => {
    const place = box.current, first = opened.current;
    if (!up || !place || !first) return;
    let at = window.location.pathname, width = window.innerWidth, wanted = false;
    const failed = (error: unknown) => {
      wanted = false;
      lightBack();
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
        address: byPath({ read: () => wordIn(window.location), url: addressOf, titled: (title) => { document.title = titleOf(title); } }),
        store: first.keep === null ? untilClosed : keptFor(first.keep),
        door: first.door,
        sample: first.sample,
        side: () => side.current,
        theme: readThemeChoice(),
        ways: { ...waysFrom(first), menu: () => setMobileOpen(true) },
        venue: first.venue,
        leaves: LEAVES,
        // Before the browser draws: the shell is right in the same frame.
        changed: (name) => {
          const now = window.location.pathname;
          if (now === at) return;
          wanted = false;
          waits.current = null;
          showPage(now);
          glideLight(at, now, styles.light!);
          at = now;
          // The router says a new page aloud, and this isn't one to it.
          if (said.current) said.current.textContent = LABELS[name];
        },
        keys: (shown) => tellToolKeys(shown ? "shown" : "there"),
        // The same words once more are read aloud when something is different.
        refused: (words) => { if (said.current) said.current.textContent = said.current.textContent === words ? `${words}\u00a0` : words; },
        failed,
      });
    } catch (error) {
      failed(error);
      return;
    }
    running.current = tools;
    const settled = tellUnsaved(tools.saved);
    tellSettle(settle);
    tellToolKeys("there");
    const thing = thingIn(window.location);
    if (thing) tools.show(thing);

    // The box also changes when the window doesn't: the sidebar folds. The
    // window says so itself. While a print is made the box is gone, which is
    // no other width.
    const room = new ResizeObserver(() => { if (!place.offsetWidth) return; if (width === window.innerWidth) tools.tell("resize"); width = window.innerWidth; side.current = sidebarWidth(folded.current); tools.sidebar(); });
    room.observe(place);
    const theme = subscribeThemeChoice(() => tools.look(readThemeChoice()));

    // A press on a link to one of the three changes the tool, wherever the
    // link is. One in a tool that leads elsewhere in the app is a plain link:
    // without the router it would load everything again.
    const follow = (event: MouseEvent, link: HTMLAnchorElement | null, inside: boolean) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!link?.href || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const to = new URL(link.href);
      if (to.origin !== window.location.origin || to.protocol !== window.location.protocol) return;
      // Settings lies over them, with links of its own. It closes when the app
      // itself goes somewhere, and the tools follow.
      if (!inside && !toolIn(window.location)) return;
      const name = sameWedding(to, window.location) ? toolIn(to) : null, settings = opensSettings(to);
      if (!name && !inside && (!settings || inStep())) return;
      event.preventDefault(); // next/link leaves it alone then
      if (!name) {
        const go = () => routes.current.push(to.pathname + to.search + to.hash);
        if (settings) settle(go);
        else go();
        return;
      }
      const keyboard = event.detail === 0;
      if (!keyboard) tools.focus();
      wanted = name !== tools.up;
      const thing = thingIn(to);
      if (thing) tools.show(thing);
      else if (name !== tools.up) tools.open(LABELS[name]);
      else if (keyboard) tools.enter();
    };
    const linkAt = (at: EventTarget | null | undefined) => (at instanceof Element ? at.closest("a") : null);
    const outside = (event: MouseEvent) => follow(event, linkAt(event.target), false);
    // After the tool has had it. From out here its target is the box.
    const within = (event: MouseEvent) => follow(event, linkAt(event.composedPath()[0]), true);
    // What is pressed answers first: the light in the sidebar sets off with the
    // press, and the tool comes with the click. A finger may only be scrolling.
    const press = (event: PointerEvent) => {
      const row = linkAt(event.target);
      if (!row?.closest("aside") || event.pointerType === "touch" || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const to = new URL(row.href), name = sameWedding(to, window.location) ? toolIn(to) : null;
      if (!name || name === tools.up) return;
      pressLight(at, to.pathname, styles.light!);
      // The click follows at once when they let go. Without one it was no press.
      const gone = new AbortController(), release = () => { gone.abort(); window.setTimeout(() => { if (!wanted) lightBack(); }); };
      for (const end of ["pointerup", "pointercancel"]) window.addEventListener(end, release, { capture: true, signal: gone.signal });
    };
    // Somebody has gone back before the router was there.
    const back = () => { waits.current = null; };
    window.addEventListener("popstate", back);
    document.addEventListener("pointerdown", press, true);
    document.addEventListener("click", outside, true);
    place.addEventListener("click", within);
    return () => {
      window.removeEventListener("popstate", back);
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("click", outside, true);
      place.removeEventListener("click", within);
      theme();
      room.disconnect();
      running.current = null;
      waits.current = null;
      tellSettle(null);
      // Saving a change draws no page again. So the one that comes now, or
      // comes back, is asked for anew once the last change is saved: Home has
      // the same numbers then. The calendar keeps its own, and hears of it.
      tools.shut().then((saved) => { if (saved) { routes.current.refresh(); window.dispatchEvent(new Event("signal-wedding-saved")); } }, (error: unknown) => console.error("wedding tools:", error)).finally(settled);
      showPage(null);
      lightBack();
      tellToolKeys("off");
    };
  }, [up, keep, toast, setMobileOpen, inStep, settle]);

  // The page was asked for again and the venue has said something new.
  const venue = page?.venue;
  useEffect(() => { running.current?.venue(venue); }, [venue]);

  // The app has gone from one to another by itself, as its search does. And
  // Settings opens over the page: the wedding's date, name or currency can be
  // another one when it closes, so the tools look again, as after a while away.
  const pathname = usePathname(), query = useSearchParams();
  const covered = useRef(false);
  useEffect(() => {
    const tools = running.current, here = toolIn({ pathname }) !== null;
    if (tools && here && covered.current) tools.tell("visibilitychange");
    covered.current = !here;
    tools?.moved();
  }, [pathname, query]);

  return (
    <HostContext.Provider value={host}>
      {children}
      {here && !up && page ? <Ground tool={page.tool.name} /> : null}
      <div ref={box} className={styles.box} data-wedding-tools="" hidden={!up} />
      <p ref={said} className="sr-only" role="status" />
      {broken ? <ToolsBroken /> : null}
    </HostContext.Provider>
  );
}

/**
 * One of the three pages. Its children are the screen it had before, for a
 * window or a theme the tools have no look for yet. The server guesses whether
 * they are needed (which.ts), and is asked again when it was wrong.
 */
export function ToolsPage({ tool, keep, door, setDate, sample, venue, children }: OpenedTools & { tool: WeddingTool; children?: ReactNode }) {
  const { give, fits } = useContext(HostContext)!;
  const router = useRouter(), pathname = usePathname();
  useLayoutEffect(() => give({ tool, keep, door, setDate, sample, venue }), [give, tool, keep, door, setDate, sample, venue]);
  // They may have gone on to another of the three since, and that was no trip
  // to the server: the screen from before has to be the one in the address.
  const missing = fits === false && (!children || toolIn({ pathname }) !== tool.name);
  useEffect(() => {
    if (fits === null || NEVER_OLD) return;
    document.cookie = `${OLD_SCREENS_COOKIE}=${fits ? "new" : "old"}; path=/; samesite=lax`;
    if (missing) router.refresh();
  }, [fits, missing, router]);
  return fits ? null : <Before tool={tool.name} fits={fits}>{missing ? null : children}</Before>;
}
