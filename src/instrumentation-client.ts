/**
 * Client-side Sentry init. Next 16 picks this up automatically when
 * placed at `src/instrumentation-client.ts`.
 *
 * Error capture starts immediately; event scrubbing loads before sending.
 */
import * as Sentry from "@sentry/nextjs";
import {
  carriesSecretAddress,
  isAnalyticsExcludedPath,
  keepsErrorReports,
} from "@/lib/public-analytics-boundary";

// R-032 / D-033 Option A says NO third-party analytics on any couple-facing
// public surface. Sentry is a third party, and this file previously excluded
// only `/s`, so `/p`, `/share` and `/embed` still initialised it — which meant
// removing GA4 did not satisfy the ratified sentence.
//
// This now uses the SAME boundary as GA4 rather than its own list. Two lists
// drift; one cannot. If another public route is added later it is excluded
// from both by construction.
//
// Note this suppresses transactions as well as errors. `beforeSend` only sees
// error events, so a route excluded here would otherwise still have sent its
// transaction URL — and on these surfaces the URL is the disclosure.
//
// A sign-in that carries an invite or a gift code is held back too. Clerk goes
// from there to the invite without a page load, and this runs once per load.
//
// An invoice is the exception; `keepsErrorReports` says why.
const errorsOnly =
  typeof window !== "undefined" && keepsErrorReports(window.location.pathname);
const isExcludedSurface =
  typeof window !== "undefined" &&
  !errorsOnly &&
  (isAnalyticsExcludedPath(window.location.pathname) ||
    carriesSecretAddress(window.location.href, document.referrer));

if (process.env.NEXT_PUBLIC_SENTRY_DSN && !isExcludedSurface) {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? "development",
    // Unset means no timings at all.
    tracesSampleRate: errorsOnly ? undefined : 0.1,
    sendDefaultPii: false,
    // The recursive scrubber is only needed for an error event, not every
    // page load. Sentry awaits beforeSend, so no event bypasses redaction.
    async beforeSend(event, hint) {
      try {
        const { scrubEvent } = await import("@/lib/sentry-scrub");
        return scrubEvent(event, hint);
      } catch {
        // A blocked chunk must drop the event, never send it unscrubbed or
        // expose its payload in a new logging failure.
        return null;
      }
    },
  });
}
