"use client";

import { useState } from "react";
import { CrashDeadEnd } from "@/components/system/crash-dead-end";
import { errorReference } from "@/lib/error-reference";

/**
 * The last boundary: the root layout itself failed, so this page brings its
 * own html and body. It is plain on purpose: nothing moves, and Reload is
 * the one action. The reference can be copied for a support message.
 */
export default function GlobalError({ error }: { error: unknown; retry: () => void }) {
  // Reported once, as the boundary mounts; the reference is what support can look up.
  const [eventId] = useState(() => errorReference(error));
  const digest = (error instanceof Error ? (error as Error & { digest?: string }).digest : undefined)
    ?? (eventId ? eventId.slice(0, 8).toUpperCase() : undefined);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#0f0f10" }}>
        <CrashDeadEnd reference={digest} />
      </body>
    </html>
  );
}
