/* ===== how wide the page is, and which look belongs to that =====
   The tools' rules and scripts ask how wide the window is. What they want to know is how much room they have. In the demo that was the window less the menu it draws at that width. In the app it is the window less the sidebar, 248 open and 60 folded.
   So a page of the app gets the look that the demo has when its page is as wide: over 1192 what the demo has over 1400, 1072 to 1192 what it has from 1280, 1048 to 1071 what it has from 1096, below that the narrowest one, and from 852 down the one for phones.
   On a small window the app's sidebar is a drawer and takes no room, and the demo has no menu there either: then a width means the window's own.
   The build writes every width of a rule between two § marks (build/css.mjs), u for "up to" and f for "from", and withSide() puts in what that is beside the sidebar. So a rule stays a media rule. Container queries would have been shorter, but in some browsers they hold on to everything with position: fixed. */

/** The menu the demo has beside a page this wide. */
const menuAt = (page) => (page > 1192 ? 248 : page > 1071 ? 208 : page > 1047 ? 56 : 48);
/** The widest page that a rule up to this window width is still for. */
const pageUpTo = (look) => { let page = Math.floor(look) - 48; while (page + menuAt(page) > look) page -= 1; while (page + 1 + menuAt(page + 1) <= look) page += 1; return page; };
/** How wide the demo's window is when its page has as much room as this one. */
export const lookAt = (windowWidth, side) => (side ? windowWidth - side + menuAt(windowWidth - side) : windowWidth);
/** A sheet for a page beside a sidebar this wide. */
export const withSide = (css, side) => css.replace(/§([uf])([\d.]+)§/g, (_, way, look) => (!side ? look : side + (way === "u" ? pageUpTo(+look) : pageUpTo(+look - 1) + 1)));
/** What `100vw` was, on the root, for whatever counts with it. */
export const windowWidth = (side) => { const is = (menu) => `[data-my-root]{--wt-window:calc(100vw - ${side - menu}px)}`; return !side ? "[data-my-root]{--wt-window:100vw}" : is(248) + [[1192, 208], [1071, 56], [1047, 48]].map(([page, menu]) => `@media (max-width:${page + side}px){${is(menu)}}`).join(""); };
/** The narrowest window beside this sidebar that has a look for a computer. Below it is the one for phones. */
export const computerFrom = (side) => (side ? pageUpTo(900) + 1 + side : 901);
