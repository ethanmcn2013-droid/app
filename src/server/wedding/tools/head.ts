import "server-only";

import type { ToolsHead } from "@/components/app/wedding/tools/ground";
import type { WeddingDoc } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { Couple, M } from "./engine";

/** What the couple's venue has told them, as far as it changes what Seating opens with. */
type Theirs = Readonly<{ chosen: unknown; changed: unknown; choices: readonly unknown[] }>;

/**
 * What the first line of Guests, Money and Seating is going to say. The page
 * has it in its first picture, before a tool can be drawn (ground.tsx).
 *
 * The words come out of the tools' own rules. Whether Find and Add stand there
 * is theirs too: `making` in wedding-tools/guests/list.js, `costs` in
 * money/view.js, `asksFirst` in seating/venue.js. head.test.ts holds this
 * against what they draw.
 */
export function headOf(W: WeddingDoc, { venue = null, shut = false }: { venue?: Theirs | null; shut?: boolean } = {}): ToolsHead {
  const { day, people, money, room } = W as unknown as Wedding;
  const asked = people.households.some((h) => h.sent || h.people.some((p) => p.reply)), costs = money.costs.length > 0;
  const choose = venue && !venue.chosen && !room.house && !room.passed && (venue.choices.length > 0 || venue.changed);
  return {
    when: whenOf(day),
    find: { guests: asked || people.households.length > 6, money: costs, seating: true },
    add: { guests: asked, money: costs, seating: true },
    seats: choose ? "rooms" : venue ? "line" : "card",
    shut,
  };
}

function whenOf(day: Wedding["day"]): ToolsHead["when"] {
  const go = M.toGo(day);
  if (!go) return null;
  const says = Couple.head(day, go), low = `${go.slice(0, 1).toLowerCase()}${go.slice(1)}`, married = go === "Married";
  // Nobody has said where.
  if (says === go) return { long: "", says, phone: go, seatingPhone: go };
  if (!Couple.far(day.place)) return { long: "", says, phone: go, seatingPhone: married ? says : low };
  const behind = married ? "" : `\u00a0${low}`;
  return { long: married ? says : `${day.place},`, says: behind, phone: go, seatingPhone: behind || says };
}
