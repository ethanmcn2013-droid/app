/* ===== how wide the page is, and which look belongs to that =====
   The tools' rules and scripts ask how wide the window is. What they want to know is how much room they have. In the demo that was the window less the menu it draws at that width. In the app it is the window less the sidebar, 248 open, 56 folded, and every width between the two while it folds.
   So a page of the app gets the look that the demo has when its page is as wide: over 1192 what the demo has over 1400, 1072 to 1192 what it has from 1280, 1048 to 1071 what it has from 1096, and below that the narrowest one for computers.
   In a window below 900 the app's sidebar is a drawer and takes no room, and the demo has no menu there either: then a width means the window's own. The look for phones and tablets is there, and never beside a sidebar.
   An open sidebar leaves too little room for the one for computers in a window up to 1100, so the app folds it there (OPEN_FROM), as the demo folds its menu. Beside a folded one that look has its room from 909. From 900 to 908 it gets by with up to 9 pixels less.
   The build writes every width of a rule between two § marks (build/css.mjs), u for "up to" and f for "from", and withSide() puts in what that is beside the sidebar. So a rule stays a media rule. Container queries would have been shorter, but in some browsers they hold on to everything with position: fixed. */

/** The app's sidebar is a drawer in a window smaller than this. */
export const DRAWER_BELOW = 900;
/** The demo's look for phones and tablets goes up to here. */
const PHONE = 900;
/** The menu the demo has beside a page this wide. */
const menuAt = (page) => (page > 1192 ? 248 : page > 1071 ? 208 : page > 1047 ? 56 : 48);
/** The widest page that a rule up to this window width is still for. */
const pageUpTo = (look) => { let page = Math.floor(look) - 48; while (page + menuAt(page) > look) page -= 1; while (page + 1 + menuAt(page + 1) <= look) page += 1; return page; };
/** How wide the demo's window is when its page has as much room as this one. */
export const lookAt = (windowWidth, side) => (side ? Math.max(PHONE + 1, windowWidth - side + menuAt(windowWidth - side)) : windowWidth);
/** A sheet for a page beside a sidebar this wide. */
export const withSide = (css, side) => css.replace(/§([uf])([\d.]+)§/g, (_, way, look) => { if (!side) return look; const upTo = way === "u" ? +look : +look - 1, last = upTo <= PHONE ? DRAWER_BELOW - 1 : side + pageUpTo(upTo); return way === "u" ? last : last + 1; });
/** The widths of the page at which a sheet says something else. */
export const turnsAt = (css) => [...new Set([...css.matchAll(/§([uf])([\d.]+)§/g)].map(([, way, look]) => (way === "u" ? +look : +look - 1)).filter((upTo) => upTo > PHONE).map(pageUpTo))];
/** Does a sheet that was written for a sidebar `was` wide say the same as one for `now`, in this window? */
export const saysTheSame = (turns, was, now, windowWidth) => !was === !now && turns.every((page) => windowWidth <= was + page === windowWidth <= now + page);
/** What `100vw` was, on the root, for whatever counts with it. */
export const windowWidth = (side) => { const is = (menu) => `[data-my-root]{--wt-window:calc(100vw - ${side - menu}px)}`; return !side ? "[data-my-root]{--wt-window:100vw}" : is(248) + [[1192, 208], [1071, 56], [1047, 48]].map(([page, menu]) => `@media (max-width:${page + Math.round(side)}px){${is(menu)}}`).join(""); };
/** The narrowest window with room for the look for computers beside an open sidebar. */
export const OPEN_FROM = 248 + pageUpTo(PHONE) + 1;
