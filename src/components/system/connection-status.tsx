"use client";

/**
 * The lockup holds the state; one line at the top of the page names it.
 *
 * LockupMark replaces the sidebar's static ring and dot. ConnectionLine sits
 * in the top bar: empty while all is well, and one quiet line when the
 * device is offline, changes are sending, or a wait has been held. "Try
 * again" is the only verb it carries. Over the wedding tools it leaves the
 * connection to them.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { announce, lockupMark, markFor, statusLine, type MarkState } from "@/lib/connection/connection-model";
import { useConnection } from "@/lib/connection/connection";
import { useToolsHere } from "@/components/app/wedding/tools/shown-page";
import { StateMark } from "./state-mark";
import styles from "./connection-status.module.css";

/** Every visible wait listens for this to try again now. */
export const RETRY_WAIT_EVENT = "signal:retry-wait";

// An in-app dead end (broke, not found) holds the lockup in its form while it is shown.
let held: MarkState | null = null;
const holdListeners = new Set<() => void>();
const subscribeHold = (listener: () => void) => {
  holdListeners.add(listener);
  return () => holdListeners.delete(listener);
};
const setHeld = (state: MarkState | null) => {
  held = state;
  holdListeners.forEach((l) => l());
};

/** Mounted by an in-app dead end: the sidebar lockup takes its form until it goes. */
export function HoldLockup({ state }: { state: MarkState }) {
  useEffect(() => {
    setHeld(state);
    return () => setHeld(null);
  }, [state]);
  return null;
}

/**
 * On a phone the sidebar is away, so while an in-app dead end holds the
 * lockup the top bar carries it: the ring and dot plus "Signal Studio".
 */
export function TopbarLockup() {
  const hold = useSyncExternalStore(subscribeHold, () => held, () => null);
  if (!hold) return null;
  return (
    <span className={styles.lockup} data-topbar-lockup="">
      <span className={styles.lockupMark} aria-hidden="true"><LockupMark /></span>
      Signal Studio
    </span>
  );
}

export function LockupMark() {
  const snap = useConnection();
  const hold = useSyncExternalStore(subscribeHold, () => held, () => null);
  return <StateMark state={lockupMark(markFor(snap), hold)} size="small" />;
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
  const tools = useToolsHere();
  const line = statusLine(snap, now, { tools });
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
