"use client";

import { useState } from "react";
import Link from "next/link";
import { DeadEnd, deadEndButton } from "@/components/system/dead-end";
import { CopyReference, CurrentAddress, HappenedAt } from "@/components/system/dead-end-parts";
import { errorReference } from "@/lib/error-reference";
import { useWeddingUrl } from "@/components/app/use-wedding-url";

/**
 * Error boundary for the signed-in pages. It stays inside the app:
 * the shell and the sidebar are still there, and a piece of the mark is
 * down. The failure goes to Sentry; Try again re-fetches the segment.
 */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const to = useWeddingUrl();
  // Reported once, as the boundary mounts; the reference is what support can look up.
  const [eventId] = useState(() => errorReference(error));
  const digest = (error instanceof Error ? (error as Error & { digest?: string }).digest : undefined)
    ?? (eventId ? eventId.slice(0, 8).toUpperCase() : undefined);

  return (
    <DeadEnd
      inApp
      kicker="Our fault"
      headline={["Something broke", "on our side."]}
      lead="We have been told about it, and trying again usually works."
      safe="Everything you saved is safe."
      mark="broke"
      actions={
        <>
          <button type="button" className={deadEndButton} onClick={() => retry()}>Try again</button>
          <Link className={deadEndButton} data-ghost="" href={to("/")}>Go home</Link>
        </>
      }
      facts={[
        { label: "You were on", value: <CurrentAddress fallback="This page" /> },
        { label: "When", value: <HappenedAt /> },
        ...(digest ? [{ label: "Reference", value: digest, action: <CopyReference value={digest} /> }] : []),
      ]}
      footLeft="Something broke"
    />
  );
}
