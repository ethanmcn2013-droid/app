"use client";

/**
 * The lockup holds the state; one line at the top of the page names it.
 *
 * LockupMark replaces the sidebar's static ring and dot. ConnectionLine sits
 * in the top bar: empty while all is well, and one quiet line when the
 * device is offline, changes are sending, or a wait has been held. "Try
 * again" is the only verb it carries.
 */
import { useEffect, useRef, useState } from "react";
import { announce, markFor, statusLine } from "@/lib/connection/connection-model";
import { useConnection } from "@/lib/connection/connection";
import { StateMark } from "./state-mark";
import styles from "./connection-status.module.css";

/** Every visible wait listens for this to try again now. */
export const RETRY_WAIT_EVENT = "signal:retry-wait";

export function LockupMark() {
  const snap = useConnection();
  return <StateMark state={markFor(snap)} size="small" />;
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

export function ConnectionLine() {
  const snap = useConnection();
  const now = useNow(snap.backAt !== null);
  const line = statusLine(snap, now);
  const said = useRef("");
  const [spoken, setSpoken] = useState("");
  const words = announce(line);
  useEffect(() => {
    if (!words || words === said.current) return;
    said.current = words;
    setSpoken(words);
  }, [words]);

  return (
    <>
      <p className={styles.line} data-connection-line="" data-on={line ? "" : undefined}>
        {line ? (
          <span key={line.title + (line.detail ?? "")} className={styles.arrive}>
            <b>{line.title}</b>
            {line.detail ? <span><span className={styles.dot}> · </span>{line.detail}</span> : null}
          </span>
        ) : null}
        {line?.retry ? (
          <button type="button" className={styles.link} onClick={() => window.dispatchEvent(new Event(RETRY_WAIT_EVENT))}>
            Try again
          </button>
        ) : null}
      </p>
      <span className={styles.sr} role="status" aria-live="polite">{spoken}</span>
    </>
  );
}
