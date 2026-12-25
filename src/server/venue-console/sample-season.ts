import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { organisationEvents, organisationInvitations, organisationLayouts, organisationLayoutVersions, organisationMembers, organisationPlans, organisationRooms, organisations, organisationUseDays } from "@/server/db/schema";
import { cleanSeal } from "@/lib/venue-console/clean";
import { irishDay, plus } from "@/lib/venue-console/days";
import type { RecordDetail } from "@/lib/venue-console/record";
import { arrange, type Fixture, type Item, type Plan, type Room, type Style } from "@/lib/venue-console/room";
import { TOOLS, type Snapshot } from "@/lib/venue-console/types";
import { hashInviteToken, newId, newInviteToken, refuse, seatOf, type Seat, type VenueDb } from "./access";
import { newIssuanceIds } from "./plans";
import { SAMPLE_TEAM, sampleMail, sampleUser, type SampleKey } from "./sample-team";

/**
 * A whole season for a test venue, so its console can be gone through as a
 * venue would see it part way into a year: couples, rooms, layouts, a team, a
 * record and what couples have used. All of it is invented.
 *
 * It was written as if today were Thursday 14 October 2027. Weddings, and the
 * venue's year, move by whole weeks, so a Saturday stays a Saturday. What
 * people did is counted back from today, so yesterday stays yesterday.
 *
 * No gift code is made here. Each plan has the numbers its code would be made
 * under, as every plan has, and the code is made when somebody asks for a link.
 */
const WRITTEN = "2027-10-14", YEAR = "2027-03-01", NEXT_SATURDAY = "2027-10-16", ALLOWANCE = 80;

/** Somebody on the team. `me` is whoever fills the venue: they stay its owner, and look after a few couples too. */
type Who = SampleKey | "me";
type Published = "rounds" | "longs" | "small";

/** Names, the wedding, the day the plan was given, days until they opened it (null: not yet), who looks after them, the layout they chose and when, and how many came. */
const COUPLES: readonly [names: string, wedding: string, given: string, opened: number | null, carer: Who, layout?: Published | null, chosen?: string | null, came?: number][] = [
  ["Ciara & Brian", "2027-05-08", "2027-03-18", 3, "dara"],
  ["Hannah & Gavin", "2027-05-16", "2027-03-07", 6, "siobhan", "longs", "2027-03-30", 124],
  ["Una & Cormac", "2027-05-29", "2027-03-20", 6, "eoghan", "rounds", "2027-04-21", 118],
  ["Saoirse & Ronan", "2027-06-05", "2027-03-21", 3, "siobhan", "rounds", "2027-04-18", 126],
  ["Róisín & Robin", "2027-06-06", "2027-03-25", 6, "dara", null, null, 74],
  ["Anna & Niall", "2027-06-11", "2027-03-21", 3, "me", "longs", "2027-05-23", 131],
  ["Molly & Harry", "2027-06-12", "2027-03-30", 5, "eoghan", "rounds", "2027-05-17", 104],
  ["Aisling & Liam", "2027-06-18", "2027-04-10", 4, "siobhan", "rounds", "2027-04-19", 121],
  ["Sarah & Peter", "2027-06-20", "2027-04-07", 1, "dara", "longs", "2027-04-25", 96],
  ["Eva & Noel", "2027-06-26", "2027-04-06", 5, "siobhan", "longs", "2027-05-31", 133],
  ["Joanne & Paul", "2027-07-10", "2027-04-13", 2, "eoghan", "longs", "2027-06-11", 117],
  ["Megan & Simon", "2027-07-17", "2027-04-22", 3, "siobhan", "small", "2027-06-08", 44],
  ["Muireann & Oisín", "2027-07-22", "2027-04-19", 1, "dara", "rounds", "2027-07-02", 136],
  ["Chloe & Owen", "2027-07-31", "2027-04-20", 4, "siobhan", "longs", "2027-06-25", 128],
  ["Bríd & Diego", "2027-08-05", "2027-05-05", 6, "eoghan", "longs", "2027-07-21", 109],
  ["Holly & Shane", "2027-08-07", "2027-04-25", 3, "siobhan", "small", "2027-07-27", 52],
  ["Julia & Arjun", "2027-08-14", "2027-05-09", 5, "dara", "rounds", "2027-07-23", 122],
  ["Dearbhla & Declan", "2027-08-21", "2027-05-06", 5, "me", "small", "2027-07-29", 47],
  ["Sadhbh & James", "2027-08-28", "2027-05-08", 5, "eoghan", "small", "2027-08-06", 56],
  ["Leah & Ross", "2027-09-04", "2027-05-14", 4, "siobhan", "rounds", "2027-08-14", 148],
  ["Síle & Jack", "2027-09-11", "2027-05-11", 5, "dara", "rounds", "2027-08-12", 155],
  ["Ellen & Aidan", "2027-09-12", "2027-05-22", 6, "siobhan", "longs", "2027-08-21", 134],
  ["Kate & Mark", "2027-09-24", "2027-05-22", 6, "eoghan", null, null, 88],
  ["Zoe & Alan", "2027-09-30", "2027-05-22", 5, "siobhan"],
  ["Alice & Barry", "2027-10-02", "2027-05-21", 2, "dara", "rounds", "2027-08-29", 143],
  ["Gráinne & Tom", "2027-10-09", "2027-05-31", 4, "siobhan", "small", "2027-08-19", 58],
  // Still to marry.
  ["Orla & Conor", "2027-10-16", "2027-06-11", 6, "dara", "rounds", "2027-08-20"],
  ["Aoife & Mark", "2027-10-22", "2027-06-01", 1, "siobhan", "longs", "2027-10-13"],
  ["Lorna & Colm", "2027-10-23", "2027-06-14", 2, "dara", "small", "2027-09-25"],
  ["Clodagh & Tadhg", "2027-10-24", "2027-06-22", 1, "siobhan", "rounds", "2027-09-03"],
  ["Tara & Stephen", "2027-10-30", "2027-06-26", 2, "eoghan"],
  ["Ruth & Hugh", "2027-10-31", "2027-06-16", 5, "me", "rounds", "2027-10-03"],
  ["Mairéad & Tomás", "2027-11-07", "2027-07-03", 4, "dara", "rounds", "2027-09-21"],
  ["Maeve & Kevin", "2027-11-13", "2027-06-28", 6, "siobhan"],
  ["Ailbhe & Ned", "2027-11-27", "2027-07-05", 6, "eoghan", "small", "2027-10-01"],
  ["Nessa & Marcus", "2027-12-10", "2027-06-26", 2, "siobhan", "rounds", "2027-07-14"],
  ["Emma & Cathal", "2027-12-23", "2027-07-13", 4, "dara", "rounds", "2027-08-31"],
  ["Fiona & Chris", "2027-12-31", "2027-07-18", 2, "me", "rounds", "2027-09-24"],
  ["Marta & Luke", "2028-01-08", "2027-07-08", 2, "eoghan", "rounds", "2027-09-10"],
  ["Abbie & Dara", "2028-02-05", "2027-07-13", 1, "siobhan", "longs", "2027-09-03"],
  ["Sinéad & Pádraig", "2028-02-19", "2027-07-27", 4, "dara"],
  ["Beth & Donal", "2028-03-10", "2027-07-20", 5, "siobhan"],
  ["Helen & Emmet", "2028-03-18", "2027-07-29", 6, "eoghan", "longs", "2027-08-30"],
  ["Niamh & David", "2028-03-25", "2027-08-02", 3, "siobhan"],
  ["Amy & Max", "2028-04-07", "2027-09-13", null, "dara"],
  ["Isabel & Eoin", "2028-04-09", "2027-08-07", 4, "me"],
  ["Ines & Matt", "2028-04-15", "2027-08-12", 5, "eoghan"],
  ["Jenny & Evan", "2028-04-16", "2027-09-20", null, "siobhan"],
  ["Lucy & Rory", "2028-05-12", "2027-08-18", 5, "dara"],
  ["Lily & Pawel", "2028-05-21", "2027-08-16", 4, "siobhan", "rounds", "2027-09-15"],
  ["Katie & Ruairí", "2028-06-09", "2027-09-29", null, "eoghan"],
  ["Eimear & Sam", "2028-06-10", "2027-08-22", 6, "me"],
  ["Clíona & Keith", "2028-06-17", "2027-08-26", 2, "dara", "longs", "2027-08-30"],
  ["Claire & Ben", "2028-06-24", "2027-10-02", null, "siobhan"],
  ["Laura & Killian", "2028-06-30", "2027-09-07", 2, "eoghan", "rounds", "2027-09-23"],
  ["Deirdre & Conor", "2028-07-01", "2027-10-05", null, "siobhan"],
  ["Priya & Fergal", "2028-07-08", "2027-09-16", 4, "dara", "small", "2027-10-06"],
  ["Tess & Senan", "2028-07-14", "2027-10-08", null, "siobhan"],
  ["Grace & Daniel", "2028-07-15", "2027-10-11", null, "eoghan"],
  ["Caoimhe & Finbar", "2028-07-16", "2027-10-13", null, "siobhan"],
  ["Orlaith & Garrett", "2028-07-22", "2027-10-12", null, "dara"],
];
/** What the team has written down about some of them. No days or months, since those move. */
const NOTES: Readonly<Record<string, string>> = {
  "Sarah & Peter": "Lovely to deal with. They left the flowers for the front hall.",
  "Alice & Barry": "Finished with a singalong. The piano was moved back the next morning.",
  "Orla & Conor": "The band loads in from two. Orla’s grandmother would like the table nearest the door.",
  "Aoife & Mark": "They want to dance between courses, so keep the long tables clear of the floor.",
  "Lorna & Colm": "Their hearts are set on the orangery. If the number keeps growing, show them the ballroom.",
  "Clodagh & Tadhg": "Four high chairs, and somewhere quiet for a pram.",
  "Ruth & Hugh": "The ceremony is here too, at two. The chairs are turned for dinner by four.",
  "Mairéad & Tomás": "Speeches before dinner. They are bringing their own microphone.",
  "Ailbhe & Ned": "Asked for one more table by the windows. The new room is with them.",
  "Fiona & Chris": "Most of their guests are staying the night before as well.",
  "Sinéad & Pádraig": "Coming to see both rooms before they choose.",
  "Beth & Donal": "Donal’s sister is making the cake. It needs a table of its own, away from the dance floor.",
  "Amy & Max": "Met them at the open day. Ring if they have not opened their plan soon.",
  "Eimear & Sam": "An outdoor ceremony if it is dry. The orangery if not.",
  "Priya & Fergal": "Their photographer would like the orangery to herself for an hour before dinner.",
};

const windows = (y: number, wall: "n" | "s", w: number, xs: number[]): Fixture[] => xs.map((x) => ({ kind: "window", x, y, w, wall }));
const BALLROOM: Room = { id: "sample-ballroom", name: "The Ballroom", w: 26, h: 15, fixtures: [
  ...windows(0, "n", 2.6, [3, 7.5, 18.5, 23]), { kind: "door", x: 13, y: 15, w: 2.4, wall: "s" }, { kind: "door", x: 26, y: 12.6, w: 1.2, wall: "e" }, { kind: "fire", x: 0, y: 7.5, w: 2.4, wall: "w" },
] };
const ORANGERY: Room = { id: "sample-orangery", name: "The Orangery", w: 18, h: 10, fixtures: [
  ...windows(0, "n", 2.4, [3, 6.6, 11.4, 15]), ...windows(10, "s", 2.4, [4, 14]), { kind: "door", x: 0, y: 5, w: 1.8, wall: "w" },
] };
const FURNITURE: Readonly<Record<string, Item[]>> = {
  [BALLROOM.id]: [{ id: "dance", kind: "dance", x: 13, y: 5.8, w: 6, h: 4.4 }, { id: "band", kind: "band", x: 24, y: 2, w: 3, h: 2.2 }, { id: "bar", kind: "bar", x: 2.6, y: 1.1, w: 3.6, h: 1 }],
  [ORANGERY.id]: [{ id: "bar", kind: "bar", x: 16.4, y: 8.9, w: 2.4, h: 0.9 }],
};
const setOut = (room: Room, style: Style, guests: number): Plan => ({ tables: arrange(room, FURNITURE[room.id]!, style, guests), items: FURNITURE[room.id]! });

/** `out` is every version couples have been offered, with the day and how many it seats. A layout without one is still a draft. */
type Sample = { key: Published | "mixed" | "supper"; room: Room; name: string; note: string; style: Style; canMove: boolean; by: Who; begun: string; out: readonly [on: string, guests: number][]; draft?: number; asked?: { by: Who; on: string } };
const LAYOUTS: readonly Sample[] = [
  { key: "rounds", room: BALLROOM, name: "Rounds of ten", note: "The classic. Everyone can see the top table, and the floor opens after dinner.", style: "rounds", canMove: true, by: "dara", begun: "2027-03-08", out: [["2027-03-10", 130], ["2027-05-18", 140], ["2027-08-02", 160]] },
  { key: "longs", room: BALLROOM, name: "Long tables", note: "Banquet style, running down from the dance floor. Best for a loud, late dinner.", style: "longs", canMove: true, by: "dara", begun: "2027-03-12", out: [["2027-03-16", 138]] },
  { key: "small", room: ORANGERY, name: "By the windows", note: "For smaller weddings, with daylight on both sides.", style: "rounds", canMove: false, by: "dara", begun: "2027-03-09", out: [["2027-03-10", 48], ["2027-07-20", 58]] },
  { key: "mixed", room: BALLROOM, name: "Longs and rounds", note: "Family on the long tables in the middle, friends on rounds at the sides.", style: "mixed", canMove: true, by: "siobhan", begun: "2027-09-28", out: [], draft: 150, asked: { by: "siobhan", on: "2027-10-13" } },
  { key: "supper", room: ORANGERY, name: "Winter supper", note: "Three long tables and candlelight, for weddings of about 40.", style: "longs", canMove: true, by: "eoghan", begun: "2027-10-04", out: [], draft: 44 },
];

const between = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
/** The same numbers every time, so every test venue is filled with the same season. */
const chances = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

type PlanRow = typeof organisationPlans.$inferInsert;
type EventRow = typeof organisationEvents.$inferInsert;

/** Every row of the season, for this venue and this day. Nothing is read or written here. */
export function sampleSeason({ organisation: o, member }: Seat, now: number) {
  const today = irishDay(now), back = Math.floor(between(today, NEXT_SATURDAY) / 7) * 7;
  const wed = (day: string) => plus(day, -back), start = wed(YEAR);
  const did = (day: string) => { const d = plus(today, between(WRITTEN, day)); return d < start ? start : d; };
  const at = (day: string, minutes = 0) => Date.parse(`${day}T09:00:00Z`) + minutes * 60_000;
  const mine = { organisationId: o.id };

  const ids = { me: member.id } as Record<Who, string>;
  const team = (Object.keys(SAMPLE_TEAM) as SampleKey[]).map((key) => {
    const p = SAMPLE_TEAM[key]; ids[key] = newId("om");
    return { id: ids[key], ...mine, userId: sampleUser(o.id, key), role: p.role, lastSeenOn: did(p.seen), createdAt: at(did(p.joined)) };
  });
  const asked = did("2027-10-12");
  const invitation = { id: newId("oi"), ...mine, email: sampleMail(o, "weddings"), role: "coordinator" as const, tokenHash: hashInviteToken(newInviteToken()), invitedBy: ids.me, createdAt: at(asked), expiresAt: at(plus(asked, 7)) };

  const events: EventRow[] = [];
  /** Later lines happened later in the same day. */
  const log = (day: string, kind: string, detail: RecordDetail = {}, by: { who?: Who; plan?: string } = {}) => {
    events.push({ id: newId("oe"), ...mine, kind, detail: JSON.stringify(detail), actorMemberId: by.who ? ids[by.who] : null, planId: by.plan ?? null, createdAt: at(day, events.length) });
  };
  for (const room of [BALLROOM, ORANGERY]) log(did("2027-03-02"), "room_added", { name: room.name }, { who: "me" });
  log(did("2027-03-04"), "seal_used", {}, { who: "me" });
  for (const key of Object.keys(SAMPLE_TEAM) as SampleKey[]) {
    const { role, joined } = SAMPLE_TEAM[key];
    log(did(plus(joined, -1)), "invited", { n: 1, role }, { who: "me" }); log(did(joined), "joined", { role }, { who: key });
  }

  const rooms = [BALLROOM, ORANGERY].map((room, i) => ({ ...mine, id: room.id, data: JSON.stringify(room), createdAt: at(did("2027-03-02"), i), updatedAt: at(did("2027-03-02"), i) }));
  const versions: (typeof organisationLayoutVersions.$inferInsert)[] = [];
  const publish = (layoutId: string, version: number, publishedOn: string, snapshot: Omit<Snapshot, "version" | "on">) => { versions.push({ ...mine, layoutId, version, publishedOn, snapshot: JSON.stringify(snapshot) }); };
  const layoutId = (key: Sample["key"]) => `sample-${key}`;
  const layouts: (typeof organisationLayouts.$inferInsert)[] = LAYOUTS.map((l) => {
    const { room, name, note, canMove } = l;
    log(did(l.begun), "layout_started", {}, { who: l.by });
    l.out.forEach(([on, guests], i) => {
      publish(layoutId(l.key), i + 1, did(on), { plan: setOut(room, l.style, guests), room, name, note, canMove });
      log(did(on), "layout_published", { name, version: i + 1 }, { who: "dara" });
    });
    const [last, guests] = l.out.at(-1) ?? [l.begun, l.draft!];
    return {
      ...mine, id: layoutId(l.key), roomId: room.id, name, note, canMove, plan: JSON.stringify(setOut(room, l.style, guests)), offered: l.out.length > 0, publishedVersion: l.out.length || null,
      askedOn: l.asked ? did(l.asked.on) : null, askedByMemberId: l.asked ? ids[l.asked.by] : null, revision: l.out.length * 2 + 1, createdAt: at(did(l.begun)), updatedAt: at(did(last)),
    };
  });

  const plans = COUPLES.map(([names, wedding, given, opened, carer, layout, chosen, came], i): PlanRow & { id: string; startedOn: string | null; weddingDate: string } => {
    const [nameA, nameB] = names.split(" & ") as [string, string], id = newId("op"), weddingDate = wed(wedding);
    // Someone who had not joined yet did not give it.
    log(did(given), "plan_given", {}, { who: carer === "me" || SAMPLE_TEAM[carer].joined <= given ? carer : "dara", plan: id });
    const room = layout && chosen ? LAYOUTS.find((l) => l.key === layout)! : null;
    if (room) log(did(chosen!), "couple_chose", { name: room.name }, { plan: id });
    const sentOn = came ? plus(weddingDate, -7 - (i % 4)) : null;
    if (came) log(sentOn!, "count_sent", { n: came }, { plan: id });
    return {
      id, ...mine, requestKey: `sample-${i + 1}`, ...newIssuanceIds(), nameA, nameB, weddingDate, carerMemberId: ids[carer], notes: NOTES[names] ?? null,
      email: `${names.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(" & ", ".")}@mail.example`, phone: i % 2 ? null : `01 555 0${116 + i}`,
      createdAt: at(did(given), i), startedOn: opened === null ? null : did(plus(given, opened)),
      // The version that was out on the day they chose.
      ...(room ? { layoutId: layoutId(room.key), layoutVersion: room.out.filter(([on]) => on <= chosen!).length, layoutOn: did(chosen!) } : {}),
      ...(came ? { coming: came, sentCount: came, sentOn } : {}),
    };
  });

  // What is going on just now, with the couples who marry next.
  const couple = (names: string) => plans[COUPLES.findIndex(([n]) => n === names)]!;
  const sent = (names: string, n: number, on: string, was?: number) => { Object.assign(couple(names), { coming: n, sentCount: n, sentOn: did(on), sentWas: was ?? null }); log(did(on), "count_sent", { n }, { plan: couple(names).id }); };
  Object.assign(couple("Nessa & Marcus"), { offerLayoutId: layoutId("rounds"), offerVersion: 3, offerOn: did("2027-08-02") });
  log(did("2027-08-03"), "couple_no", {}, { plan: couple("Julia & Arjun").id });
  log(did("2027-10-05"), "count_sent", { n: 57 }, { plan: couple("Lorna & Colm").id });
  Object.assign(couple("Ruth & Hugh"), { coming: 96 });
  log(did("2027-10-07"), "count_set", { n: 96 }, { who: "me", plan: couple("Ruth & Hugh").id });
  sent("Orla & Conor", 152, "2027-10-08");
  const theirs = couple("Ailbhe & Ned"), own = { plan: setOut(ORANGERY, "rounds", 70), room: ORANGERY, name: "Ailbhe & Ned", note: "", canMove: false }, ownSent = did("2027-10-10");
  layouts.push({ ...mine, id: `p${theirs.id}`, roomId: ORANGERY.id, name: own.name, note: "", canMove: false, plan: JSON.stringify(own.plan), offered: false, onlyPlanId: theirs.id, publishedVersion: 1, revision: 2, createdAt: at(ownSent), updatedAt: at(ownSent) });
  publish(`p${theirs.id}`, 1, ownSent, own); Object.assign(theirs, { offerLayoutId: `p${theirs.id}`, offerVersion: 1, offerOn: ownSent });
  log(ownSent, "own_sent", {}, { who: "eoghan", plan: theirs.id });
  log(did("2027-10-11"), "plan_link", {}, { who: "siobhan", plan: couple("Jenny & Evan").id });
  for (const names of ["Clodagh & Tadhg", "Tara & Stephen"]) Object.assign(couple(names), { comingAskedOn: asked });
  log(asked, "count_asked", { n: 2 }, { who: "siobhan" });
  log(asked, "invited", { n: 1, role: invitation.role }, { who: "me" });
  for (const l of LAYOUTS) if (l.asked) log(did(l.asked.on), "layout_asked", { name: l.name }, { who: l.asked.by });
  sent("Lorna & Colm", 64, "2027-10-13", 57);

  const seal = cleanSeal({ mark: { id: "oak", name: "Oak and acorns" }, border: "name", line: "Est. 1824", name: o.name }, o.name);
  return { start, team, invitation, rooms, layouts, versions, plans, events, use: usedDays(o.id, plans, start, today), seal };
}

/**
 * Which couples opened which tools, on each day of the year so far. Most plan
 * at the start of the week, a few are there nearly every day, and the summer is quieter.
 */
function usedDays(organisationId: string, plans: readonly { id: string; startedOn: string | null; weddingDate: string }[], start: string, today: string) {
  const chance = chances(29), taste = new Map(plans.map((p) => [p.id, { all: chance(), ...Object.fromEntries(TOOLS.map((t) => [t, chance()])) } as Record<string, number>]));
  const share = { guests: 0.62, tasks: 0.55, timeline: 0.44, seating: 0.33, money: 0.29 }, days = between(start, today);
  const some = (from: readonly string[], n: number, by: string, steady: number) => from.map((id) => ({ id, k: taste.get(id)![by]! * steady + chance() })).sort((a, b) => b.k - a.k).slice(0, n).map((x) => x.id);
  const rows: (typeof organisationUseDays.$inferInsert)[] = [];
  for (let i = 0; i <= days; i++) {
    const day = plus(start, i), open = plans.filter((p) => p.startedOn && p.startedOn <= day && p.weddingDate >= day).map((p) => p.id);
    const many = open.length * [0.62, 0.6, 0.5, 0.44, 0.36, 0.2, 0.16][new Date(`${day}T00:00:00Z`).getUTCDay()]! * (0.72 + chance() * 0.56) * (i > 150 && i < 170 ? 0.62 : 1) * (i === days ? 0.7 : 1);
    const here = some(open, Math.round(many), "all", 1.6), busy = new Set<string>();
    for (const tool of TOOLS) for (const planId of some(here, Math.round(here.length * share[tool] * (0.7 + chance() * 0.6) * (tool === "seating" ? 0.4 + i / days : 1)), tool, 0.9)) { rows.push({ organisationId, planId, day, tool }); busy.add(planId); }
    // Whoever was here opened something.
    for (const planId of here) if (!busy.has(planId)) rows.push({ organisationId, planId, day, tool: "tasks" });
  }
  return rows;
}

/** A test venue, and its owner. Nothing a browser sends can make a real venue pass. */
export const fillable = ({ organisation, member }: Seat) => organisation.environment === "internal_test" && member.role === "owner";
const ROWS = 500;

/**
 * Fills the caller's own test venue, all or nothing, and only while it has no
 * couples. The season is made first, so the database is held only while it is
 * written. Returns how many rows that was.
 */
export async function fillTestVenue(db: VenueDb, who: { userId: string | null; operator: boolean }, now = Date.now()): Promise<number> {
  const no = () => refuse("forbidden", "Only an operator can do this, in a test venue they own.");
  const seat = who.operator && who.userId ? await seatOf(db, who.userId) : null;
  if (!seat || !fillable(seat)) return no();
  const s = sampleSeason(seat, now), org = seat.organisation.id;
  return db.transaction(async (tx) => {
    const still = await seatOf(tx as unknown as VenueDb, who.userId!);
    if (!still || !fillable(still) || still.organisation.id !== org || still.member.id !== seat.member.id) return no();
    const [any] = await tx.select({ id: organisationPlans.id }).from(organisationPlans).where(and(eq(organisationPlans.organisationId, org), isNull(organisationPlans.withdrawnAt))).limit(1);
    if (any) return refuse("invalid", "There are couples here already, so nothing was changed.");
    const o = still.organisation, startsAt = Date.parse(`${s.start}T00:00:00Z`);
    await tx.update(organisations).set({
      allowance: ALLOWANCE, joinedOn: s.start, eligibilityStartsAt: Math.min(o.eligibilityStartsAt, startsAt), updatedAt: now,
      // A seal somebody has already chosen stays.
      ...(o.sealLive ? {} : { sealLive: JSON.stringify(s.seal), sealVersion: o.sealVersion + 1 }),
    }).where(eq(organisations.id, org));
    // Whoever fills it has been here since the first day.
    await tx.update(organisationMembers).set({ createdAt: startsAt }).where(and(eq(organisationMembers.organisationId, org), eq(organisationMembers.id, still.member.id)));
    await tx.update(organisationEvents).set({ createdAt: startsAt }).where(and(eq(organisationEvents.organisationId, org), eq(organisationEvents.actorMemberId, still.member.id), eq(organisationEvents.kind, "joined")));
    await tx.insert(organisationMembers).values(s.team);
    await tx.insert(organisationInvitations).values(s.invitation).onConflictDoNothing();
    await tx.insert(organisationRooms).values(s.rooms);
    await tx.insert(organisationLayouts).values(s.layouts);
    await tx.insert(organisationLayoutVersions).values(s.versions);
    await tx.insert(organisationPlans).values(s.plans);
    await tx.insert(organisationEvents).values(s.events);
    for (let i = 0; i < s.use.length; i += ROWS) await tx.insert(organisationUseDays).values(s.use.slice(i, i + ROWS));
    return s.team.length + 1 + s.rooms.length + s.layouts.length + s.versions.length + s.plans.length + s.events.length + s.use.length;
  }, { behavior: "immediate" });
}
