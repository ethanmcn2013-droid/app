"use client";

import { useLayoutEffect, useState } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { isBareArtifactPath } from "@/lib/bare-artifact-path";
import {
  carriesSecretAddress,
  carriesWeddingAddress,
  isAnalyticsExcludedPath,
} from "@/lib/public-analytics-boundary";

/**
 * Google Analytics 4 measurement ID for the Signal Studio web properties.
 * Single place to change it; imported by the root layout via <GoogleTag />.
 */
export const GA_MEASUREMENT_ID = "G-YHBS152PJK";

/** What Google's script reads before it sends anything. True is off. */
const OFF_SWITCH = `ga-disable-${GA_MEASUREMENT_ID}`;

/**
 * Makes that switch answer from the address itself. The script hears of a new
 * address the moment it changes, which is before any effect could turn it off.
 * Once off, it stays off until the next page load: the script reports the
 * address before, too.
 */
function fitOffSwitch() {
  if (Object.hasOwn(window, OFF_SWITCH)) return;
  let off = false;
  Object.defineProperty(window, OFF_SWITCH, {
    get: () => (off ||= carriesWeddingAddress(window.location.pathname)),
    set: (value: boolean) => { off = value; },
  });
}

/**
 * The Google tag (gtag.js), rendered once in the root layout so it lands on
 * every page. Production only: preview and local builds must not pollute the
 * analytics property. CSP hosts are allow-listed in next.config.
 *
 * No consent gate on the marketing surfaces yet. If a cookie-consent banner is
 * added, switch to Consent Mode v2 (default `denied`) here.
 *
 * The couple-facing public routes are excluded unconditionally and are not
 * waiting on a consent gate: R-032, decided as Option A in D-033. See
 * `@/lib/public-analytics-boundary`. Deleting that check is caught by
 * `src/server/public-surface-analytics-contract.test.mjs`.
 *
 * It doesn't run on a wedding's pages either. The couple's names are in the
 * address and in the page's title, and the tag sends both by itself, on every
 * move. Sending it a cleaned address isn't enough: it also reads forms and the
 * names of downloaded files.
 */
export function GoogleTag({ enabled }: { enabled: boolean }) {
  const pathname = usePathname() ?? "";
  const query = useSearchParams().toString();
  // Settled once per page load. The tag reports the address and the one before
  // it, and once running it can't be taken back: Clerk goes from sign-in to an
  // invite without a page load, and so does the Back button.
  const [privateAddress] = useState(() => {
    const addresses = typeof window === "undefined" ? [`${pathname}?${query}`] : [window.location.href, document.referrer];
    return carriesSecretAddress(...addresses) || carriesWeddingAddress(...addresses);
  });
  // Someone who signs in goes to their wedding without a page load, so the tag
  // may be running already.
  const onWedding = carriesWeddingAddress(pathname);
  useLayoutEffect(() => {
    fitOffSwitch();
    if (onWedding) Object.assign(window, { [OFF_SWITCH]: true });
  }, [onWedding]);
  if (isAnalyticsExcludedPath(pathname)) return null;
  if (privateAddress || onWedding) return null;
  if (!enabled || isBareArtifactPath(pathname)) return null;
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-tag-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_MEASUREMENT_ID}');`}
      </Script>
    </>
  );
}
