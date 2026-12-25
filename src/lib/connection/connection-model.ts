/**
 * The connection model: pure rules for waiting, offline and stale states.
 *
 * Spec: the loading-error v2 prototype (four review rounds, December 2026).
 * The lockup holds the state as a ring and a dot; one quiet line at the top
 * of the page names it; the stamp says only how fresh the data is. Nothing
 * here touches the DOM, so every rule is tested in node.
 */

/** The lockup's mark. Whole only when the page is. */
export type MarkState =
  | "whole"
  | "waiting"
  | "stalled"
  | "apart"
  | "notfound"
  | "broke"
  | "spent"
  | "unlit"
  | "sunk"
  | "barred";

/** How long a wait has run, in the phases the user can see. */
export type WaitPhase = "none" | "waiting" | "still" | "stalled";

/** Who a long wait is down to: Signal Studio, or the connection here. */
export type SlowCause = "ours" | "line";

/** Under 0.4 s nothing waits visibly. */
export const SHOW_WAIT_AFTER_MS = 400;
/** After 5 s the wait is said out loud once. */
export const STILL_AFTER_MS = 5000;
/** After 15 s the wait is held: the ring gives a little back and we retry. */
export const STALL_AFTER_MS = 15000;
/** A held wait tries again on its own this often. */
export const RETRY_EVERY_MS = 30000;
/** A wait that showed is shown for at least this long, so nothing twitches. */
export const MIN_SHOWN_WAIT_MS = 360;

export function waitPhase(elapsedMs: number): WaitPhase {
  if (!(elapsedMs >= SHOW_WAIT_AFTER_MS)) return "none";
  if (elapsedMs < STILL_AFTER_MS) return "waiting";
  if (elapsedMs < STALL_AFTER_MS) return "still";
  return "stalled";
}

/** The subset of the Network Information API we read, when a browser has it. */
export type ConnectionHint = {
  effectiveType?: string;
  rtt?: number;
  downlink?: number;
  saveData?: boolean;
};

/**
 * A long wait is the connection's when the browser reports a slow line, and
 * ours otherwise. Without a hint we do not blame the user's connection.
 */
export function slowCause(hint?: ConnectionHint | null): SlowCause {
  if (!hint) return "ours";
  if (hint.effectiveType === "slow-2g" || hint.effectiveType === "2g") return "line";
  if (typeof hint.rtt === "number" && hint.rtt >= 1000) return "line";
  if (typeof hint.downlink === "number" && hint.downlink > 0 && hint.downlink < 0.5) return "line";
  return "ours";
}

export type ConnectionSnapshot = {
  online: boolean;
  /** Changes made here and not yet sent. */
  kept: number;
  /** Changes on their way after a reconnect. */
  sending: number;
  /** The last batch that reached us after a reconnect. */
  sent: { count: number; at: number } | null;
  /** When "Back online" with nothing to send was said. */
  backAt: number | null;
  wait: WaitPhase;
  cause: SlowCause;
  /** When the data on screen last came from the server (epoch ms). */
  savedAt: number | null;
  /** When the copy on screen stopped being today's answer (offline or held). */
  staleAt: number | null;
};

export const INITIAL_SNAPSHOT: ConnectionSnapshot = {
  online: true,
  kept: 0,
  sending: 0,
  sent: null,
  backAt: null,
  wait: "none",
  cause: "ours",
  savedAt: null,
  staleAt: null,
};

export const changes = (n: number) => `${n} ${n === 1 ? "change" : "changes"}`;

const pad = (n: number) => String(n).padStart(2, "0");
/** 24-hour clock, the app's convention for times of day. */
export const clock = (at: number | Date) => {
  const d = typeof at === "number" ? new Date(at) : at;
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayKey = (d: Date) => d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate();

/** "today", "yesterday" or "12 Dec" (with a non-breaking space), in local time. */
export function dayWord(at: number, now: number): string {
  const a = new Date(at);
  const n = new Date(now);
  if (dayKey(a) === dayKey(n)) return "today";
  const y = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1);
  if (dayKey(a) === dayKey(y)) return "yesterday";
  return `${a.getDate()}\u00a0${MONTHS[a.getMonth()]}`;
}

/** The stamp says only how fresh the data is: "As of 10:38 today". */
export function freshStamp(savedAt: number | null, now: number): string | null {
  if (savedAt === null) return null;
  return `As of ${clock(savedAt)} ${dayWord(savedAt, now)}`;
}

/**
 * A list head over a saved copy: "Today, as saved 17:40 yesterday".
 * A copy saved today reads "Today, as saved 10:38".
 */
export function savedHead(head: string, savedAt: number, now: number): string {
  const day = dayWord(savedAt, now);
  return `${head}, as saved ${clock(savedAt)}${day === "today" ? "" : ` ${day}`}`;
}

/** The copy on screen is not today's answer: show its rows at rest. */
export function isStale(s: Pick<ConnectionSnapshot, "online" | "wait">): boolean {
  return !s.online || s.wait === "stalled";
}

export type StatusLine = {
  /** The state, in the line's first, heavier word group. */
  title: string;
  /** What it means, after a middle dot. */
  detail?: string;
  /** The only verb a status line carries. */
  retry?: boolean;
} | null;

/**
 * The one line at the top of the page. Offline outranks a wait, a reconnect
 * outranks both, and a short wait says nothing: the lockup does that.
 *
 * tools: the page is Guests, Money or Seating. They say themselves what is
 * saved and what waits for a connection, and on a phone this line pushes them
 * down and up again. So there it only speaks of another page that was asked
 * for and doesn't come, which they know nothing about.
 */
export function statusLine(s: ConnectionSnapshot, now: number, { tools = false }: { tools?: boolean } = {}): StatusLine {
  if (tools && s.wait !== "stalled") return null;
  if (!s.online) {
    return s.kept
      ? { title: "Offline", detail: `${changes(s.kept)} kept here until this tab closes` }
      : { title: "Offline", detail: s.savedAt === null ? undefined : `as of ${clock(s.savedAt)}` };
  }
  if (s.sending) return { title: `Sending ${changes(s.sending)}` };
  if (s.sent) return { title: `${changes(s.sent.count)} sent at ${clock(s.sent.at)}` };
  if (s.backAt !== null && now - s.backAt < 2600) return { title: "Back online" };
  if (s.wait === "stalled") {
    return { title: s.cause === "line" ? "Slow connection" : "Slow to answer", detail: "trying every 30 s", retry: true };
  }
  return null;
}

/** The lockup's mark for a snapshot. */
export function markFor(s: ConnectionSnapshot): MarkState {
  if (!s.online) return "apart";
  if (s.wait === "stalled") return "stalled";
  if (s.wait === "waiting" || s.wait === "still" || s.sending) return "waiting";
  return "whole";
}

/**
 * The sidebar lockup's mark while an in-app dead end holds it: the live
 * state (offline, waiting, held) outranks the dead end, which outranks whole.
 */
export function lockupMark(live: MarkState, held: MarkState | null): MarkState {
  return live === "whole" && held ? held : live;
}

/** One sentence for the polite live region; never the same words twice in a row. */
export function announce(line: StatusLine): string {
  if (!line) return "";
  return [line.title, line.detail].filter(Boolean).join(", ") + ".";
}
