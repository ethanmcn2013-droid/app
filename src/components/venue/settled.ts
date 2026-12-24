import { cleanPlan } from "@/lib/venue-console/clean";
import type { Plan } from "@/lib/venue-console/room";
import type { VenueCommand, VenueMade, VenueState } from "@/lib/venue-console/types";

/** What can be worked out about commands without sending them. Nothing here keeps anything. */

/** The layout a command takes one revision further. The server refuses these out of order. */
export const stepOf = (c: VenueCommand) =>
  c.do === "layout_save" ? c.layout.id : c.do === "layout_publish" || c.do === "own_send" ? c.id : null;
/** The layout a command is about. */
export const layoutOf = (c: VenueCommand) =>
  stepOf(c) ?? (c.do === "layout_offer" || c.do === "layout_ask" || c.do === "layout_delete" ? c.id : null);

/** What a command writes over whole, so that a later one makes an earlier one needless. */
const whole = (c: VenueCommand): string | null => {
  switch (c.do) {
    case "layout_save":
      return `${c.do}:${c.layout.id}`;
    case "room_save":
      return `${c.do}:${c.room.id}`;
    case "seal_save":
      return c.do;
    case "couple_save":
    case "couple_notes":
    case "couple_carer":
    case "count_set":
    case "layout_offer":
    case "member_role":
    case "member_pause":
      return `${c.do}:${c.id}`;
    default:
      return null;
  }
};
export const replaces = (later: VenueCommand, earlier: VenueCommand) =>
  whole(later) !== null && whole(later) === whole(earlier);

const samePlan = (a: Plan, b: Plan) => {
  try {
    return JSON.stringify(cleanPlan(a)) === JSON.stringify(cleanPlan(b));
  } catch {
    return false;
  }
};
const revision = (c: VenueCommand) => ("revision" in c ? (c.revision ?? 0) : 0);

function stepLanded(c: VenueCommand, theirs: VenueState): VenueMade | null {
  const l = theirs.layouts.find((x) => x.id === stepOf(c));
  if (!l || l.revision !== revision(c) + 1) return null;
  const made = { revision: l.revision };
  if (c.do === "layout_save")
    return samePlan(l.plan, c.layout.plan) && l.name === (c.layout.name.trim() || "Untitled layout") ? made : null;
  const p = l.published;
  if (!p || !samePlan(p.plan, l.plan)) return null;
  if (c.do === "layout_publish" && (!l.offered || p.name !== c.name.trim())) return null;
  if (c.do === "own_send" && theirs.couples.find((x) => x.id === l.only)?.offer?.id !== l.id) return null;
  return { ...made, version: p.version };
}
/**
 * Whether a command that was sent and never answered was done after all, going
 * by the server's copy. `ours` is what this page shows, and `others` is
 * everything else in doubt: a later step of a layout is only taken after the
 * earlier ones, so if it is there they are too.
 */
export function landed(
  c: VenueCommand,
  theirs: VenueState,
  ours: VenueState,
  others: readonly VenueCommand[],
): VenueMade | null {
  const layout = stepOf(c);
  if (layout) {
    const later = others.some((o) => stepOf(o) === layout && revision(o) > revision(c) && stepLanded(o, theirs));
    return later ? { revision: revision(c) + 1 } : stepLanded(c, theirs);
  }
  const done = (yes: boolean) => (yes ? {} : null);
  const missing = (all: readonly { id: string }[], id: string) => done(!all.some((x) => x.id === id));
  switch (c.do) {
    case "layout_delete":
      return missing(theirs.layouts, c.id);
    case "room_delete":
      return missing(theirs.rooms, c.id);
    case "withdraw":
      return missing(theirs.couples, c.id);
    case "member_remove":
      return missing(theirs.people, c.id);
    case "offer_yes": {
      const [now, meant] = [theirs, ours].map((s) => s.couples.find((x) => x.id === c.id));
      return done(
        !!now?.layout &&
          !now.offer &&
          now.layout.id === meant?.layout?.id &&
          now.layout.version === meant.layout.version,
      );
    }
    default:
      return null;
  }
}

/** Everything a command reads or writes that another could get in the way of. */
function touches(c: VenueCommand, roomOf: (layoutId: string) => string | undefined): string[] {
  switch (c.do) {
    case "layout_save":
      return [`layout:${c.layout.id}`];
    case "layout_publish":
    case "own_send":
      return [`layout:${c.id}`, `room:${roomOf(c.id)}`, "offers"];
    case "layout_delete":
      return [`layout:${c.id}`, "offers"];
    case "layout_offer":
    case "layout_ask":
      return [`layout:${c.id}`];
    case "room_save":
      return [`room:${c.room.id}`];
    case "room_delete":
      return [`room:${c.id}`, "offers"];
    case "couple_notes":
      return [`notes:${c.id}`];
    case "count_set":
      return [`count:${c.id}`];
    case "couple_carer":
      return [`carer:${c.id}`, "team"];
    case "couple_save":
    case "offer_yes":
    case "offer_back":
      return ["offers"];
    case "withdraw":
      return [`notes:${c.id}`, `count:${c.id}`, `carer:${c.id}`, "offers"];
    case "seal_save":
    case "seal_use":
      return ["seal"];
    case "count_ask":
      return ["asked"];
    case "invite":
    case "invite_link":
    case "invite_cancel":
    case "member_role":
    case "member_pause":
    case "member_remove":
      return ["team"];
    case "give":
    case "plan_link":
      return [];
  }
}
/**
 * What may be sent all at once, without waiting for answers, and still be right
 * whatever order it arrives in. Steps of one layout may all go, because each
 * names the revision it follows and the server takes them only in that order.
 * Of anything written over whole, only the last goes. The rest goes only if it
 * touches nothing that is already on its way.
 */
export function parting(
  onItsWay: VenueCommand | null,
  waiting: readonly VenueCommand[],
  revisionOf: (layoutId: string) => number | null,
  roomOf: (layoutId: string) => string | undefined,
): [index: number, command: VenueCommand][] {
  const out: [number, VenueCommand][] = [];
  const busy = new Set<string>();
  /** Layouts whose next step cannot be known. */
  const shut = new Set<string>();
  const next = new Map<string, number | null>();
  const step = (id: string) => (next.has(id) ? next.get(id)! : revisionOf(id));
  const mark = (c: VenueCommand) => touches(c, roomOf).forEach((t) => busy.add(t));
  if (onItsWay) {
    mark(onItsWay);
    const id = stepOf(onItsWay);
    if (id) next.set(id, (step(id) ?? 0) + 1);
    else if (layoutOf(onItsWay)) shut.add(layoutOf(onItsWay)!);
  }
  waiting.forEach((c, i) => {
    const needless = waiting
      .slice(i + 1)
      .some((x) => (!stepOf(c) && replaces(x, c)) || (c.do === "seal_save" && x.do === "seal_use"));
    if (needless) return;
    const id = stepOf(c);
    const own = `layout:${id}`;
    const clear = touches(c, roomOf).every((t) => (id && t === own) || !busy.has(t));
    mark(c);
    if (!clear || (id && shut.has(id))) {
      if (layoutOf(c)) shut.add(layoutOf(c)!);
      return;
    }
    if (!id) {
      if (layoutOf(c)) shut.add(layoutOf(c)!);
      out.push([i, c]);
      return;
    }
    const at = step(id);
    next.set(id, (at ?? 0) + 1);
    if (c.do === "layout_save") out.push([i, { ...c, revision: at }]);
    else if (c.do === "layout_publish" || c.do === "own_send") out.push([i, { ...c, revision: at ?? 0 }]);
  });
  return out;
}
