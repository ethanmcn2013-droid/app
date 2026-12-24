/**
 * Who sees the new Guests, Money and Seating, and who still sees the screens
 * they replace. The two decisions are the two lines below, and nowhere else.
 * With both on, the old screens are never asked for and can go.
 */

import { computerFrom } from "@wedding-tools/host/widths.mjs";
import type { ThemeChoice } from "@/lib/theme-mode";

/** The tools have their light look. Until then a light page keeps the old screens. */
export const LIGHT_LOOK_READY = false;
/** The tools have their look for phones. Until then a window too small for the one for computers keeps the old screens. */
export const PHONE_LOOK_READY = false;

/** The sidebar is a drawer in a window smaller than this. */
const DRAWER_BELOW = 900;
/** How wide the app's sidebar is in this window: 248, 60 folded, 0 when it is a drawer. */
export const sidebarWidth = (collapsed: boolean) => (window.innerWidth < DRAWER_BELOW ? 0 : collapsed ? 60 : 248);

/** `side`: how wide the sidebar is. */
export type Look = Readonly<{ width: number; side: number; theme: ThemeChoice }>;

export function showsTools({ width, side, theme }: Look): boolean {
  return (PHONE_LOOK_READY || width >= computerFrom(side)) && (LIGHT_LOOK_READY || theme === "dark");
}

/**
 * This browser saw the old screens last, so the server sends them again. The
 * server can't measure a window. It is only a guess for the first answer: the
 * browser decides, and asks again when the guess was wrong.
 */
export const OLD_SCREENS_COOKIE = "signal-wedding-screens";

/**
 * Until the browser has measured itself, the page has both in it: the ground
 * the tools will stand on, and the screen from before if the server guessed
 * that. Only the one that will surely come is shown, so nobody sees the other
 * first.
 */
const likely = `html${LIGHT_LOOK_READY ? "" : '[data-theme="dark"]'}`;
export const SHOW_LIKELY = `[data-tools-ground="guess"]{display:none}@media (min-width:${PHONE_LOOK_READY ? 0 : computerFrom(248)}px){${likely} [data-tools-ground="guess"]{display:block}${likely} [data-old-screens="guess"]{display:none}}`;
