import type { Room } from "@/lib/venue-console/room";
import type { Layout, Snapshot } from "@/lib/venue-console/types";
import { married } from "./couple";
import { TODAY } from "./live";
import { get, may, type State } from "./store";

export const changed = (l: Layout) =>
  !!l.published &&
  (JSON.stringify(l.plan) !== JSON.stringify(l.published.plan) ||
    JSON.stringify(get().rooms.find((r) => r.id === l.roomId)) !== JSON.stringify(l.published.room) ||
    l.name !== l.published.name ||
    l.note !== l.published.note);
/** Someone who cannot draft sees only what has been published. */
export const seen = (l: Layout): Layout =>
  may("draft") || !l.published ? l : { ...l, plan: l.published.plan, name: l.published.name, note: l.published.note };
/** A changed room goes: not sent, waiting for their yes, then agreed or not. */
const ownStatus = (l: Layout) => {
  if (!l.published || changed(l)) return { k: "draft", t: "Not sent yet" };
  const c = get().couples.find((x) => x.id === l.only);
  if (c?.offer?.id === l.id) return { k: "live", t: "Sent, waiting for their yes" };
  return c?.layout?.id === l.id ? { k: "live", t: "Agreed" } : { k: "draft", t: "They kept the room they had" };
};
export const status = (l: Layout) => {
  if (l.only) return ownStatus(l);
  if (!l.published) return { k: "draft", t: "Draft" };
  if (!l.offered) return { k: "draft", t: "No longer offered" };
  if (may("draft") && changed(l)) return { k: "changed", t: "Changes not published" };
  return { k: "live", t: `Published, version ${l.published.version}` };
};
/** Weddings to come in this layout. A couple with no date yet is still to come. */
export const choseIt = (s: State, l: Layout) => s.couples.filter((c) => c.layout?.id === l.id && !married(c));
/** What a couple is given: the layout as it stands now. */
export const snapshot = (l: Layout, room: Room): Snapshot => ({
  version: (l.published?.version ?? 0) + 1,
  on: TODAY,
  plan: structuredClone(l.plan),
  room: structuredClone(room),
  name: l.name,
  note: l.note,
  canMove: l.canMove,
});
