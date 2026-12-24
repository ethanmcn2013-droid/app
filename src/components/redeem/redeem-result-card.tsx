"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";
import type { RedeemResult } from "@/server/actions/comp";
import { WEDDING_NAME, WeddingNameField } from "@/components/welcome/wedding-name-field";
import { useWaitingRouter } from "@/lib/connection/navigation-wait";
import { PRODUCT_APP_PATHS } from "@/lib/product-urls";
import { weddingUrl, type WeddingRef } from "@/lib/projects/wedding-address";
import { saveThenOpen } from "@/lib/wedding/name-answer";
import { nameWeddingAction } from "@/server/actions/name-wedding";
import { formatRedeemExpiryDate } from "./redeem-expiry-date";
import { REDEEM_FAILURE_COPY, REDEEM_TIER_LABELS } from "./redeem-copy";

const OPEN_BUTTON =
  "mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[13.5px] font-medium text-white shadow-[0_8px_24px_-8px_rgba(20,21,26,0.4)] transition-transform hover:-translate-y-px";

function OpenArrow() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M13 5l7 7-7 7" />
    </svg>
  );
}

/** Asked once, while nobody has named the wedding. It never stands between the couple and their gift. */
function NameYourWedding({ wedding, page, firstName }: { wedding: WeddingRef; page: string; firstName: string | null }) {
  const router = useWaitingRouter();
  const [state, setState] = useState<"asking" | "opening" | "failed">("asking");
  // Two presses can arrive before the first is drawn.
  const busy = useRef(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    const typed = String(new FormData(event.currentTarget).get(WEDDING_NAME) ?? "");
    setState("opening");
    await saveThenOpen({
      typed,
      firstName,
      save: (name) => nameWeddingAction(wedding.id, name),
      open: (name) => router.push(weddingUrl({ id: wedding.id, name: name ?? wedding.name }, page)),
      failed: () => {
        busy.current = false;
        setState("failed");
      },
    });
  };

  return (
    <form onSubmit={submit} className="mt-6">
      <WeddingNameField firstName={firstName} failed={state === "failed"} focus />
      <button type="submit" aria-disabled={state === "opening" || undefined} className={OPEN_BUTTON}>
        {state === "opening" ? "Opening…" : state === "failed" ? "Try again" : "Open your wedding"}
        {state === "asking" ? <OpenArrow /> : null}
      </button>
      {state === "failed" ? (
        <Link
          href={weddingUrl(wedding, page)}
          className="mx-auto mt-2 flex min-h-[44px] w-fit items-center px-4 text-[13.5px] font-medium text-ink underline underline-offset-4"
        >
          Open your wedding
        </Link>
      ) : null}
    </form>
  );
}

export function RedeemResultCard({
  code,
  result,
}: {
  code: string;
  result: RedeemResult;
}) {
  if (result.ok) {
    // D-009 point 3 and D-021: no couple-facing surface may say "for life",
    // "forever" or "in perpetuity". When there is no end date the sentence
    // drops the clause rather than inventing an unconditional promise.
    const expiresLabel = result.expiresAt
      ? formatRedeemExpiryDate(result.expiresAt)
      : null;
    // Venue-edition success: deep-link past /welcome direct to the
    // board with the sponsor banner. The template + workspace flag
    // are already applied server-side in redeemCompCodeAction.
    // Non-venue success falls back to /welcome (picker flow).
    const wedding = result.projectId ? { id: result.projectId, name: result.projectName } : null;
    const page = result.sponsorSlug
      ? `${PRODUCT_APP_PATHS.tasks}?welcome=venue&v=${encodeURIComponent(result.sponsorSlug)}`
      : "/welcome";
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[480px] rounded-2xl border border-aud-wedding/20 bg-aud-wedding/5 p-7 text-center shadow-[0_24px_60px_-30px_rgba(190,24,93,0.28)]"
      >
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-aud-wedding text-white shadow-[0_8px_20px_-8px_rgba(190,24,93,0.5)]">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <div className="mt-3 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-aud-wedding">
          Redeemed
        </div>
        <h1 className="mt-1.5 text-balance text-[24px] font-semibold leading-snug tracking-[-0.01em] text-ink">
          You&rsquo;re on{" "}
          <span className="text-aud-wedding">
            {REDEEM_TIER_LABELS[result.tier]}
          </span>
          {expiresLabel ? ` until ${expiresLabel}` : ""}.
        </h1>
        {result.notes ? (
          <p className="mx-auto mt-3 max-w-[40ch] text-[12.5px] leading-[1.5] text-ink-soft">
            {result.notes}
          </p>
        ) : null}
        <div className="mt-2 font-mono text-[10.5px] tabular-nums text-ink-soft">
          {code}
        </div>
        {wedding && result.askName ? (
          <NameYourWedding wedding={wedding} page={page} firstName={result.askName.firstName} />
        ) : (
          <Link href={weddingUrl(wedding, page)} className={OPEN_BUTTON}>
            {result.tier === "wedding" ? "Open your wedding" : "Open the workspace"}
            <OpenArrow />
          </Link>
        )}
      </motion.div>
    );
  }

  const copy = REDEEM_FAILURE_COPY[result.reason];
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="w-full max-w-[480px] rounded-2xl border border-line-soft bg-bg-elevated p-7 text-center shadow-[0_24px_60px_-30px_rgba(20,21,26,0.18)]"
    >
      <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-bg-sunken text-ink-quiet">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <div className="mt-3 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-ink-quiet">
        Couldn&rsquo;t redeem
      </div>
      <h1 className="mt-1.5 text-balance text-[20px] font-semibold leading-snug tracking-[-0.01em] text-ink">
        {copy.headline}
      </h1>
      <p className="mx-auto mt-3 max-w-[40ch] text-[13px] leading-[1.55] text-ink-soft">
        {copy.body}
      </p>
      <div className="mt-3 font-mono text-[10.5px] tabular-nums text-ink-quiet">
        {code}
      </div>
      <p className="mt-4 text-[12.5px] leading-[1.55] text-ink-soft">
        <a
          href="mailto:hello@signalstudio.ie?subject=Access%20code%20help"
          className="font-medium underline underline-offset-4"
        >
          Email Signal Studio
        </a>
        . Tell us which account you used and what happened. Keep your original
        invitation ready.
      </p>
      <Link
        href={PRODUCT_APP_PATHS.tasks}
        className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-[12.5px] font-medium text-ink-soft transition-colors hover:border-ink-soft/30 hover:text-ink"
      >
        Back to Tasks
      </Link>
    </motion.div>
  );
}
