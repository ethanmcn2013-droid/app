import { NextResponse } from "next/server";
import { withProxyTiming } from "@/server/diagnostics/proxy-timing";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import type { NextFetchEvent, NextRequest } from "next/server";
import { isDemoMode, isProductionMode } from "@/lib/access-mode";
import { BARE_CHROME_HEADER, isBareArtifactPath } from "@/lib/bare-artifact-path";
import { APP_ORIGIN, STUDIO_ORIGIN } from "@/lib/product-urls";
import { clerkAuthorizedParties } from "@/lib/auth/recipient-proof-authorized-parties";
import { signInUrlForAppReturn } from "@/lib/auth/app-return";
import { APP_FRAME_HEADER, PAGES_WITHOUT_THE_FRAME, SIGNED_IN_PAGE_HEADER } from "@/lib/auth/gate-header";
import { isBarePage } from "@/lib/projects/old-addresses";
import { VENUE_HOME, VENUE_SIGN_IN } from "@/lib/venue-console/addresses";
import { BARE_HOME, isWeddingPath, splitWeddingPath } from "@/lib/projects/wedding-address";

/**
 * Next.js 16 renamed middleware → proxy. Same shape, same matcher
 * config; just the file name + helper-fn-name. Clerk's helper still
 * works as drop-in.
 *
 * Public routes are the marketing surface plus the open `/share`,
 * `/redeem`, `/welcome`, and Clerk + Stripe webhooks. Every address
 * `isSignedInPath` knows requires a real Clerk session.
 *
 * Graceful dev bypass: when Clerk env keys are unset, the inner
 * handler short-circuits before `auth.protect()` so dev runs even
 * before the workspace owner provisions secrets. `getCurrentUser()`
 * falls back to the legacy seed identity in that mode.
 *
 * Layer 2, unified ecosystem (DESIGN.md §14):
 * Authed users hitting a marketing (M) route get their last wedding,
 * so they land in the workspace rather than the marketing site. The
 * exact M set is the `MARKETING_PATHS` constant below, in this file.
 * Earlier comments here cited a `LAYER0_ROUTE_ALLOWLIST.md` §tasks;
 * no such file was ever written, in this repo or any other. The
 * allowlists are inline and there are two of them: `MARKETING_PATHS`
 * and `isPublicRoute`.
 * Escape hatch: the `signal_preview_public` cookie (value "1") or
 * `?preview=public` query param suppresses the redirect so the
 * operator can demo the public marketing site while signed in.
 */

/**
 * Layer 0 M-routes for tasks. Explicit allowlist, never a heuristic, and
 * this set is the whole of it: the source of truth is the literal below,
 * not a document. Its sibling is `isPublicRoute`, which decides what a
 * signed-out visitor may reach. Change either one here and nowhere else.
 */
// Only `/` remains: /features, /pricing and /changelog now 308 to the
// umbrella in next.config, which runs before this proxy, so they could
// never reach the authed-visitor redirect below.
const MARKETING_PATHS = new Set(["/"]);

/** They stay up for links already sent. Signed-in pages are on `APP_ORIGIN` alone. */
const OLDER_HOSTS: ReadonlySet<string> = new Set(["tasks.signalstudio.ie", "timeline.signalstudio.ie"]);

const BARE_ARTIFACT_RESPONSE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0, must-revalidate",
  "CDN-Cache-Control": "private, no-store",
  "Vercel-CDN-Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
  "Cross-Origin-Resource-Policy": "same-origin",
} as const;

/** Continue the request with the bare-chrome marker attached to it. */
function bareChromeResponse(request: NextRequest): NextResponse {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(BARE_CHROME_HEADER, "1");
  return NextResponse.next({ request: { headers: requestHeaders } });
}

/**
 * Everything someone signs in for: a wedding's pages (`/{wedding}/…`), the
 * same pages with no wedding in front, and the old `/app` addresses. Each is
 * protected here and checks the wedding itself
 * (`src/server/projects/wedding-route.ts`).
 */
function isSignedInPath(pathname: string): boolean {
  return isWeddingPath(pathname) || isBarePage(pathname) || pathname === BARE_HOME || pathname.startsWith(`${BARE_HOME}/`);
}

/**
 * The forwarder (`src/app/app/[[...path]]/page.tsx`), which sends the reader
 * to the last wedding they chose. Answered in place, so it is one hop.
 */
function forwarder(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  if (url.pathname === "/") {
    url.pathname = BARE_HOME;
    url.search = "";
  } else {
    url.pathname = `${BARE_HOME}${url.pathname}`;
  }
  return NextResponse.rewrite(url);
}

/**
 * Only ever called after the gate. A wedding's page is marked as checked,
 * which its layout looks for. `undefined` keeps whatever response each caller
 * already produced.
 */
function signedInPage(request: NextRequest): NextResponse | undefined {
  const { pathname } = request.nextUrl;
  if (isBarePage(pathname)) return forwarder(request);
  const { wedding, page } = splitWeddingPath(pathname);
  if (!wedding) return undefined;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(SIGNED_IN_PAGE_HEADER, wedding);
  if (!PAGES_WITHOUT_THE_FRAME.has(page)) requestHeaders.set(APP_FRAME_HEADER, "1");
  return NextResponse.next({ request: { headers: requestHeaders } });
}

const isVenuePath = (pathname: string) => pathname === VENUE_HOME || pathname.startsWith(`${VENUE_HOME}/`);

function hostOf(request: NextRequest): string | undefined {
  return request.headers.get("host")?.split(":", 1)[0]?.toLowerCase();
}

/** A signed-in address on an older host goes to the app's own, whoever asks. */
function olderHostRedirect(request: NextRequest): NextResponse | null {
  const { pathname, search } = request.nextUrl;
  if (!OLDER_HOSTS.has(hostOf(request) ?? "") || !isSignedInPath(pathname)) return null;
  return NextResponse.redirect(`${APP_ORIGIN}${pathname}${search}`, 308);
}

/**
 * @param isAuthed real Clerk session state (userId present), NOT raw cookie
 * presence. Using the `__session` cookie alone wrongly treats a stale/expired
 * cookie as authed, sending the visitor to /app where protect() then walls
 * them at /sign-in, the "forced sign-in unless incognito" bug. A genuine
 * session opens the app; everyone else keeps the public marketing view.
 */
function marketingToApp(
  request: NextRequest,
  isAuthed: boolean,
): NextResponse | null {
  const { pathname } = request.nextUrl;

  if (!MARKETING_PATHS.has(pathname)) return null;
  if (!isAuthed) return null;

  // Escape hatch: operator set signal_preview_public cookie or ?preview=public
  const isPreview =
    request.cookies.get("signal_preview_public")?.value === "1" ||
    request.nextUrl.searchParams.get("preview") === "public";
  if (isPreview) return null;

  // Authed + M route + no preview escape → the last wedding they chose
  return forwarder(request);
}

/**
 * Production has one marketing origin and one app origin. The legacy Tasks
 * hostname remains available for embeds, published workspaces, invites, and
 * service traffic, but its root is no longer a separate marketing home.
 */
function productRoot(
  request: NextRequest,
  isAuthed: boolean,
): NextResponse | null {
  if (request.nextUrl.pathname !== "/") return null;

  const host = hostOf(request);
  if (host !== "app.signalstudio.ie" && host !== "tasks.signalstudio.ie") {
    return null;
  }

  // Signed out, this lands on the umbrella root rather than
  // PRODUCT_MARKETING_URLS.tasks. That pointed at signalstudio.ie/tasks,
  // which the 2026-09-11 estate cut archived until launch — so it 307s
  // onward to the umbrella root, making this the first of two redirects on
  // the commonest signed-out entry path. Nothing is painted until a chain
  // resolves, and a chain is also how a later edit at one end quietly
  // becomes a loop.
  //
  // The constant itself is untouched and stays correct: /tasks comes back at
  // the same address, and the call sites that link out to it (suite-arrows,
  // suite-launcher, the footers) cost one hop on a click, not on arrival.
  if (!isAuthed) return NextResponse.redirect(STUDIO_ORIGIN, 308);
  return host === "app.signalstudio.ie" ? forwarder(request) : NextResponse.redirect(`${APP_ORIGIN}${BARE_HOME}`, 307);
}

// Estate consolidation (2026-08-12): the marketing paths that used to sit
// here — /about, /pricing, /changelog, /students, /principles, /privacy,
// /terms, /press, /security, /status, /templates, /templates/*, /for/* —
// are gone. They 308 to the umbrella from next.config before this proxy
// runs, so listing them as public served no purpose.
//
// /welcome came out too, and that is a fix rather than a cut. It was public
// while its very first statement is `getCurrentUser()`, which throws outright
// in production on a request with no session (server/auth.ts). Every
// unauthenticated visit was a guaranteed 500. It needs a session, so it is
// protected now and Clerk sends a signed-out visitor to sign-in instead.
const isPublicRoute = createRouteMatcher([
  "/",
  "/embed/(.*)",
  "/p/(.*)",
  "/share/(.*)",
  // A wedding guest's reply link proves itself: only the hash of its secret is stored.
  "/reply/(.*)",
  // The same for the run sheet, which opens for whoever holds it on the day.
  "/day/(.*)",
  "/s/(.*)",
  "/the-wedding",
  "/redeem/(.*)",
  "/invite/(.*)",
  "/embed.js",
  "/opengraph-image",
  "/opengraph-image/(.*)",
  "/social/(.*)",
  "/manifest.webmanifest",
  "/api/webhooks/(.*)",
  "/api/cron/(.*)",
  "/api/health/(.*)",
  // Guest calendar/follow requests prove the active Timeline share themselves.
  // The reminder worker separately requires its scheduler bearer credential.
  "/api/timeline/share/(.*)",
  "/api/timeline/reminders",
  // Public so the browser can POST CSP violation reports without a session.
  "/api/csp-report",
  // Internal cross-product reads (bearer-auth via PARTNER_STATS_SECRET).
  // Not Clerk-protected because the calling service has no Clerk session.
  "/api/internal/(.*)",
  "/sitemap.xml",
  "/robots.txt",
  "/sign-in(.*)",
  "/sign-up(.*)",
  // The venue console's own door. An invitation opens for anyone who holds it
  // and is used only by the proved address it was made for.
  "/venue/sign-in(.*)",
  "/venue/join/(.*)",
  // Answers for itself with a 401, so the console's requests are never sent
  // to a sign-in page in place of an answer (`src/server/venue-console/session.ts`).
  "/api/venue/(.*)",
]);

const clerkConfigured = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
    process.env.CLERK_SECRET_KEY,
);

const productionProxy = clerkMiddleware(async (auth, req) => {
  // Demo/Review: every page is publicly reachable. Auth resolves to the synthetic
  // demo user bound to in-memory seed data (lib/access-mode.ts,
  // server/demo/tasks-demo.ts). Flip SIGNAL_ACCESS_MODE back to production to
  // restore this exact gate.
  if (isDemoMode()) return signedInPage(req);

  if (!clerkConfigured) {
    // Fail CLOSED in production. A prod deploy missing Clerk keys must
    // not silently serve the app unauthenticated (the proxy is the edge
    // backstop; getCurrentUser() already throws server-side). Locally we
    // still pass through so dev runs before keys are provisioned.
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("Authentication is not configured.", {
        status: 503,
      });
    }
    return signedInPage(req); // dev pass-through
  }

  // Layer 2, the M-route answer uses the REAL session (userId), so a stale
  // __session cookie no longer bounces a signed-out visitor into the /app
  // sign-in wall. Genuine sessions still land in the workspace.
  const { userId } = await auth();
  const root = productRoot(req, Boolean(userId)) ?? marketingToApp(req, Boolean(userId));
  if (root) return root;

  // A wedding can have any name, "Sign in" among them, so its address is asked
  // about before the list of open ones is.
  if (isSignedInPath(req.nextUrl.pathname) || !isPublicRoute(req)) {
    // Explicit unauthenticatedUrl sends signed-out App visitors through
    // sign-in with only a validated local return route, rather than losing
    // their Project/Task selection or falling through to a 404 / 401.
    // Survives env-var drift (the Clerk SDK otherwise uses
    // NEXT_PUBLIC_CLERK_SIGN_IN_URL, which can be unset in deploys).
    await auth.protect({
      unauthenticatedUrl: new URL(
        isVenuePath(req.nextUrl.pathname) ? VENUE_SIGN_IN : signInUrlForAppReturn(req.nextUrl.pathname + req.nextUrl.search), req.url,
      ).toString(),
    });
  }

  // Past the gate. `auth.protect()` never falls through for a signed-out
  // visitor, so this cannot mark or forward an address nobody checked.
  return signedInPage(req);
}, {
  // Clerk's dashboard allowlist mirrors the two production origins. A marked
  // local recipient proof may append localhost; the isolated sprint preview
  // may append only its nominated alias after five-store and auth guards.
  authorizedParties: clerkAuthorizedParties(process.env),
});

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  const moved = olderHostRedirect(req);
  if (moved) return moved;
  if (isBareArtifactPath(req.nextUrl.pathname)) {
    const response = bareChromeResponse(req);
    for (const [key, value] of Object.entries(BARE_ARTIFACT_RESPONSE_HEADERS)) {
      response.headers.set(key, value);
    }
    return response;
  }
  if (isDemoMode()) return signedInPage(req) ?? NextResponse.next();
  if (!clerkConfigured) {
    // Do not invoke Clerk without credentials. A genuine production
    // deployment fails closed; classified previews and local development may
    // continue only through their non-production, seed-data access posture.
    if (isProductionMode()) {
      return new NextResponse("Authentication is not configured.", {
        status: 503,
      });
    }
    return signedInPage(req) ?? NextResponse.next();
  }
  // A shared board is public, and its address is its key. When Clerk wants a
  // fresher session it redirects a page load through its own host, with that
  // address attached. It only redirects page loads, so on a shared board we
  // tell it this isn't one. A live session is still recognised, and a lapsed
  // one renewed where Clerk can do that without a redirect. Anyone else counts
  // as signed out, and still sees the board.
  if (req.nextUrl.pathname.startsWith("/share/")) {
    req.headers.set("sec-fetch-dest", "empty");
  }
  return withProxyTiming(req, () => productionProxy(req, event));
}

export const config = {
  // Scope Clerk to routes that actually need auth. Unknown paths fall
  // through to Next.js so branded 404 renders instead of a sign-in redirect.
  // M routes (/, /features, /pricing, /changelog) are included so the
  // Layer 2 redirect runs for authed visitors hitting the marketing surface.
  // A shared board needs no session, but it asks whether its viewer is a
  // member, and Clerk can only answer on a path listed here.
  matcher: [
    "/",
    // A wedding's pages: its name and six characters, or a full project ID.
    // The two folders left out have the same shape (wedding-address.ts).
    "/:wedding((?!(?:share-target|review-states)(?:/|$))[^/]+-[A-Za-z0-9]{6})/:path*",
    "/:wedding(ws-[A-Za-z0-9_-]+|demo-ws)/:path*",
    // The same pages with no wedding in front (`BARE_PAGE_WORDS`), and the old ones.
    "/:page(tasks|timeline|guests|money|seating|run-sheet|projects|files|analytics|overview|summary|my-tasks|archived|import|tools|automations|print)/:path*",
    "/app/:path*",
    "/s/:path*",
    "/share/:token",
    "/the-wedding",
    "/api/:path*",
    "/sign-in/:path*",
    "/sign-up/:path*",
    "/welcome/:path*",
    "/redeem/:path*",
    "/invite/:path*",
    "/settings/:path*",
    "/venue/:path*",
  ],
};
