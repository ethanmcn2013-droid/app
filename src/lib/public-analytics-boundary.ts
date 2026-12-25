import { weddingsIn } from "@/lib/projects/wedding-address";

/**
 * The public surfaces where no third-party analytics runs.
 *
 * R-032, decided as Option A in D-033: `/p`, `/s`, `/share` and `/embed` are
 * excluded from GA4 entirely and unconditionally. These pages carry other
 * people's names. The person being measured on them is a wedding guest or a
 * supplier who followed a link from a couple, has no relationship with Signal
 * Studio, and whose presence on the page is itself information about the
 * couple's wedding. A guest's `/reply` page and the run sheet at `/day` are the
 * same case.
 *
 * The whole venue console is the same case: its pages carry couples' names.
 *
 * `/reply`, `/day`, `/invite`, `/redeem`, `/venue/join` and `/i`, an invoice, are here for a second
 * reason: the address is the key. Whoever has it can answer for a household,
 * read the names and numbers of a wedding day, open an invite, claim a gift or read a bill, and a tracker reports the
 * address of every page it runs on. No decision is recorded for `/invite`,
 * `/redeem` and `/i`; off is the safe default.
 *
 * Deliberately separate from `isBareArtifactPath`, which answers a different
 * question (does this route get the stripped bearer-link runtime) and governs
 * the proxy. Folding the two together would silently change `/p`'s runtime.
 */
export const SECRET_ADDRESS_ROOTS = ["/reply", "/day", "/invite", "/redeem", "/i", "/venue/join"] as const;

const ANALYTICS_EXCLUDED_ROOTS = [
  "/p",
  "/s",
  "/share",
  "/embed",
  "/venue",
  ...SECRET_ADDRESS_ROOTS,
] as const;

export const PUBLIC_ANALYTICS_EXCLUDED_ROUTES: readonly string[] =
  ANALYTICS_EXCLUDED_ROOTS;

export function isAnalyticsExcludedPath(pathname: string): boolean {
  return ANALYTICS_EXCLUDED_ROOTS.some(
    (root) => pathname === root || pathname.startsWith(`${root}/`),
  );
}

/**
 * An invoice keeps its error reports: someone may be paying on it, so a fault
 * there has to reach us. `scrubEvent` cleans the address out of them. Page
 * timings would add nothing but another report with that address in it.
 */
export function keepsErrorReports(pathname: string): boolean {
  return pathname.startsWith("/i/");
}

// A slash, plain or encoded. `%252F` is a slash two addresses deep.
const SLASH = "(?:/|%(?:25)*2F)";
const SECRET_ADDRESS = new RegExp(
  `${SLASH}(?:${SECRET_ADDRESS_ROOTS.map((root) => root.slice(1).replaceAll("/", SLASH)).join("|")})${SLASH}`,
  "i",
);

/**
 * True when any of these addresses is, or carries, one of those secrets.
 *
 * Sign-in and sign-up carry one as the place to go next (`inviteAuthUrl`, and
 * `/redeem` for a signed-out visitor). This looks anywhere in the address, not
 * only at `redirect_url`, because Clerk moves the path into parameters of its
 * own, full URLs and the fragment as someone works through its steps.
 */
export function carriesSecretAddress(...addresses: string[]): boolean {
  return addresses.some((address) => SECRET_ADDRESS.test(address));
}

/**
 * True when any of these addresses is, or carries, a wedding's own. The
 * couple's names are in it.
 */
export function carriesWeddingAddress(...addresses: string[]): boolean {
  return addresses.some((address) => weddingsIn(address).length > 0);
}
