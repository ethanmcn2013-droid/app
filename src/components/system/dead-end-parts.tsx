"use client";

/** The client parts of a dead end: Copy, the address you were on, and the time it happened. */
import { useEffect, useState } from "react";
import { clock } from "@/lib/connection/connection-model";
import { deadEndLink } from "./dead-end";

export function CopyReference({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);
  return (
    <button
      type="button"
      className={deadEndLink}
      onClick={() => {
        void navigator.clipboard?.writeText(value).catch(() => {});
        setCopied(true);
      }}
    >
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}


/** The page's own address, read in the browser (not-found boundaries are not told it). */
export function CurrentAddress({ fallback }: { fallback: string }) {
  const [here, setHere] = useState<string | null>(null);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setHere(`${window.location.host}${window.location.pathname}`));
    return () => window.cancelAnimationFrame(id);
  }, []);
  return <>{here ?? fallback}</>;
}

/** When it happened, in the 24-hour clock: "10:39 today". */
export function HappenedAt() {
  const [at, setAt] = useState<string | null>(null);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setAt(`${clock(Date.now())} today`));
    return () => window.cancelAnimationFrame(id);
  }, []);
  return <>{at ?? "Just now"}</>;
}
