/**
 * The sign-in gate (`src/proxy.ts`) puts this on every signed-in address it
 * has checked. An address without it isn't one of ours, so the signed-in
 * layout answers with a 404 and asks nobody to sign in. It only chooses
 * between a page and a 404: what someone may open is each page's own check.
 *
 * Its value is the first part of the address, which names the wedding, for
 * what stands above the wedding's own folder and is drawn before the page is.
 */
export const SIGNED_IN_PAGE_HEADER = "x-signal-signed-in-page";

/**
 * Beside it on every page that stands in the app's frame, the left bar and the
 * top bar. Those have two looks, so the document's head (`src/app/layout.tsx`)
 * finds the reader's own, and holds the first picture until the frame is read.
 */
export const APP_FRAME_HEADER = "x-signal-app-frame";

/**
 * A wedding's pages with no frame round them: its setup, and what it prints.
 * They are light for everybody, as paper is. They live in `src/app/[wedding]`,
 * and a test compares the two (`src/proxy.test.ts`). Every other address on a
 * wedding is answered in the frame, one that has no page too.
 */
export const PAGES_WITHOUT_THE_FRAME: ReadonlySet<string> = new Set([
  "/welcome", "/print/board", "/print/calendar", "/print/list", "/print/summary",
]);
