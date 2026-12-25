"use client";

/**
 * Home of a wedding: the picture of their day. It is made like Guests, Money
 * and Seating (wedding-tools/home/), on the same wedding, with the same way to
 * the server and the same Undo. But it stands alone: the three are links from
 * it, and this holds it as tools-host.tsx holds them.
 *
 * What the wedding doesn't know comes from the server along with it: the tasks,
 * and the Timeline's dates (src/lib/home/picture.ts). When the page is asked for
 * anew, the picture is given what is new and stays as it is.
 */

import { use, useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { byPath } from "@wedding-tools/host/address.mjs";
import { besides, type Besides } from "@wedding-tools/host/besides.mjs";
import { openTools, type Tools } from "@wedding-tools/host/open.mjs";
import { makeCore } from "@wedding-tools/made/core";
import { frameCss, makeWhole } from "@wedding-tools/made/frame";
import { tool } from "@wedding-tools/made/home";
import { keptFor, tellUnsaved } from "@/components/app/wedding/tools/kept-here";
import { whenLettersAreIn } from "@/components/app/wedding/tools/letters";
import { plainPress } from "@/components/app/wedding/tools/sidebar-light";
import { titleOf, waysFrom } from "@/components/app/wedding/tools/tools-address";
import { ToolsBroken } from "@/components/app/wedding/tools/tools-broken";
import { untilClosed } from "@/components/app/wedding/tools/tools-host";
import { useEntering } from "@/components/app/wedding/tools/tools-wait";
import { sidebarWidth } from "@/components/app/wedding/tools/which";
import { captureClientEvent } from "@/lib/analytics/client";
import { useWaitingRouter } from "@/lib/connection/navigation-wait";
import type { HomeAnswer, HomeBefore, HomePicture } from "@/lib/home/picture";
import { HOME_APP_PATH } from "@/lib/product-urls";
import { splitWeddingPath, weddingUrl } from "@/lib/projects/wedding-address";
import { readThemeChoice, subscribeThemeChoice } from "@/lib/theme-mode";
import { dateFromHome, tickFromHome, untickFromHome } from "@/server/actions/home-picture";
import { HomePictureGround } from "./home-picture-ground";
import styles from "./home-picture.module.css";

/** Whoever comes from another page sees this one when its letters are there. Always the same promise, for React to wait on. */
let letters: Promise<void> | null = null;
const forLetters = () => (letters ??= new Promise<void>((then) => { whenLettersAreIn(then); }));

/** What they did on the demo's Home is there until the page is closed, as the demo's wedding is. */
let sample: Besides | null = null;
/** The one that is open. Out here, because the demo's half is kept and outlives the page it began on. */
let running: Tools | null = null;

const WHY: Readonly<Record<Extract<HomeAnswer, { ok: false }>["why"], string>> = {
  gone: "This wedding isn’t here any more.",
  refused: "You can’t set the day of this wedding.",
  again: "That couldn’t be saved. Try once more.",
};

export function HomePictureHost({ tools: first, home, ground, project }: HomePicture & { /** The project's id, for the actions. */ project: string }) {
  const box = useRef<HTMLDivElement>(null), way = useRef<HTMLAnchorElement>(null), half = useRef<Besides | null>(null);
  const router = useWaitingRouter(), routes = useRef(router);
  useLayoutEffect(() => { routes.current = router; }, [router]);
  const [lettered, setLettered] = useState(false), [broken, setBroken] = useState(false), sent = useRef(false);
  // Home's one view event, once a visit, as the Home from before sends it (home-arrival.tsx): its name and nothing else.
  useEffect(() => { if (sent.current) return; sent.current = true; captureClientEvent("home_viewed"); }, []);
  if (useEntering()) use(forLetters());
  useLayoutEffect(() => (lettered ? undefined : whenLettersAreIn(() => setLettered(true))), [lettered]);
  const opened = useRef({ first, home }), up = lettered && !broken, { keep } = first;
  // The demo has nothing newer on the server, and what was ticked in it is only here.
  useLayoutEffect(() => { opened.current = { first, home }; if (first.door) half.current?.take(home); }, [first, home]);

  useLayoutEffect(() => {
    const place = box.current, { first, home } = opened.current;
    if (!up || !place) return;
    const demo = first.door === null, to = (page: string) => weddingUrl(splitWeddingPath(window.location.pathname).wedding, page);
    let side = sidebarWidth(), width = window.innerWidth;
    const failed = (error: unknown) => { console.error("home:", error); setBroken(true); };
    const ask = (action: () => Promise<HomeAnswer>) => (demo ? Promise.resolve<HomeAnswer>({ ok: true }) : action());
    // One that repeats gets its next day when it is ticked. This is how it had been, for Undo.
    const before = new Map<string, HomeBefore>();
    const mine = (demo && sample) || besides(home, {
      today: () => String(first.door?.first.W.day.today ?? first.sample?.day.today ?? ""),
      tick: (task) => ask(() => tickFromHome(project, task.id, task.due)).then((said) => { if (said.ok && said.before) before.set(task.id, said.before); return said.ok; }),
      untick: (task, column) => ask(() => untickFromHome(project, task.id, column, before.get(task.id))).then(({ ok }) => ok),
      date: async (iso) => {
        const said = await ask(() => dateFromHome(project, iso));
        if (!said.ok) return WHY[said.why];
        // The project has the day. The picture is drawn from the wedding, so it waits until that has it too. The demo has only the wedding.
        return (await running?.day(iso)) || "It’s saved. It will be here in a moment.";
      },
    });
    if (demo) sample = mine;
    half.current = mine;
    // A press inside is one on a link out here: so it goes the way every link of the app goes, and the tools that were read ahead answer it (tools-ahead.ts).
    const go = (href: string) => { if (!way.current) return; way.current.href = href; way.current.click(); };
    let tools: Tools;
    try {
      tools = openTools({
        host: place,
        made: { makeWhole, makeCore, frameCss },
        parts: [tool],
        only: "home",
        home: mine,
        fetch: () => Promise.reject(new Error("Home stands alone")),
        address: byPath({ read: () => (splitWeddingPath(window.location.pathname).page === HOME_APP_PATH ? "home" : ""), url: () => window.location.pathname, titled: (title) => { document.title = titleOf(title); } }),
        store: first.keep === null ? untilClosed : keptFor(first.keep),
        door: first.door,
        sample: first.sample,
        side: () => side,
        theme: readThemeChoice(),
        // The app's own bar stays over it on a phone, with the menu in it, so the picture needs no button for one.
        ways: { ...waysFrom(first), to, go },
        changed: () => {},
        failed,
      });
    } catch (error) {
      failed(error);
      return;
    }
    running = tools;
    const settled = tellUnsaved(tools.saved);
    // As in tools-host.tsx: told before the browser draws, so the page and what is in it move as one.
    const room = new ResizeObserver(() => {
      if (!place.offsetWidth) return;
      const now = sidebarWidth();
      if (now !== side) { side = now; tools.sidebar(); } else if (width === window.innerWidth) tools.tell("resize");
      width = window.innerWidth;
    });
    room.observe(place);
    const theme = subscribeThemeChoice(() => tools.look(readThemeChoice()));
    const linkAt = (event: Event) => { const at = event.composedPath()[0]; return at instanceof Element ? at.closest("a") : null; };
    const within = (event: MouseEvent) => {
      const link = linkAt(event);
      if (event.defaultPrevented || !plainPress(event) || !link?.href || (link.target && link.target !== "_self")) return;
      const to = new URL(link.href);
      if (to.origin !== window.location.origin) return;
      event.preventDefault();
      go(to.pathname + to.search + to.hash);
    };
    // The pointer is on the way to one of the three. Seating is the largest, and only comes when somebody is.
    const near = (event: PointerEvent) => { const link = linkAt(event); if (link?.href && way.current) { way.current.href = link.href; way.current.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: event.pointerType })); } };
    place.addEventListener("click", within);
    place.addEventListener("pointerover", near);
    return () => {
      place.removeEventListener("click", within);
      place.removeEventListener("pointerover", near);
      theme();
      room.disconnect();
      if (running === tools) running = null;
      half.current = null;
      // As in tools-host.tsx: once the last change is saved, the pages that were read before it are old.
      tools.shut().then((old) => { if (old) { routes.current.refresh(); window.dispatchEvent(new Event("signal-wedding-saved")); } }, (error: unknown) => console.error("home:", error)).finally(settled);
    };
  }, [up, keep, project]);

  const follow = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented) return; // one of the three, and it was there already
    event.preventDefault();
    const to = new URL(event.currentTarget.href);
    routes.current.push(to.pathname + to.search + to.hash);
  };

  return (
    <>
      {up || broken ? null : <HomePictureGround {...ground} />}
      <div ref={box} className={styles.box} data-home-picture="" hidden={!up} />
      <a ref={way} hidden tabIndex={-1} aria-hidden="true" onClick={follow} />
      {broken ? <ToolsBroken /> : null}
    </>
  );
}
