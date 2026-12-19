/**
 * The connection store: one small external store for the whole app shell.
 *
 * It owns three facts and nothing else:
 *   - whether this device is online, from the browser's own events;
 *   - which changes were made here while offline and are kept until they send;
 *   - how long the slowest visible wait has run.
 *
 * It is not a second sync layer. Real task changes stay in the tasks
 * provider's own pending queue (lib/tasks/tasks-context.tsx), which holds its
 * pump while offline and reports each kept change back here when it lands.
 * Demo mode never writes anywhere, so its kept changes are released here, one
 * step at a time, when the connection returns.
 */
import {
  INITIAL_SNAPSHOT,
  SHOW_WAIT_AFTER_MS,
  STALL_AFTER_MS,
  STILL_AFTER_MS,
  slowCause,
  waitPhase,
  type ConnectionHint,
  type ConnectionSnapshot,
} from "./connection-model";

type Clock = {
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
  hint?: () => ConnectionHint | null | undefined;
};

/** A kept change from demo mode is released by the store itself, 260 ms apart. */
export const DEMO_SEND_STEP_MS = 260;

export function createConnectionStore(clock: Clock) {
  let snap: ConnectionSnapshot = { ...INITIAL_SNAPSHOT };
  const listeners = new Set<() => void>();
  /** id -> true when the store releases it itself (demo), false when a real send will. */
  const kept = new Map<string, boolean>();
  const waits = new Map<number, number>();
  let waitSeq = 0;
  let waitTimers: unknown[] = [];
  let sendTimer: unknown = null;
  let sentCount = 0;

  const emit = (patch: Partial<ConnectionSnapshot>) => {
    snap = { ...snap, ...patch };
    listeners.forEach((l) => l());
  };

  const phaseNow = () => {
    if (!waits.size) return "none" as const;
    const first = Math.min(...waits.values());
    return waitPhase(clock.now() - first);
  };

  const rescheduleWait = () => {
    waitTimers.forEach((t) => clock.clearTimeout(t));
    waitTimers = [];
    const phase = phaseNow();
    const patch: Partial<ConnectionSnapshot> = { wait: phase };
    if (phase === "stalled" && snap.wait !== "stalled") patch.cause = slowCause(clock.hint?.());
    patch.staleAt = staleAtFor(snap.online, phase);
    emit(patch);
    if (!waits.size) return;
    const elapsed = clock.now() - Math.min(...waits.values());
    for (const at of [SHOW_WAIT_AFTER_MS, STILL_AFTER_MS, STALL_AFTER_MS]) {
      if (at > elapsed) waitTimers.push(clock.setTimeout(rescheduleWait, at - elapsed));
    }
  };

  const staleAtFor = (online: boolean, phase: ConnectionSnapshot["wait"]) =>
    !online || phase === "stalled" ? snap.staleAt ?? clock.now() : null;

  const finishSending = () => {
    if (snap.sending > 0) return;
    if (sentCount) emit({ sent: { count: sentCount, at: clock.now() } });
    sentCount = 0;
  };

  const releaseDemoStep = () => {
    sendTimer = null;
    if (!snap.online) return;
    const next = [...kept.entries()].find(([, demo]) => demo);
    if (!next) return;
    store.release(next[0], true);
    if ([...kept.values()].some(Boolean)) sendTimer = clock.setTimeout(releaseDemoStep, DEMO_SEND_STEP_MS);
  };

  const store = {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snap,
    getServerSnapshot: () => INITIAL_SNAPSHOT,

    isKept: (id: string) => kept.has(id),

    setOnline(online: boolean) {
      if (online === snap.online) return;
      if (!online) {
        if (sendTimer) clock.clearTimeout(sendTimer);
        sendTimer = null;
        emit({ online: false, sending: 0, sent: null, backAt: null, staleAt: staleAtFor(false, snap.wait) });
        return;
      }
      const n = kept.size;
      sentCount = 0;
      emit({ online: true, kept: 0, sending: n, sent: null, backAt: n ? null : clock.now(), staleAt: snap.wait === "stalled" ? snap.staleAt : null });
      if ([...kept.values()].some(Boolean)) sendTimer = clock.setTimeout(releaseDemoStep, DEMO_SEND_STEP_MS);
    },

    /**
     * A change made while offline. Ticking the same task back takes it out of
     * the queue, so each task counts once.
     */
    keep(id: string, { demo = false }: { demo?: boolean } = {}) {
      if (kept.has(id)) kept.delete(id);
      else kept.set(id, demo);
      emit({ kept: snap.online ? snap.kept : kept.size, sent: null });
    },

    /** Any other change to a task made while offline: it counts once, and stays kept. */
    note(id: string, { demo = false }: { demo?: boolean } = {}) {
      if (kept.has(id)) return;
      kept.set(id, demo);
      emit({ kept: snap.online ? snap.kept : kept.size, sent: null });
    },

    /** A kept change reached us (ok) or was refused (not ok). */
    release(id: string, ok = true) {
      if (!kept.delete(id)) return;
      if (!snap.online) {
        emit({ kept: kept.size });
        return;
      }
      if (ok) sentCount += 1;
      emit({ sending: Math.max(0, snap.sending - 1) });
      finishSending();
    },

    /** A visible wait began. Returns the function that ends it. */
    beginWait() {
      const id = ++waitSeq;
      waits.set(id, clock.now());
      if (snap.sent) emit({ sent: null });
      rescheduleWait();
      return () => {
        if (!waits.delete(id)) return;
        rescheduleWait();
      };
    },

    /** The data on screen just came from the server. */
    markSaved(at = clock.now()) {
      emit({ savedAt: at });
    },
  };
  return store;
}

export type ConnectionStore = ReturnType<typeof createConnectionStore>;
