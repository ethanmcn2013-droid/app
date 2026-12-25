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
