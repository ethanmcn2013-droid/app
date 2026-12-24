import { VENUE_SIGN_IN } from "@/lib/venue-console/addresses";
import type { Layout, LayoutDraft, VenueCommand, VenueReply, VenueState } from "@/lib/venue-console/types";
import { changed, get, me, setAll } from "./state";
import { hush, pastUndo, say } from "./toast";

/**
 * How a change gets from the page to the server. Everything goes through one
 * queue, in the order it was done:
 *
 * - an action with an Undo is held here until its message goes;
 * - typing and moving tables wait for a pause, then go as one save;
 * - if anything is refused, the reason is shown and the server's own copy
 *   replaces what is on screen, so the console never shows what is not so.
 */
export type Sendable = VenueCommand | (() => VenueCommand | null);
type Job = { make: () => VenueCommand | null; act: number; done?: (r: VenueReply) => void };

const COMMANDS = "/api/venue/commands";
const STATE = "/api/venue/state";
const AWAY = 60_000;
/** Browsers let a page that is closing send 64 KB in all. */
const MOST = 60_000;

const jobs: Job[] = [];
let sending: VenueCommand | null = null;
let acts = 0;
let held: Sendable[] | null = null;
/** Something was refused, so the server's copy has to replace ours. */
let broken = false;
/** A fresh copy is wanted, but not enough to interrupt anyone. */
let due = false;
let asking = false;
let gone = false;
/** The page is closing, so nothing sent from here on can be waited for. */
let parting = false;

const soon = new Map<string, { timer: number; make: () => VenueCommand | null }>();
/** The revision the server last gave each layout. A layout with none has never been saved. */
const revisions = new Map<string, number>();
/** Layouts whose save was refused. Nothing more is saved over them until the server's copy is here. */
const refused = new Set<string>();

const layoutIn = (c: VenueCommand) =>
  c.do === "layout_save" ? c.layout.id : c.do === "layout_publish" || c.do === "own_send" ? c.id : null;
export const revisionOf = (layoutId: string) => revisions.get(layoutId) ?? null;

export function leave() {
  gone = true;
  location.assign(VENUE_SIGN_IN);
}

async function post(command: VenueCommand): Promise<VenueReply> {
  const lost: VenueReply = {
    ok: false,
    reason: "unavailable",
    message: "That did not save. Check your connection and try again.",
  };
  try {
    const body = JSON.stringify(command);
    const r = await fetch(COMMANDS, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: (parting || document.hidden) && body.length < MOST,
    });
    if (r.status === 401 || r.status === 403) {
      leave();
      return lost;
    }
    const reply = (await r.json()) as VenueReply;
    return typeof reply?.ok === "boolean" ? reply : lost;
  } catch {
    return lost;
  }
}

/** Take in what only the server could decide. */
function learn(command: VenueCommand, made: NonNullable<Extract<VenueReply, { ok: true }>["made"]>) {
  const layout = layoutIn(command);
  if (layout && made.revision !== undefined) revisions.set(layout, made.revision);
  if (made.version !== undefined && layout) {
    // Someone else may have published while this was held, and taken the number we guessed.
    const version = made.version;
    const guess = get().layouts.find((l) => l.id === layout)?.published?.version;
    if (guess !== undefined && guess !== version) due = true;
  }
}

function fail(command: VenueCommand, message: string) {
  const layout = layoutIn(command);
  if (layout) {
    refused.add(layout);
    drop(`layout:${layout}`);
  }
  const first = !broken;
  broken = true;
  if (first) say(message);
}

async function pump() {
  if (sending || gone) return;
  const job = jobs.shift();
  if (!job) {
    if (broken || due) void reload();
    return;
  }
  const command = job.make();
  if (command) {
    sending = command;
    const reply = await post(command);
    sending = null;
    if (gone) return;
    if (reply.ok) {
      if (reply.made) learn(command, reply.made);
      // The invitations' own ids, and what a changed role may see, come only from the server.
      if (command.do === "invite" || command.do === "invite_link") due = true;
      if (command.do === "member_role" && command.id === me(get()).id) due = true;
    } else {
      // The rest of the same action was built on this, so it is not sent.
      for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i]!.act === job.act) jobs.splice(i, 1);
      fail(command, reply.message);
    }
    job.done?.(reply);
  }
  void pump();
}

export function send(list: readonly Sendable[]) {
  if (!list.length) return;
  acts++;
  for (const c of list) jobs.push({ make: typeof c === "function" ? c : () => c, act: acts });
  void pump();
}
/** For what the page has to wait for, such as a new plan's link. A refusal is already shown when this resolves. */
export function ask(command: VenueCommand): Promise<VenueReply> {
  settle();
  return new Promise((done) => {
    jobs.push({ make: () => command, act: ++acts, done });
    void pump();
  });
}

export function hold(list: Sendable[]) {
  held = list;
}
export const letGo = () => {
  held = null;
};
/** Send whatever Undo was holding back. */
export function release() {
  if (!held) return;
  const list = held;
  held = null;
  pastUndo();
  send(list);
}

function drop(key: string) {
  clearTimeout(soon.get(key)?.timer);
  soon.delete(key);
}
/** Save this once nothing more has happened to it for a while. */
export function later(key: string, wait: number, make: () => VenueCommand | null) {
  drop(key);
  soon.set(key, { make, timer: window.setTimeout(() => flush(key), wait) });
}
export function flush(key?: string) {
  for (const k of key ? [key] : [...soon.keys()]) {
    const s = soon.get(k);
    if (!s) continue;
    drop(k);
    // Read now, so a change made after this one is never swept up in it.
    const command = s.make();
    if (command) send([() => fresh(command)]);
  }
}
/** Everything that was waiting is on its way, in order. */
export function settle() {
  release();
  flush();
}

const draftOf = (l: Layout): LayoutDraft => ({
  id: l.id,
  roomId: l.roomId,
  name: l.name,
  note: l.note,
  canMove: l.canMove,
  plan: l.plan,
  guests: l.guests,
  hand: l.hand,
  only: l.only,
});
/** The revision is read as a save leaves, since the save before it has only just been given one. */
const fresh = (c: VenueCommand): VenueCommand =>
  c.do === "layout_save" ? { ...c, revision: revisionOf(c.layout.id) } : c;
export const saveLayout = (id: string) => (): VenueCommand | null => {
  const l = get().layouts.find((x) => x.id === id);
  return l ? { do: "layout_save", layout: draftOf(l), revision: revisionOf(id) } : null;
};
/** A layout was changed in the editor. */
export function edited(id: string) {
  // A version waiting to be published must go before these changes do, or it would carry them.
  release();
  if (!refused.has(id)) later(`layout:${id}`, 800, saveLayout(id));
}

const busyHands = () => !!document.querySelector('.venue-page :is([data-dragging="true"], [data-held="true"])');
const quiet = () => !sending && !jobs.length && !held && !soon.size && !busyHands();

function take(next: VenueState) {
  // A couple's own room that nobody has changed yet is only here, and stays while it is being looked at.
  const kept = get().layouts.filter(
    (l) =>
      !revisions.has(l.id) &&
      !refused.has(l.id) &&
      !next.layouts.some((x) => x.id === l.id) &&
      next.rooms.some((r) => r.id === l.roomId) &&
      (!l.only || next.couples.some((c) => c.id === l.only)),
  );
  revisions.clear();
  for (const l of next.layouts) revisions.set(l.id, l.revision);
  refused.clear();
  broken = due = false;
  setAll({ ...next, layouts: [...next.layouts, ...kept] });
}

/** Ask for the server's copy. After a refusal this keeps on until it has it; otherwise it gives way to anyone working. */
async function reload() {
  if (asking || gone) return;
  const again = (wait: number) => {
    if (broken) setTimeout(() => void reload(), wait);
  };
  if (!quiet() || (!broken && document.querySelector('.venue-page [role="dialog"]'))) return again(400);
  asking = true;
  const at = changed();
  let next: VenueState | null = null;
  try {
    const r = await fetch(STATE, { cache: "no-store" });
    if (r.status === 401 || r.status === 403) return leave();
    if (r.ok) next = (await r.json()) as VenueState;
  } catch {
    /* offline: tried again below */
  } finally {
    asking = false;
  }
  if (!next) return again(5000);
  if (changed() !== at || !quiet()) return again(400);
  take(next);
}
/** A quiet moment, such as a page change: catch up if a fresh copy is wanted. */
export const catchUp = () => {
  if (due) void reload();
};

/** The page is closing. Nothing can be waited for, so each layout's next revision is worked out here. */
function part() {
  parting = true;
  settle();
  const last = sending && layoutIn(sending);
  if (last) revisions.set(last, (revisions.get(last) ?? 0) + 1);
  for (const job of jobs.splice(0)) {
    const command = job.make();
    if (!command) continue;
    void post(command);
    const layout = layoutIn(command);
    if (layout) revisions.set(layout, (revisions.get(layout) ?? 0) + 1);
    // If the browser brings this page back, it starts from what was really kept.
    broken = true;
  }
}

/** Before signing out: resolves when everything has been sent, or after five seconds. */
export async function finish() {
  hush();
  settle();
  const from = Date.now();
  while ((sending || jobs.length) && Date.now() - from < 5000) await new Promise((ok) => setTimeout(ok, 50));
}

export function startWire(initial: VenueState) {
  jobs.length = 0;
  soon.forEach((s) => clearTimeout(s.timer));
  soon.clear();
  held = null;
  gone = false;
  revisions.clear();
  refused.clear();
  broken = due = false;
  for (const l of initial.layouts) revisions.set(l.id, l.revision);
  setAll(initial);
}
export function listenWire() {
  let left = 0;
  const off = () => {
    left ||= Date.now();
  };
  const back = () => {
    if (left && Date.now() - left > AWAY) due = true;
    left = 0;
    if (broken || due) void reload();
  };
  const seen = () => {
    if (document.hidden) {
      off();
      settle();
    } else back();
  };
  const shown = (e: PageTransitionEvent) => {
    parting = false;
    if (e.persisted && broken) void reload();
  };
  addEventListener("blur", off);
  addEventListener("focus", back);
  addEventListener("online", back);
  addEventListener("pagehide", part);
  addEventListener("pageshow", shown);
  document.addEventListener("visibilitychange", seen);
  return () => {
    // Leaving the console for another page of the app keeps what was done in it.
    settle();
    removeEventListener("blur", off);
    removeEventListener("focus", back);
    removeEventListener("online", back);
    removeEventListener("pagehide", part);
    removeEventListener("pageshow", shown);
    document.removeEventListener("visibilitychange", seen);
  };
}
