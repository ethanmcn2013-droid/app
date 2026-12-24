import type { Couple } from "@/lib/venue-console/types";
import { ahead, askable, away, chairs, dueBy, onDay, pair, roomTalk, slow, theirs, uncounted } from "./couple";
import { between, weekday } from "./dates";
import { TODAY } from "./live";
import { may, type State } from "./state";

/** One line of For you. `dot` marks something that is waiting on somebody. */
type Need = { id: string; icon: string; text: string; act: string; to: string; ok: boolean; dot?: boolean };

const firstName = (s: State, id: string) => s.people.find((p) => p.id === id)?.name.split(" ")[0];
/** One couple goes straight to them. Several go to the list. */
const some = (list: Couple[], filter: string, act = "Open") =>
  list.length === 1 ? { act, to: `couples-${list[0]!.id}` } : { act: "See who", to: `couples-${filter}` };

/** What this person should know today, most pressing first. `ours` is everyone's couples, or only theirs. */
export function needsOf(s: State, who: string, ours: Couple[], mine: boolean): Need[] {
  const couples = may("couples"),
    draft = may("draft"),
    out: Need[] = [];
  const coming = ours.filter(ahead).sort((a, b) => a.date!.localeCompare(b.date!));
  const talk = new Map(coming.map((c) => [c.id, roomTalk(s, c)]));
  const isShort = (c: Couple) => !!c.coming && !!c.layout && c.coming > chairs(s, c) && !talk.get(c.id);
  const waiting = (c: Couple) => !!c.asked && dueBy(c) >= TODAY;

  for (const l of s.layouts.filter((x) => x.asked))
    out.push({
      id: `${l.id}a`,
      icon: "rooms",
      text: `${firstName(s, l.asked!.who) ?? "Someone"} asked you to publish ${l.name}.`,
      act: "Look",
      to: `room-${l.id}`,
      ok: may("publish"),
    });
  if (!s.sealLive)
    out.push({
      id: "seal",
      icon: "seal",
      text: "Your initial closes every envelope until you choose a seal.",
      act: "Choose it",
      to: "seal",
      ok: may("seal"),
    });
  if (!s.rooms.length)
    out.push({
      id: "room",
      icon: "rooms",
      text: "Couples have no room to choose from yet.",
      act: "Add a room",
      to: "rooms-new",
      ok: draft,
    });
  for (const c of coming.filter(isShort))
    out.push({
      id: `${c.id}s`,
      icon: "alert",
      dot: true,
      text:
        c.sent?.n === c.coming
          ? `${pair(c)} sent their final number, ${c.coming}. Their room has ${chairs(s, c)} chairs.`
          : `${pair(c)} have ${c.coming} coming and ${chairs(s, c)} chairs.`,
      act: "Open",
      to: `couples-${c.id}`,
      ok: couples,
    });
  const asked = coming.filter((c) => talk.get(c.id) === "asked");
  if (asked.length)
    out.push({
      id: "asked",
      icon: "rooms",
      dot: true,
      text:
        asked.length === 1
          ? `Waiting for ${pair(asked[0]!)} to say yes to a changed room.`
          : `Waiting for ${asked.length} couples to say yes to a changed room. ${pair(asked[0]!)} marry first.`,
      ...some(asked, "asked"),
      ok: couples,
    });
  for (const c of coming.filter((x) => talk.get(x.id) === "unsent"))
    out.push({
      id: `${c.id}u`,
      icon: "rooms",
      dot: true,
      text: `You changed the room for ${pair(c)} and have not sent it.`,
      act: "Open",
      to: `couples-${c.id}`,
      ok: draft,
    });
  // Somebody looking only at their own couples still hears about this week's others.
  if (mine)
    for (const c of s.couples.filter((x) => ahead(x) && between(TODAY, x.date!) <= 7 && x.carer !== who))
      out.push({
        id: `${c.id}o`,
        icon: "couples",
        text: `${pair(c)} marry ${c.date === TODAY ? "today" : `on ${weekday(c.date!)}`}. ${firstName(s, c.carer) ? `${firstName(s, c.carer)} looks after them.` : "Nobody looks after them yet."}`,
        act: "Open",
        to: `couples-${c.id}`,
        ok: couples,
      });
  const uncount = coming.filter((c) => uncounted(c) && !waiting(c));
  if (uncount.length)
    out.push({
      id: "number",
      icon: "couples",
      text:
        uncount.length === 1
          ? `${pair(uncount[0]!)} marry ${soonest(uncount[0]!)} with no final number.`
          : `${uncount.length} couples marry within two weeks with no final number.`,
      ...some(uncount, "number", "Ask them"),
      ok: may("give"),
    });
  for (const c of coming)
    if (c.sent && c.sent.n === c.coming && between(c.sent.on, TODAY) <= 3 && !isShort(c) && !talk.get(c.id))
      out.push({
        id: `${c.id}n`,
        icon: "couples",
        text: c.sent.was
          ? `${pair(c)} changed their final number from ${c.sent.was} to ${c.coming}.`
          : `${pair(c)} sent their final number, ${c.coming}.`,
        act: "Open",
        to: `couples-${c.id}`,
        ok: couples,
      });
  const awaited = coming.filter((c) => askable(c) && waiting(c));
  if (awaited.length)
    out.push({
      id: "awaited",
      icon: "couples",
      dot: true,
      text:
        awaited.length === 1
          ? `Waiting for ${pair(awaited[0]!)} to send their final number by ${onDay(dueBy(awaited[0]!))}.`
          : `Waiting for ${awaited.length} couples to send their final number.`,
      ...some(awaited, "number"),
      ok: couples,
    });
  for (const c of ours)
    if (c.layout && !s.layouts.find((l) => l.id === c.layout!.id)?.only && between(c.layout.on, TODAY) <= 3)
      out.push({
        id: `${c.id}l`,
        icon: "rooms",
        text: `${pair(c)} chose ${theirs(s, c)?.snap.name ?? "a layout"}.`,
        act: "See it",
        to: `couples-${c.id}`,
        ok: couples,
      });
  const late = ours.filter(slow);
  if (late.length)
    out.push({
      id: "slow",
      icon: "couples",
      text: `${late.length === 1 ? pair(late[0]!) : `${late.length} couples`} were given a plan over 2 weeks ago and have not opened it.`,
      ...some(late, "slow", "See who"),
      ok: couples,
    });
  for (const l of s.layouts.filter((x) => !x.published && !x.asked && !x.only))
    out.push({
      id: l.id,
      icon: "rooms",
      text: `${l.name} is a draft. Couples cannot see it yet.`,
      act: "Open",
      to: `room-${l.id}`,
      ok: draft,
    });
  return out.filter((n) => n.ok).slice(0, 5);
}
const soonest = (c: Couple) => {
  const when = away(c.date!).toLowerCase();
  return /^to/.test(when) ? when : `in ${when}`;
};
