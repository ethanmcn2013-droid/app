"use client";

import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { GuestTimelineServices } from "../../lib/master3-calendar";
import { TimelineFollow, TimelineFollowAction } from "../../components/artifact/timeline-follow";
import { M4Brand, M4Timeline } from "@/modules/timeline/components/m4/m4-timeline";
import type { M4Options } from "@/modules/timeline/components/m4/m4-model";
import { guestPhotos, type M4Photo } from "@/modules/timeline/components/m4/m4-photo-model";
import { followerPhotoUrl, guestPhotoUrl } from "@/modules/timeline/lib/date-photo";
import styles from "@/modules/timeline/components/m4/m4.module.css";
import { PRODUCT_MARKETING_URLS } from "@/lib/product-urls";
import { QualifiedViewTracker } from "./qualified-view-tracker";

/**
 * The page a guest opens from a share link: Master 4's guest view, the same
 * component the owner's in-app Preview renders, so the two cannot drift.
 *
 * The shared-link shell owns the browser-only behaviours that must never leak
 * into the reusable page: sharing the current bearer URL, the real Follow
 * along signup, and recording a qualified viewer session. The owner's Preview
 * renders M4Timeline directly, so it cannot increment the public counter.
 *
 * Sharing prefers the platform share sheet, the verb guests expect on the
 * phones this page lives on, and falls back to the clipboard. A dismissed
 * sheet is a decision, not a failure.
 */
type TimelineShareOutcome = "shared" | "copied" | "dismissed";

async function shareCurrentUrl(label: string, given?: string): Promise<TimelineShareOutcome> {
  const current = new URL(given ?? window.location.href);
  if (!given) current.search = "";
  current.hash = "";
  const url = current.href;
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: label, url });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "dismissed";
      }
      // Share sheet unavailable after all (permissions, embedded webview):
      // fall through to the clipboard.
    }
  }
  await navigator.clipboard.writeText(url);
  return "copied";
}

function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <path d="M12 3v12" /><path d="M7.5 7.5L12 3l4.5 4.5" /><path d="M8 11H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 18 11h-2" />
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/**
 * Master 4's "Share this timeline" for guests: the share sheet, else copy. `url` is shared in place of this page's own
 * (the showcase, which is not a page to pass on). `scripted` says a script is the one pressing (the showcase again):
 * then it shows what a copy shows, and nothing is shared and nothing is written to the clipboard.
 */
export function GuestShare({ label, url, scripted }: { label: string; url?: string; scripted?: () => boolean }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const [busy, setBusy] = useState(false);
  async function share() {
    if (busy) return;
    setBusy(true);
    try {
      const outcome = scripted?.() ? "copied" : await shareCurrentUrl(label, url);
      if (outcome === "copied") {
        setState("copied");
        window.setTimeout(() => setState("idle"), 5000);
      }
    } catch {
      setState("failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className={styles.btnOutline} data-m4-share="" onClick={() => void share()} aria-busy={busy || undefined}>
        {state === "copied" ? <CheckIcon /> : <ShareIcon />}
        <span>{state === "copied" ? "Link copied" : <>Share<span className={styles.long}> this timeline</span></>}</span>
      </button>
      <span className={styles.sr} role="status" aria-live="polite">
        {state === "copied" ? "Link copied." : state === "failed" ? "Couldn’t copy the link. Copy it from the address bar." : ""}
      </span>
    </>
  );
}

// The origin cannot change within this document. The server snapshot keeps
// hydration deterministic without an effect that immediately schedules a render.
const subscribeOrigin = () => () => {};
const getBrowserOrigin = () => window.location.origin;
const getServerOrigin = () => undefined;

export function SharedTimelineArtifact({ timeline, shareToken, services, subscriber, photoFiles }: {
  timeline: AudienceTimelineDto;
  shareToken?: string;
  services?: GuestTimelineServices | null;
  subscriber?: { emailHint: string; unsubscribeProof: string; viewProof: string };
  /** Review only: its photos are files that come with the app, each date's in order. */
  photoFiles?: Readonly<Record<string, readonly M4Photo[]>>;
}) {
  const origin = useSyncExternalStore<string | undefined>(subscribeOrigin, getBrowserOrigin, getServerOrigin);
  // A signed subscriber URL is a personal capability and is never shareable.
  const shareUrl = shareToken && origin
    ? new URL(`/s/${encodeURIComponent(shareToken)}`, origin).href : undefined;
  // A school year subscribes to the page's own feed, so changed dates reach guests.
  const feedHref = shareToken ? services?.calendar?.feedHref ?? null : null;
  const feedUrl = feedHref && origin ? new URL(feedHref, origin).href.replace(/^https?:/, "webcal:") : null;
  const viewProof = subscriber?.viewProof;
  const photos = useMemo(
    () => photoFiles ?? (shareToken
      ? guestPhotos(timeline, (id, photo, size) => guestPhotoUrl(shareToken, id, photo, size))
      : viewProof ? guestPhotos(timeline, (id, photo, size) => followerPhotoUrl(viewProof, id, photo, size)) : {}),
    [photoFiles, shareToken, timeline, viewProof],
  );
  const options = useMemo<M4Options>(() => ({ viewer: "guest", shareUrl: shareUrl ?? null, feedUrl, photos }), [shareUrl, feedUrl, photos]);
  const renderFollow = shareToken
    ? () => <TimelineFollow variant="m4" shareToken={shareToken} timeline={timeline} />
    : subscriber
      ? () => (
        <TimelineFollowAction variant="m4" inline timeline={timeline}
          endpoint="/api/timeline/share/subscriber/unsubscribe"
          undoEndpoint="/api/timeline/share/subscriber/undo"
          proof={subscriber.unsubscribeProof}
          label={`Following with ${subscriber.emailHint}`} actionLabel="Unfollow" />
      )
      : undefined;
  return (
    <>
      <M4Timeline
        dto={timeline}
        options={options}
        viewSwitch={<M4Brand />}
        shareControl={shareToken ? <GuestShare label={timeline.label} /> : null}
        renderFollow={renderFollow}
        icsHref={services?.calendar?.icsHref ?? null}
        footerHref={`${PRODUCT_MARKETING_URLS.timeline}?src=shared-timeline`}
      />
      {shareToken ? <QualifiedViewTracker publicationId={timeline.publicationId} mode="shared" /> : null}
    </>
  );
}
