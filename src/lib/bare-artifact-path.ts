import { PRODUCT_APP_PATHS } from "@/lib/product-urls";
import { splitWeddingPath } from "@/lib/projects/wedding-address";

/**
 * Two different questions, kept apart on purpose.
 *
 * `isBareArtifactPath` — is this the public bearer-link artifact? It governs
 * the proxy's unauthenticated fast path plus the no-store / noindex response
 * headers, and it keeps the Google tag off those pages client-side. Widening
 * it would hand a signed-in page the same auth bypass, so it stays exactly the
 * `/s` surface it has always described.
 *
 * `isBareChromePath` — should this screen render without the Studio Bar and
 * the product rail? Every bearer-link path qualifies.
 *
 * The chrome answer is read from the live pathname, in SuiteChromeGate
 * (components/app/suite-chrome-gate.tsx), because a client navigation changes
 * the answer without producing a new request for a server layout to read. The
 * request header below is the same answer taken a second time, early enough to
 * keep the analytics tag and the suite preconnect hints out of the document
 * <head>, which is decided once and cannot be revised later.
 */

/** The request header the root layout reads before the document is built. */
export const BARE_CHROME_HEADER = "x-signal-bare-artifact";

export function isBareArtifactPath(pathname: string): boolean {
  return pathname === "/s" || pathname.startsWith("/s/");
}

/** Every Tasks view. Studio Floor carries its own spine, its own header and
 *  its own dock — the design's central claim is one spine, so the Studio Bar
 *  and the product rail stand down here rather than stacking a second one. */
export function isFloorPath(pathname: string): boolean {
  const { page } = splitWeddingPath(pathname);
  return page === PRODUCT_APP_PATHS.tasks || page.startsWith(`${PRODUCT_APP_PATHS.tasks}/`);
}

export function isBareChromePath(pathname: string): boolean {
  // v3 shell: Tasks lives inside the shared sidebar and top bar, and so does
  // the owner's view of a timeline as guests see it (founder QA, Dec 2026).
  return isBareArtifactPath(pathname);
}
