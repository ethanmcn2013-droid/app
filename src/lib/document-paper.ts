/**
 * Grounds for the two places that can't read a CSS variable: the guard in the
 * document's head, which stands before any stylesheet, and the browser-bar
 * metadata. Keep them outside layout.tsx: Next only permits route entry exports.
 */

/** Marketing, a shared link and the sign-in pages: always white. */
export const PAPER_LIGHT = "#ffffff";

/**
 * The signed-in app's page in its two looks. They mirror --v3-canvas in
 * src/ds/v3.css, which is what the app's top bar is painted with, so the
 * phone's browser bar and the page read as one surface. The app is dark unless
 * a person chose light; the resolver (app-theme-bootstrap.ts) writes the
 * matching one.
 */
export const APP_BAR_DARK = "#1c1c1c";
export const APP_BAR_LIGHT = "#ffffff";

/** The app's left bar, ink in both looks: --v3-chrome, as wide as --v3-sidebar-w. */
const APP_SIDE = "#141414";
const APP_SIDE_WIDTH = "248px";

/**
 * What the window shows before the page is drawn on it. Only a page in the
 * app's frame has data-theme, and has it before its body begins (layout.tsx),
 * so in the evening no white picture comes before a dark one. It shows the
 * app's two grounds, the left bar's and the page's. The body has no ground of
 * its own there, or it would lie on them. Every other page is white paper, and
 * so is what is printed.
 */
export const PAPER_GUARD =
  `html{background:${PAPER_LIGHT}}` +
  "@media screen{" +
  `html[data-theme]{background:${APP_BAR_LIGHT}}` +
  `html[data-theme="dark"]{background:${APP_BAR_DARK};color-scheme:dark}` +
  "html[data-theme] body{background:none}" +
  "}" +
  "@media screen and (min-width:900px){" +
  `html[data-theme]{background-image:linear-gradient(90deg,${APP_SIDE} ${APP_SIDE_WIDTH},transparent 0)}` +
  "}";

/**
 * The app's frame: left bar, top bar and the page between them. The first
 * picture of a signed-in page waits until the whole of it is read
 * (rel="expect" in layout.tsx), so nobody sees the grounds alone, or half a bar.
 */
export const APP_FRAME_ID = "app-frame";
