"use client";

import { useState } from "react";
import * as Sentry from "@sentry/nextjs";
import { DeadEnd, deadEndButton } from "@/components/system/dead-end";
import { CopyReference, HappenedAt } from "@/components/system/dead-end-parts";

/**
 * The last boundary: the root layout itself failed, so this page brings its
 * own html and body. It is plain on purpose: nothing moves, and Reload is
 * the one action. The reference can be copied for a support message.
 */
export default function GlobalError({ error }: { error: unknown; retry: () => void }) {
  // Reported once, as the boundary mounts; the reference is what support can look up.
  const [eventId] = useState(() => Sentry.captureException(error));
  const digest = (error instanceof Error ? (error as Error & { digest?: string }).digest : undefined)
    ?? (eventId ? eventId.slice(0, 8).toUpperCase() : undefined);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#0f0f10" }}>
        <DeadEnd
          motion={false}
          kicker="Stopped"
          headline={["Signal Studio", "has stopped."]}
          lead="Reloading usually fixes it."
          safe="Everything you saved is safe."
          mark="sunk"
          actions={
            <button type="button" className={deadEndButton} onClick={() => window.location.reload()}>Reload</button>
          }
          facts={[
            { label: "When", value: <HappenedAt /> },
            ...(digest ? [{ label: "Reference", value: digest, action: <CopyReference value={digest} /> }] : []),
          ]}
          footLeft="app.signalstudio.ie"
        />
      </body>
    </html>
  );
}
