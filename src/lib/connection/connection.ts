"use client";

/**
 * The browser's one connection store, and the hooks that read it.
 * See connection-store.ts for what it owns and why it is not a sync layer.
 */
import { useEffect, useSyncExternalStore } from "react";
import { createConnectionStore, type ConnectionStore } from "./connection-store";
import { INITIAL_SNAPSHOT, isStale, savedHead, type ConnectionHint, type ConnectionSnapshot } from "./connection-model";

let singleton: ConnectionStore | null = null;

function hint(): ConnectionHint | null {
  const nav = navigator as Navigator & { connection?: ConnectionHint };
  return nav.connection ?? null;
}

/** The store, created on first use in the browser and bound to its events once. */
export function connection(): ConnectionStore {
  if (singleton) return singleton;
  singleton = createConnectionStore({
    now: () => Date.now(),
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: (id) => window.clearTimeout(id as number),
    hint,
  });
  const store = singleton;
  window.addEventListener("online", () => store.setOnline(true));
  window.addEventListener("offline", () => store.setOnline(false));
  // The page's data arrived with the page; the tasks provider moves this on
  // each time a fresh snapshot lands.
  store.markSaved();
  if (navigator.onLine === false) store.setOnline(false);
  return store;
}

const SERVER_SNAPSHOT: ConnectionSnapshot = INITIAL_SNAPSHOT;

export function useConnection(): ConnectionSnapshot {
  return useSyncExternalStore(
    (l) => connection().subscribe(l),
    () => connection().getSnapshot(),
    () => SERVER_SNAPSHOT,
  );
}

/** True while this task has a change kept here, waiting to send. */
export function useKept(id: string): boolean {
  return useSyncExternalStore(
    (l) => connection().subscribe(l),
    () => connection().isKept(id),
    () => false,
  );
}

/** Marks a visible wait for as long as the calling component is mounted. */
export function useVisibleWait(active = true) {
  useEffect(() => {
    if (!active) return;
    return connection().beginWait();
  }, [active]);
}

/** Device is offline right now (read at call time, for event handlers). */
export const isOfflineNow = () => typeof navigator !== "undefined" && navigator.onLine === false;

/**
 * A saved copy's list head ("Tasks, as saved 17:40 yesterday") while the copy
 * on screen is not today's answer, or null while it is.
 */
export function useSavedHead(head: string): string | null {
  const snap = useConnection();
  if (!isStale(snap) || snap.savedAt === null || snap.staleAt === null) return null;
  return savedHead(head, snap.savedAt, snap.staleAt);
}
