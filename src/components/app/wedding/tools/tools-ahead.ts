/**
 * The way into the three tools from the other pages of a wedding.
 *
 * A press on a row is answered by the whole tool, and until it is there they
 * see the page they are on (useStays in tools-wait.tsx). For that everything
 * comes before the press: what holds the tools, their letters, and the wedding.
 * The page of each of the three brings the whole wedding, so one page is enough
 * for all three. It is Guests', and whoever pressed Money gets that page with
 * the address of Money: the tools go by the address, and between two of them
 * the router isn't asked either (tools-host.tsx).
 *
 * It is fetched once the page they are on has come to rest, and again when they
 * come into the sidebar and the one from before is too old. It may be some
 * minutes old then. The tools ask for news as soon as they stand.
 *
 * The three pages have no waiting screen of their own (loading.tsx one folder
 * up is theirs too). With one, the router keeps for ten seconds that the page
 * behind it is missing, for every link to it in sight, and the page that comes
 * ahead doesn't take that place: it would be asked for once more on the press.
 */

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ToolName } from "@wedding-tools/host/open.mjs";
import { DRAWER_BELOW } from "@wedding-tools/host/widths.mjs";
import { useVisibleWait } from "@/lib/connection/connection";
import { splitWeddingPath, weddingUrl } from "@/lib/projects/wedding-address";
import { WEDDING_GUESTS_APP_PATH } from "@/lib/product-urls";
import { lightPage, toolsUp, useToolsFit } from "./shown-page";
import { plainPress } from "./sidebar-light";
import { toolIn } from "./tools-address";
import { fetchCode, forFirstPicture } from "./tools-code";

/** The router keeps such a page for five minutes (staleTimes.static). */
const KEEPS = 4.5 * 60_000;
/** The page with what is in it, and not only the frame it waits in. `dropped`: the router has thrown it away, as after a change in Settings. */
const whole = (dropped?: () => void) => ({ kind: "full", onInvalidate: dropped }) as never;

/** The wedding that came ahead last, and when it was asked for. */
let came: Readonly<{ wedding: string; at: number }> | null = null;

/** Where the tools go when they open: the address that was pressed, while the page that comes is Guests'. */
let wish: string | null = null;
export const wishedTool = (): ToolName | null => (wish ? toolIn(new URL(wish, window.location.origin)) : null);
/** For what opens them. It counts once. */
export function takeWish(): string | null {
  const taken = wish;
  wish = null;
  return taken;
}

/** Somebody saves on their connection, or it is a slow one. Not every browser says so. */
function sparing(): boolean {
  const line = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return Boolean(line?.saveData || (line?.effectiveType && line.effectiveType !== "4g"));
}

/** What holds the tools comes with the page of any of them, and Guests is the likeliest. */
const holder = () => import("./guests-tool").then(({ readCore }) => readCore());

/** `wedding`: the first part of the address of the wedding the sidebar's rows lead to. Null while there is none, and on the three pages themselves. */
export function useToolsAhead(wedding: string | null) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const fits = useToolsFit();
  useVisibleWait(pending);
  // The page is there, or another one is.
  useEffect(() => (pending ? () => { wish = null; } : undefined), [pending]);

  useEffect(() => {
    if (!wedding || !fits) return;
    const guests = weddingUrl(wedding, WEDDING_GUESTS_APP_PATH);
    const fresh = () => came?.wedding === wedding && Date.now() - came.at < KEEPS;
    const fetchWedding = () => {
      if (fresh()) return;
      const mine = came = { wedding, at: Date.now() };
      router.prefetch(guests, whole(() => { if (came === mine) came = null; }));
    };
    /** Only ahead of time: whoever really goes there hears when something can't be fetched. */
    const quietly = (code: Promise<unknown>) => code.catch(() => null);

    // The page itself comes first, with everything it still asks for.
    let left = false;
    const quiet = window.requestIdleCallback ? (then: () => void) => void window.requestIdleCallback(then) : (then: () => void) => void window.setTimeout(then, 200);
    const rest = window.setTimeout(() => quiet(async () => {
      if (left || sparing() || toolsUp()) return;
      await quietly(holder());
      if (left) return;
      fetchWedding();
      await forFirstPicture("guests");
      if (!left) await quietly(fetchCode("money"));
    }), 1200);

    // They come into the sidebar, or onto a link that leads to one of the three.
    // Seating is far the largest: it comes when they are on its own row.
    const near = (at: EventTarget | null) => {
      if (!(at instanceof Element) || toolsUp()) return;
      const link = at.closest<HTMLAnchorElement>("a[href]"), to = link && link.origin === window.location.origin ? new URL(link.href) : null, name = to && toolIn(to);
      if (sparing()) {
        // One tool and nothing else, with a page of its own.
        if (name) { void forFirstPicture(name); router.prefetch(to!.pathname, whole()); }
        return;
      }
      if (!name && !at.closest('[data-shell="v3"] > aside')) return;
      void quietly(holder());
      void forFirstPicture(name ?? "guests");
      if (!name || splitWeddingPath(to!.pathname).wedding === wedding) fetchWedding();
    };
    const over = (event: PointerEvent) => { if (event.pointerType !== "touch") near(event.target); };
    const down = (event: PointerEvent) => near(event.target);
    const focus = (event: FocusEvent) => { if (event.target instanceof Element && event.target.matches(":focus-visible")) near(event.target); };
    // On a phone it is a drawer, and they come into it when it opens.
    const bar = document.querySelector('[data-shell="v3"] > aside');
    const opens = new IntersectionObserver((seen) => { if (window.innerWidth < DRAWER_BELOW && seen.some((is) => is.isIntersecting)) near(bar); });
    if (bar) opens.observe(bar);

    const click = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.origin !== window.location.origin || (link.target && link.target !== "_self") || link.hasAttribute("download") || !plainPress(event)) return;
      const to = new URL(link.href);
      if (toolsUp() || !toolIn(to) || toolIn(window.location)) return;
      lightPage(to.pathname);
      // Without what came ahead it is a link like any other, to a page of its own.
      if (!fresh() || splitWeddingPath(to.pathname).wedding !== wedding) return;
      event.preventDefault(); // next/link leaves it alone then
      const address = to.pathname + to.search + to.hash;
      wish = address === guests ? null : address;
      start(() => router.push(guests));
    };
    const back = () => { wish = null; };

    document.addEventListener("pointerover", over, { capture: true, passive: true });
    document.addEventListener("pointerdown", down, { capture: true, passive: true });
    document.addEventListener("focusin", focus, true);
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", back);
    return () => {
      left = true;
      window.clearTimeout(rest);
      opens.disconnect();
      document.removeEventListener("pointerover", over, true);
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("focusin", focus, true);
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", back);
    };
  }, [wedding, router, fits]);
}
