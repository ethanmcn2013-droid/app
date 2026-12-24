import { useSyncExternalStore } from "react";
import { VENUE_SIGN_IN } from "@/lib/venue-console/addresses";
import type { Layout, LayoutDraft, VenueCommand, VenueMade, VenueReply, VenueState } from "@/lib/venue-console/types";
import { landed, layoutOf, parting as inOrder, replaces, stepOf } from "./settled";
import { changed, get, me, setAll } from "./state";
import { hush, pastUndo, say } from "./toast";

/**
 * How a change gets from the page to the server. Everything goes through one
 * queue, in the order it was done:
 *
 * - an action with an Undo is held here until its message goes;
 * - typing and moving tables wait for a pause, then go as one save;
 * - a change that did not get through stays at the front and is tried again,
 *   and nothing on screen is replaced while anything is still waiting;
 * - if the server refuses one, the reason is shown and the server's own copy
 *   replaces what is on screen, so the console never shows what is not so.
 */
export type Sendable = VenueCommand | (() => VenueCommand | null);
type Job = {
  command: VenueCommand;
  act: number;
  /** Somebody is waiting for this answer, so it is tried once and they are told. */
  done?: (r: VenueReply) => void;
  /** Sent, with no answer: it may or may not have been done. */
  doubt?: VenueCommand;
  tries: number;
};

const COMMANDS = "/api/venue/commands";
const STATE = "/api/venue/state";
const AWAY = 60_000;
/** Longer than this without an answer is no answer. */
const PATIENCE = 30_000;
/** Browsers let a page that is closing send 64 KB in all. */
const MOST = 60_000;
/** The server answered, but could not do it. After this many times it is a refusal. */
const TRIES = 4;
const LOST: Extract<VenueReply, { ok: false }> = {
  ok: false,
  reason: "unavailable",
  message: "That did not go through. Check your connection and try again.",
};

const jobs: Job[] = [];
let sending: Job | null = null;
let acts = 0;
let held: VenueCommand[] | null = null;
/** Something was refused, so the server's copy has to replace ours. */
let broken = false;
/** A fresh copy is wanted, but not enough to interrupt anyone. */
let due = false;
let asking = false;
let gone = false;
/** The page is closing, so nothing sent from here on can be waited for. */
let parting = false;
/** Set while a change that did not get through waits for its next try. */
let waiting = 0;
let fails = 0;
let looking = 0;
/** Someone went on editing a layout after its save was refused. */
let spoiled = false;

const soon = new Map<string, { timer: number; make: () => VenueCommand | null }>();
/** The revision the server last gave each layout. A layout with none has never been saved. */
const revisions = new Map<string, number>();
/** Layouts whose save was refused. Nothing more is saved over them until the server's copy is here. */
const refused = new Set<string>();
/** Goes up each time somebody else's copy of a layout replaces the one here. */
const copies = new Map<string, number>();

export const revisionOf = (layoutId: string) => revisions.get(layoutId) ?? null;
export const copyOf = (layoutId: string) => copies.get(layoutId) ?? 0;
/** The server has this layout, or is about to: its first save may still be waiting. */
export const isKept = (layoutId: string) =>
  revisions.has(layoutId) || jobs.some((j) => j.command.do === "layout_save" && layoutOf(j.command) === layoutId);

/** What the page says about all this: `stuck` while something is not saved, `out` once there is no way to save it. */
type Trouble = { stuck: boolean; out: string | null };
let trouble: Trouble = { stuck: false, out: null };
const subs = new Set<() => void>();
const hear = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
const now = () => trouble;
export const useTrouble = () => useSyncExternalStore(hear, now);
function tell(next: Partial<Trouble>) {
  const t = { ...trouble, ...next };
  if (t.stuck === trouble.stuck && t.out === trouble.out) return;
  trouble = t;
  subs.forEach((f) => f());
}

const unsent = () => jobs.length > 0 || soon.size > 0 || !!held;
export const signIn = () => location.assign(VENUE_SIGN_IN);
/** This person can no longer save here. If that loses something, they are told before they are taken to sign in. */
export function leave(why = "Sign in again to carry on.") {
  if (gone) return;
  // Asking to copy a link changes nothing, so nothing is lost with it.
  const losing = soon.size > 0 || !!held || jobs.some((j) => j.command.do !== "plan_link");
  gone = true;
  clearTimeout(waiting);
  for (const j of jobs) j.done?.(LOST);
  if (!losing) return signIn();
  hush();
  tell({ stuck: false, out: why });
}

type Outcome = VenueReply | "lost" | "out";
const transmit = (command: VenueCommand, keepalive: boolean) =>
  fetch(COMMANDS, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(command),
    keepalive,
    signal: AbortSignal.timeout(PATIENCE),
  });
const weight = (command: VenueCommand) => new Blob([JSON.stringify(command)]).size;

async function post(command: VenueCommand): Promise<Outcome> {
  let r: Response;
  try {
    r = await transmit(command, (parting || document.hidden) && weight(command) < MOST);
  } catch {
    return "lost";
  }
  const reply = (await r.json().catch(() => null)) as VenueReply | null;
  const said = typeof reply?.ok === "boolean" ? reply : null;
  if (r.status === 401 || r.status === 403) {
    leave(said && !said.ok ? said.message : undefined);
    return "out";
  }
  // Too much at once, or a server in trouble, is not an answer to the change itself.
  if (r.status >= 500 || r.status === 429 || r.status === 408) return "lost";
  if (said) return said;
  return r.ok ? "lost" : { ok: false, reason: "invalid", message: "That change was not saved." };
}

/** The server's copy, or null when it cannot be had just now. */
async function look(): Promise<VenueState | null> {
  try {
    const r = await fetch(STATE, { cache: "no-store", signal: AbortSignal.timeout(PATIENCE) });
    if (r.status === 401 || r.status === 403) leave();
    return r.ok ? ((await r.json()) as VenueState) : null;
  } catch {
    return null;
  }
}

/** Take in what only the server could decide. */
function learn(command: VenueCommand, made: VenueMade) {
  const layout = stepOf(command);
  if (layout && made.revision !== undefined) revisions.set(layout, made.revision);
  if (made.version !== undefined && layout) {
    // Someone else may have published while this was held, and taken the number we guessed.
    const version = made.version;
    const guess = get().layouts.find((l) => l.id === layout)?.published?.version;
    if (guess !== undefined && guess !== version) due = true;
  }
}

const drop = (gone: (j: Job) => boolean) => {
  for (let i = jobs.length - 1; i >= 0; i--) if (gone(jobs[i]!)) jobs.splice(i, 1);
};
/** The server said no. What was built on it goes too, and the reason is always given. */
function refuse(job: Job, message: string) {
  const layout = stepOf(job.command);
  // The rest of the same action was built on this, so it is not sent.
  drop((j) => j.act === job.act || (!!layout && layoutOf(j.command) === layout));
  if (layout) {
    refused.add(layout);
    if (soon.has(`layout:${layout}`)) spoiled = true;
    forget(`layout:${layout}`);
    if (held?.some((c) => layoutOf(c) === layout)) held = null;
  }
  broken = true;
  say(message);
}

async function pump() {
  if (sending || gone || waiting) return;
  const job = jobs[0];
  if (!job) {
    fails = 0;
    tell({ stuck: spoiled });
    if (broken || due) void reload();
    return;
  }
  sending = job;
  const command = fresh(job.command);
  let out = await post(command);
  if (typeof out === "object" && !out.ok && job.doubt && !job.done) {
    // An earlier try may have been done after all, and only its answer lost.
    const theirs = gone ? null : await look();
    const made = theirs && landed(job.doubt, theirs, get(), doubts());
    if (!theirs) out = "lost";
    else if (made) out = { ok: true, made };
  }
  sending = null;
  if (gone || out === "out") return;
  if (out === "lost") {
    job.doubt ??= command;
    return stall();
  }
  if (!out.ok && out.reason === "unavailable" && !job.done && ++job.tries < TRIES) return stall();
  fails = 0;
  drop((j) => j === job);
  if (out.ok) {
    if (out.made) learn(command, out.made);
    // The invitations' own ids, and what a changed role may see, come only from the server.
    if (command.do === "invite" || command.do === "invite_link") due = true;
    if (command.do === "member_role" && command.id === me(get()).id) due = true;
  } else refuse(job, out.message);
  job.done?.(out);
  void pump();
}
const doubts = () => jobs.flatMap((j) => (j.doubt ? [j.doubt] : []));

/** It did not get through. It keeps its place, and is tried again after a while or when there is a connection. */
function stall() {
  const asks = jobs.filter((j) => j.done);
  drop((j) => !!j.done);
  if (asks.length) {
    due = true;
    say(LOST.message);
    asks.forEach((j) => j.done!(LOST));
  }
  tell({ stuck: jobs.length > 0 || spoiled });
  if (!jobs.length) {
    fails = 0;
    return again(5000);
  }
  waiting = window.setTimeout(nudge, Math.min(30_000, 1000 * 2 ** fails++));
}
function nudge() {
  clearTimeout(waiting);
  waiting = 0;
  void pump();
}

function push(job: Pick<Job, "command" | "act" | "done">) {
  const last = jobs.at(-1);
  // Many edits while nothing gets through are one save, as long as the last has not left yet.
  if (last && last !== sending && !last.doubt && !last.done && replaces(job.command, last.command))
    Object.assign(last, job);
  else jobs.push({ ...job, tries: 0 });
}
/** What is sent is settled now: a change made while it waits belongs to the next one. */
const settled = (list: readonly Sendable[]) =>
  list.flatMap((c) => {
    const command = typeof c === "function" ? c() : c;
    return command ? [command] : [];
  });
export function send(list: readonly Sendable[]) {
  const commands = settled(list);
  if (!commands.length || gone) return;
  acts++;
  for (const command of commands) push({ command, act: acts });
  void pump();
}
/** For what the page has to wait for, such as a new plan's link. A refusal is already shown when this resolves. */
export function ask(command: VenueCommand): Promise<VenueReply> {
  settle();
  if (gone) return Promise.resolve(LOST);
  return new Promise((done) => {
    push({ command, act: ++acts, done });
    nudge();
  });
}

export function hold(list: Sendable[]) {
  held = settled(list);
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

function forget(key: string) {
  clearTimeout(soon.get(key)?.timer);
  soon.delete(key);
}
/** Save this once nothing more has happened to it for a while. */
export function later(key: string, wait: number, make: () => VenueCommand | null) {
  forget(key);
  soon.set(key, { make, timer: window.setTimeout(() => flush(key), wait) });
}
export function flush(key?: string) {
  for (const k of key ? [key] : [...soon.keys()]) {
    const s = soon.get(k);
    if (!s) continue;
    forget(k);
    send([s.make]);
  }
}
/** Everything that was waiting for a pause is on its way, in order. */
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
/** The revision is read as a command leaves, since the save before it has only just been given one. */
const fresh = (c: VenueCommand): VenueCommand => {
  if (c.do === "layout_save") return { ...c, revision: revisionOf(c.layout.id) };
  if (c.do === "layout_publish" || c.do === "own_send") return { ...c, revision: revisionOf(c.id) ?? 0 };
  return c;
};
export const saveLayout = (id: string) => (): VenueCommand | null => {
  const l = get().layouts.find((x) => x.id === id);
  return l ? { do: "layout_save", layout: draftOf(l), revision: revisionOf(id) } : null;
};
/** A layout was changed in the editor. */
export function edited(id: string) {
  // A version waiting to be published must go before these changes do, or it would carry them.
  release();
  if (!refused.has(id)) return later(`layout:${id}`, 800, saveLayout(id));
  spoiled = true;
  tell({ stuck: true });
}

const busyHands = () => !!document.querySelector('.venue-page :is([data-dragging="true"], [data-held="true"])');
const quiet = () => !sending && !unsent() && !busyHands();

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
  for (const l of next.layouts)
    if (refused.has(l.id) || (revisions.has(l.id) && revisions.get(l.id) !== l.revision))
      copies.set(l.id, copyOf(l.id) + 1);
  revisions.clear();
  for (const l of next.layouts) revisions.set(l.id, l.revision);
  refused.clear();
  broken = due = false;
  setAll({ ...next, layouts: [...next.layouts, ...kept] });
  if (spoiled) say("Your last changes to that layout were not saved. This is your team’s copy.");
  spoiled = false;
  tell({ stuck: false });
}

function again(wait: number) {
  clearTimeout(looking);
  looking = window.setTimeout(() => void reload(), wait);
}
/** Ask for the server's copy. After a refusal this keeps on until it has it; otherwise it gives way to anyone working. */
async function reload() {
  if (asking || gone) return;
  if (!quiet() || (!broken && document.querySelector('.venue-page [role="dialog"]'))) {
    if (broken) again(400);
    return;
  }
  asking = true;
  const at = changed();
  const next = await look();
  asking = false;
  if (gone) return;
  if (!next) return again(5000);
  if (changed() === at && quiet()) take(next);
  else if (broken) again(400);
}
/** A quiet moment, such as a page change: catch up if a fresh copy is wanted. */
export const catchUp = () => {
  if (due) void reload();
};

/**
 * The page is closing, and no answer can be waited for. What is sent now may
 * arrive in any order, so only what is right in any order goes. It all stays in
 * the queue too, in doubt, in case the browser brings this page back.
 */
function part() {
  parting = true;
  settle();
  nudge();
  let room = MOST - (sending ? weight(sending.command) : 0);
  const rest = jobs.filter((j) => j !== sending && !j.done);
  const roomOf = (id: string) => get().layouts.find((l) => l.id === id)?.roomId;
  for (const [i, command] of inOrder(
    sending?.command ?? null,
    rest.map((j) => j.command),
    revisionOf,
    roomOf,
  )) {
    room -= weight(command);
    rest[i]!.doubt = command;
    transmit(command, room > 0).catch(() => {});
  }
}

/** Before signing out: true when everything has been sent, or false after five seconds. */
export async function finish(): Promise<boolean> {
  hush();
  settle();
  nudge();
  const from = Date.now();
  while (jobs.length && !gone && Date.now() - from < 5000) await new Promise((ok) => setTimeout(ok, 50));
  return !jobs.length;
}
/** They were asked, and would rather go without what is not saved. */
export function discard() {
  jobs.length = 0;
  soon.forEach((s) => clearTimeout(s.timer));
  soon.clear();
  held = null;
  clearTimeout(waiting);
  waiting = 0;
  tell({ stuck: false });
}

export function startWire(initial: VenueState) {
  // Back from another page of the app with something still to send: what is here is newer than what was just loaded.
  if (jobs.length && !gone && get().me === initial.me) return nudge();
  discard();
  clearTimeout(looking);
  gone = broken = due = spoiled = false;
  fails = 0;
  tell({ out: null });
  revisions.clear();
  refused.clear();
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
    if (jobs.length) nudge();
    else if (broken || due) void reload();
  };
  const seen = () => {
    if (document.hidden) {
      off();
      settle();
    } else back();
  };
  const shown = (e: PageTransitionEvent) => {
    parting = false;
    if (e.persisted) back();
  };
  const closing = (e: BeforeUnloadEvent) => {
    if (gone) return;
    settle();
    if (!jobs.length) return;
    e.preventDefault();
    // Some browsers ask only when this is set.
    e.returnValue = "unsaved";
  };
  addEventListener("blur", off);
  addEventListener("focus", back);
  addEventListener("online", back);
  addEventListener("beforeunload", closing);
  addEventListener("pagehide", part);
  addEventListener("pageshow", shown);
  document.addEventListener("visibilitychange", seen);
  return () => {
    // Leaving the console for another page of the app keeps what was done in it.
    settle();
    removeEventListener("blur", off);
    removeEventListener("focus", back);
    removeEventListener("online", back);
    removeEventListener("beforeunload", closing);
    removeEventListener("pagehide", part);
    removeEventListener("pageshow", shown);
    document.removeEventListener("visibilitychange", seen);
  };
}
