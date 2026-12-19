"use client";

/**
 * PendingWait: mounted inside a loading boundary, it tells the connection
 * store a visible wait is running, so the sidebar lockup draws and the top
 * bar can name a held wait. Once held (15 s), it asks the server again
 * every 30 s, and at once when "Try again" is pressed. Renders only a
 * polite status for assistive tech; the ghost rows and the mark are the
 * visible wait.
 */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { RETRY_EVERY_MS } from "@/lib/connection/connection-model";
import { connection, useConnection, useVisibleWait } from "@/lib/connection/connection";
import { RETRY_WAIT_EVENT } from "./connection-status";

export function PendingWait({ label }: { label: string }) {
  useVisibleWait();
  const router = useRouter();
  const { wait, online } = useConnection();

  useEffect(() => {
    const retry = () => {
      if (navigator.onLine === false) return;
      router.refresh();
    };
    window.addEventListener(RETRY_WAIT_EVENT, retry);
    let id: number | undefined;
    if (wait === "stalled" && online) id = window.setInterval(retry, RETRY_EVERY_MS);
    return () => {
      window.removeEventListener(RETRY_WAIT_EVENT, retry);
      if (id !== undefined) window.clearInterval(id);
    };
  }, [router, wait, online]);

  // Make sure the store is bound to the browser's events from the first frame.
  useEffect(() => { connection(); }, []);

  return (
    <span className="sr-only" role="status" aria-live="polite">
      {wait === "still" ? `Still ${label.toLowerCase()}.` : label}
    </span>
  );
}
