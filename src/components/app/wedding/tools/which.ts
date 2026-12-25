/**
 * Who sees the new Guests, Money and Seating, and who still sees the screens
 * they replace. The decisions are the three lines below, and nowhere else. With
 * all three on, the old screens are never asked for.
 */

import { DRAWER_BELOW } from "@wedding-tools/host/widths.mjs";
import type { ThemeChoice } from "@/lib/theme-mode";

/**
 * The way back. False, or NEXT_PUBLIC_WEDDING_TOOLS=off in what the app is
 * built with, gives everybody the old screens again, and nothing of the new
 * ones is opened or fetched. The pages behind a private link, `/reply` and
 * `/day`, stay up all the same: on the day itself nobody's page may go because
 * of a fault in another tool.
 */
export const TOOLS_ON = process.env.NEXT_PUBLIC_WEDDING_TOOLS !== "off";

/** The tools have their light look. Until then a light page keeps the old screens. */
export const LIGHT_LOOK_READY = true;
/** The tools have their look for phones. Until then a window in which the sidebar is a drawer keeps the old screens. */
export const PHONE_LOOK_READY = true;
/** Nobody can need the old screens. */
export const NEVER_OLD = LIGHT_LOOK_READY && PHONE_LOOK_READY;

/** How wide the app's sidebar is in this frame, also while it folds. 0 when it is a drawer. */
export const sidebarWidth = () => (window.innerWidth < DRAWER_BELOW ? 0 : document.querySelector('[data-shell="v3"] > aside')?.getBoundingClientRect().width ?? 0);

export function showsTools({ width, theme }: Readonly<{ width: number; theme: ThemeChoice }>): boolean {
  return TOOLS_ON && (PHONE_LOOK_READY || width >= DRAWER_BELOW) && (LIGHT_LOOK_READY || theme === "dark");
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
export const SHOW_LIKELY = `[data-tools-ground="guess"]{display:none}@media (min-width:${PHONE_LOOK_READY ? 0 : DRAWER_BELOW}px){${likely} [data-tools-ground="guess"]{display:block}${likely} [data-old-screens="guess"]{display:none}}`;
