import type { Couple } from "@/lib/venue-console/types";
import { plus } from "@/lib/venue-console/days";
import { recordLine } from "@/lib/venue-console/record";
import { seatsIn } from "@/lib/venue-console/room";
import { between, show, weekday } from "./dates";
import { TODAY } from "./live";
import type { State } from "./state";
import { act } from "./store";

/** What the console can say about a couple. Nothing here is more than the venue was told. */
export const pair = (c: Pick<Couple, "a" | "b">) => `${c.a} & ${c.b}`;
export const ahead = (c: Couple) => !!c.date && c.date >= TODAY;
export const married = (c: Couple) => !!c.date && c.date < TODAY;

/** The version this couple chose, which is not always the newest one. */
export const theirs = (s: State, c: Couple) => {
  const l = s.layouts.find((x) => x.id === c.layout?.id);
  const snap = l?.versions.find((v) => v.version === c.layout!.version);
  return l && snap ? { l, room: snap.room, snap: l.only ? { ...snap, name: "Their own room" } : snap } : null;
};
export const chairs = (s: State, c: Couple) => {
  const t = theirs(s, c);
  return t ? seatsIn(t.snap.plan) : 0;
};
/** Where a changed room has got to with a couple: still being changed here, or sent and not answered. */
export const roomTalk = (s: State, c: Couple): "asked" | "unsent" | null => {
  if (married(c)) return null;
  const own = s.layouts.find((x) => x.only === c.id);
  const agreed = own && (own.published ?? theirs(s, c)?.snap);
  if (own && JSON.stringify(own.plan) !== JSON.stringify(agreed?.plan)) return "unsent";
  return c.offer ? "asked" : null;
};
export const away = (d: string) => {
  const n = between(TODAY, d);
  if (n < 0) return "Married";
  if (n < 2) return n ? "Tomorrow" : "Today";
  return n < 14 ? `${n} days` : n < 70 ? `${Math.round(n / 7)} weeks` : `${Math.round(n / 30.4)} months`;
};

/** Couples with an open plan and a wedding still to come. Nobody who has married is counted as planning. */
export const planning = (couples: readonly Couple[]) =>
  couples.filter((c) => c.state === "started" && !married(c)).length;
export const slow = (c: Couple) => c.state === "waiting" && between(c.given, TODAY) >= 14;
/** Weddings in the next two weeks whose couple has not said how many are coming. */
export const uncounted = (c: Couple) => ahead(c) && between(TODAY, c.date!) <= 14 && c.state === "started" && !c.coming;

/** A number can be asked for once a couple is planning and until the day itself. */
export const askable = (c: Couple) => c.state === "started" && ahead(c) && !c.coming;
/** A week before the wedding, or the day after we ask if that has gone. Never later than the day. */
export const dueBy = (c: Couple) => {
  const week = plus(c.date!, -7),
    next = plus(c.asked ?? TODAY, 1);
  const d = week > next ? week : next;
  return d > c.date! ? c.date! : d;
};
export const onDay = (d: string) => `${weekday(d)} ${show(d, { day: "numeric", month: "long" })}`;
export const askFor = (list: Couple[]) => {
  const ids = list.map((c) => c.id);
  const one = list.length === 1 ? list[0]! : null;
  act(
    (x) => ({ couples: x.couples.map((y) => (ids.includes(y.id) ? { ...y, asked: TODAY } : y)) }),
    recordLine("count_asked", { n: list.length }, one ? one.id : null),
    one
      ? `${pair(one)} will see the question in their Seating page, to answer by ${onDay(dueBy(one))}.`
      : `${list.length} couples will see the question in their Seating page.`,
    { do: "count_ask", ids },
  );
};
