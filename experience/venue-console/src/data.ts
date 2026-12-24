/** Everything here is invented: the venue, its people, its couples and every figure. */
import { arrange, type Item, type Plan, type Room } from "./room";
import { MARKS, type SealSpec } from "./marks";

export const TODAY = "2027-10-14";
export const YEAR_START = "2027-03-01";
export const YEAR_END = "2028-02-29";
export const RENEWS = "2028-03-01";
export const ALLOWANCE = 80;
/** A day used by fewer couples than this is never given a number. */
export const FEWEST = 3;
export const VENUE = "Glenmara House";

const DAY = 86_400_000;
export const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const plus = (d: string, n: number) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10);
export const between = (a: string, b: string) => Math.round((ms(b) - ms(a)) / DAY);
const forms = new Map<string, Intl.DateTimeFormat>();
export const show = (d: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) => { const k = JSON.stringify(o); let f = forms.get(k); if (!f) forms.set(k, (f = new Intl.DateTimeFormat("en-IE", { ...o, timeZone: "UTC" }))); return f.format(ms(d)).replace(/ /g, "\u00a0"); };
export const short = (d: string) => show(d, { day: "numeric", month: "short" });
export const weekday = (d: string) => show(d, { weekday: "long" });

export type Role = "owner" | "manager" | "coordinator" | "viewer";
export type Person = { id: string; name: string; email: string; role: Role; joined: string; seen: string; twoStep: boolean; outOn?: string; paused?: boolean };
export type Invite = { id: string; email: string; role: Role; by: string; sent: string };
export type Couple = { id: string; a: string; b: string; date: string | null; email: string; bounced?: string; state: "started" | "waiting" | "bounced"; given: string; started?: string; by: "link" | "email"; carer: string; layout?: { id: string; version: number; on: string }; phone?: string; emailed?: string; offer?: { id: string; version: number; on: string }; coming?: number; asked?: string; sent?: { n: number; on: string; was?: number }; notes?: string };
export type Snapshot = { version: number; on: string; plan: Plan; room: Room; name: string; note: string; canMove: boolean };
export type Layout = { id: string; roomId: string; name: string; note: string; canMove: boolean; plan: Plan; published: Snapshot | null; versions: Snapshot[]; offered: boolean; hand?: boolean; asked?: { who: string; on: string }; guests?: number; only?: string };
export type LogEntry = { id: string; who: string; what: string; on: string };
export type State = {
  v: 8; signedIn: boolean; me: string; light: boolean;
  people: Person[]; invites: Invite[]; couples: Couple[]; rooms: Room[]; layouts: Layout[]; log: LogEntry[];
  seal: SealSpec; sealLive: SealSpec; sealVersion: number; domainJoin: boolean; twoStepAll: boolean;
};

function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

const A = "Orla Aoife Niamh Ciara Sadhbh Emma Laura Megan Clodagh Jenny Roisin Kate Sinead Grace Holly Maeve Eimear Sarah Rachel Amy Hannah Leah Fiona Deirdre Muireann Tara Lucy Anna Zoe Beth Caoimhe Julia Ailbhe Cliona Eva Nora Isabel Una Sile Marta Priya Chloe Ruth Lily Molly Alice Helen Orlaith Dearbhla Nessa Claire Joanne Lorna Ines Saoirse Ellen Abbie Tess Brid Mairead Katie".split(" ");
const B = "Conor Mark Ruairi Declan Eoin Oisin Padraig Liam Marcus Cormac Stephen Daniel Tom Ben Jack Rory Shane David Paul Luke Niall Kevin Brian Colm Fergal Alan Sam James Matt Owen Donal Peter Cathal Ronan Hugh Finbar Joe Killian Aidan Pawel Arjun Max Simon Dara Harry Ned Gavin Tadhg Senan Barry Keith Ross Evan Diego Emmet Noel Chris Robin Tomas Garrett Adam".split(" ");

const people: Person[] = [
  { id: "roisin", name: "Róisín Kehoe", email: "roisin@glenmara.example", role: "owner", joined: "2027-03-01", seen: TODAY, twoStep: true },
  { id: "tomas", name: "Tomás Brennan", email: "tomas@glenmara.example", role: "owner", joined: "2027-03-22", seen: "2027-10-11", twoStep: true },
  { id: "dara", name: "Dara Flynn", email: "dara@glenmara.example", role: "manager", joined: "2027-03-02", seen: TODAY, twoStep: true },
  { id: "siobhan", name: "Siobhán Lacey", email: "siobhan@glenmara.example", role: "coordinator", joined: "2027-04-19", seen: "2027-10-13", twoStep: true },
  { id: "eoghan", name: "Eoghan Mulcair", email: "eoghan@glenmara.example", role: "coordinator", joined: "2027-06-08", seen: "2027-10-12", twoStep: false },
  { id: "pauline", name: "Pauline Hayes", email: "accounts@glenmara.example", role: "viewer", joined: "2027-03-09", seen: "2027-09-30", twoStep: false },
];

export const ROOMS: Room[] = [
  { id: "ballroom", name: "The Ballroom", w: 26, h: 15, fixtures: [
    ...[3, 7.5, 18.5, 23].map((x) => ({ kind: "window" as const, x, y: 0, w: 2.6, wall: "n" as const })),
    { kind: "door", x: 13, y: 15, w: 2.4, wall: "s" }, { kind: "door", x: 26, y: 12.6, w: 1.2, wall: "e" }, { kind: "fire", x: 0, y: 7.5, w: 2.4, wall: "w" }] },
  { id: "orangery", name: "The Orangery", w: 18, h: 10, fixtures: [
    ...[3, 6.6, 11.4, 15].map((x) => ({ kind: "window" as const, x, y: 0, w: 2.4, wall: "n" as const })), ...[4, 14].map((x) => ({ kind: "window" as const, x, y: 10, w: 2.4, wall: "s" as const })),
    { kind: "door", x: 0, y: 5, w: 1.8, wall: "w" }] },
];
const items = (): Item[] => [
  { id: "dance", kind: "dance", x: 13, y: 5.8, w: 6, h: 4.4 }, { id: "band", kind: "band", x: 24, y: 2, w: 3, h: 2.2 }, { id: "bar", kind: "bar", x: 2.6, y: 1.1, w: 3.6, h: 1 },
];
const layoutsSeed = (): Layout[] => {
  const ball = ROOMS[0]!, orang = ROOMS[1]!;
  const make = (id: string, roomId: string, name: string, note: string, plan: Plan, version: number, on: string, canMove = true, before: Plan[] = []): Layout => { const at = (p: Plan, v: number, d: string): Snapshot => ({ version: v, on: d, plan: structuredClone(p), room: structuredClone(ROOMS.find((r) => r.id === roomId)!), name, note, canMove }); const published = version ? at(plan, version, on) : null; return { id, roomId, name, note, canMove, plan, published, offered: !!version, versions: [...before.map((p, i) => at(p, i + 1, ["2027-03-10", "2027-05-18"][i]!)), ...(published ? [published] : [])] }; };
  const o: Item[] = [{ id: "bar", kind: "bar", x: 16.4, y: 8.9, w: 2.4, h: 0.9 }];
  return [
    make("rounds", "ballroom", "Rounds of ten", "The classic. Everyone can see the top table, and the floor opens after dinner.", { tables: arrange(ball, items(), "rounds", 160), items: items() }, 3, "2027-08-02", true, [130, 140].map((n) => ({ tables: arrange(ball, items(), "rounds", n), items: items() }))),
    make("longs", "ballroom", "Long tables", "Banquet style, running down from the dance floor. Best for a loud, late dinner.", { tables: arrange(ball, items(), "longs", 138), items: items() }, 1, "2027-06-14"),
    make("mixed", "ballroom", "Longs and rounds", "Family on the long tables in the middle, friends on rounds at the sides.", { tables: arrange(ball, items(), "mixed", 150), items: items() }, 0, ""),
    make("small", "orangery", "By the windows", "For smaller weddings, with daylight on both sides.", { tables: arrange(orang, o, "rounds", 58), items: o }, 2, "2027-07-20", false, [{ tables: arrange(orang, o, "rounds", 48), items: o }]),
  ];
};

function couplesSeed(): Couple[] {
  const r = rng(71), out: Couple[] = []; const carers = ["dara", "siobhan", "eoghan", "siobhan"];
  // Weddings fall on Thursdays to Sundays, thick in summer, thinner in winter.
  const days: string[] = [];
  for (let d = "2027-05-06"; d < "2028-10-01"; d = plus(d, 1)) { const w = new Date(ms(d)).getUTCDay(), m = +d.slice(5, 7); const base = [0.09, 0, 0, 0, 0.1, 0.36, 0.58][w]!; if (r() < base * ([0.35, 0.4, 0.5, 0.7, 1, 1.25, 1.2, 1.25, 1.15, 0.85, 0.45, 0.75][m - 1]!)) days.push(d); }
  const picked = days.filter((d) => !["2027-10-16", "2027-10-22", "2027-10-30", "2027-11-13"].includes(d)).slice(0, 57).concat(["2027-10-16", "2027-10-22", "2027-10-30", "2027-11-13"]).sort();
  const next = picked.indexOf("2027-10-16");
  picked.forEach((date, i) => {
    const k = (i * 17 + 3) % 61; const given = plus(YEAR_START, Math.min(220, 2 + Math.round((i / 61) * 200 + r() * 18)));
    const past = i <= next + 14; const chose = past ? r() < 0.8 : r() < 0.4; const lid = ["rounds", "longs", "rounds", "small"][Math.floor(r() * 4)]!;
    const version = lid === "rounds" ? (i % 5 === 0 ? 2 : 3) : lid === "small" ? 2 : 1;
    out.push({ id: `c${i}`, a: A[k]!, b: B[(k * 5 + 7) % 61]!, email: `couple${i + 1}@mail.example`, date, state: "started", given, started: plus(given, 1 + Math.floor(r() * 6)), by: r() < 0.6 ? "link" : "email", carer: carers[i % 4]!, layout: chose ? { id: lid, version, on: plus(date < TODAY ? date : TODAY, -Math.floor(r() * 60) - 6) } : undefined });
  });
  Object.assign(out[next]!, { a: "Orla", b: "Conor", phone: "01 555 0142", carer: "dara", coming: 152, sent: { n: 152, on: "2027-10-08" }, state: "started", layout: { id: "rounds", version: 3, on: "2027-08-20" } });
  const dupe = out.findIndex((c, i) => i !== next && c.a === "Orla"); if (dupe >= 0) out[dupe]!.a = "Aisling";
  Object.assign(out[next + 1]!, { a: "Aoife", b: "Mark", layout: { id: "longs", version: 1, on: "2027-10-13" } });
  const d2 = out.findIndex((c, i) => i !== next + 1 && c.a === "Aoife"); if (d2 >= 0) out[d2]!.a = "Gráinne";
  // One couple has just sent a number their room does not hold.
  const small = out.find((c) => c.a === "Lorna" && c.date! >= TODAY); if (small) Object.assign(small, { coming: 64, sent: { n: 64, on: plus(TODAY, -1) } });
  // Eight not started yet, one of them because the email bounced.
  [60, 58, 57, 55, 53, 50, 47, 44, 59].forEach((i, n) => { const c = out[i]!; c.state = n === 1 ? "bounced" : "waiting"; c.started = undefined; c.layout = undefined; c.given = plus(TODAY, -[2, 3, 6, 9, 12, 15, 24, 31, 1][n]!); if (n === 1) { c.by = "email"; c.bounced = c.email; } });
  return out;
}

export function seed(): State {
  const seal: SealSpec = { mark: { ...MARKS[0]! }, border: "line", line: "Est. 1824", name: VENUE };
  return {
    v: 8, signedIn: false, me: "roisin", light: false, people: structuredClone(people), rooms: structuredClone(ROOMS), layouts: layoutsSeed(), couples: couplesSeed(),
    invites: [{ id: "i1", email: "weddings@glenmara.example", role: "coordinator", by: "roisin", sent: "2027-10-12" }],
    seal, sealLive: structuredClone(seal), sealVersion: 1, domainJoin: false, twoStepAll: false,
    log: [{ id: "g0", who: `couple:${couplesSeed().find((c) => c.a === "Lorna" && c.date! >= TODAY)?.id ?? ""}`, what: "sent their final number, 64", on: plus(TODAY, -1) },
      { id: "l1", who: "dara", what: "gave a plan", on: "2027-10-13" }, { id: "l2", who: "roisin", what: "invited weddings@glenmara.example as a coordinator", on: "2027-10-12" },
      { id: "l3", who: "siobhan", what: "sent a plan again", on: "2027-10-11" }, { id: "l4", who: "dara", what: "published Rounds of ten, version 3", on: "2027-08-02" },
      { id: "l5", who: "roisin", what: "published the seal", on: "2027-03-04" }],
  };
}

// ── Activity: totals across every couple, never one couple ──
export const TOOLS = [
  { id: "guests", label: "Guests", share: 0.62, month: 0.88 }, { id: "tasks", label: "Tasks", share: 0.55, month: 0.84 }, { id: "timeline", label: "Timeline", share: 0.44, month: 0.74 },
  { id: "seating", label: "Seating", share: 0.33, month: 0.6 }, { id: "money", label: "Money", share: 0.29, month: 0.52 },
] as const;
export type ToolId = (typeof TOOLS)[number]["id"] | "all";
/** Couples with an open plan and a wedding still to come. Nobody who has married is counted as planning. */
export const planning = (couples: readonly Couple[], on = TODAY) => couples.filter((c) => c.started && c.started <= on && c.date && c.date >= on).length;
const sample = couplesSeed();
export const monthCount = (tool: ToolId) => Math.round(planning(sample) * (tool === "all" ? 0.96 : TOOLS.find((t) => t.id === tool)!.month));
export const weekCount = () => { const d = heat("all").filter((x) => x.past).slice(-7); return Math.min(monthCount("all"), Math.max(...d.map((x) => x.count)) + 2); };
export type HeatDay = { date: string; past: boolean; count: number };
const heatCache = new Map<ToolId, HeatDay[]>();
export function heat(tool: ToolId): HeatDay[] {
  const kept = heatCache.get(tool); if (kept) return kept;
  const r = rng(29), n = between(YEAR_START, YEAR_END) + 1, now = between(YEAR_START, TODAY); const t = TOOLS.findIndex((x) => x.id === tool), r2 = rng(100 + t * 13);
  const out = Array.from({ length: n }, (_, i): HeatDay => {
    const date = plus(YEAR_START, i), w = new Date(ms(date)).getUTCDay(); const open = planning(sample, date);
    const lull = i > 150 && i < 170 ? 0.62 : 1; const all = Math.round(open * [0.62, 0.6, 0.5, 0.44, 0.36, 0.2, 0.16][w]! * (0.72 + r() * 0.56) * lull * (i === now ? 0.7 : 1));
    const k = r2(); const count = tool === "all" ? all : Math.round(all * TOOLS[t]!.share * (0.7 + k * 0.6) * (tool === "seating" ? 0.4 + i / now : 1));
    return { date, past: i <= now, count: i <= now ? count : 0 };
  });
  heatCache.set(tool, out); return out;
}

// ── Roles ──
export type Action = "couples" | "give" | "draft" | "publish" | "seal" | "team" | "owners";
export const ROLES: { id: Role; label: string; line: string; can: Action[] }[] = [
  { id: "owner", label: "Owner", line: "Everything, including other owners and the account.", can: ["couples", "give", "draft", "publish", "seal", "team", "owners"] },
  { id: "manager", label: "Manager", line: "Runs the console day to day. Cannot change owners.", can: ["couples", "give", "draft", "publish", "seal", "team"] },
  { id: "coordinator", label: "Coordinator", line: "Gives plans, looks after couples and drafts layouts.", can: ["couples", "give", "draft"] },
  { id: "viewer", label: "Viewer", line: "Sees activity and published layouts. No couples.", can: [] },
];
export const ACTIONS: { id: Action | "activity"; label: string }[] = [
  { id: "activity", label: "See activity and published layouts" }, { id: "couples", label: "See the couples" }, { id: "give", label: "Give, resend and withdraw plans" }, { id: "draft", label: "Draft room layouts" },
  { id: "publish", label: "Publish layouts to couples" }, { id: "seal", label: "Change the seal" }, { id: "team", label: "Invite and manage people" }, { id: "owners", label: "Add, change and remove owners" },
];
export const roleOf = (id: Role) => ROLES.find((r) => r.id === id)!;
export const can = (role: Role, a: Action) => roleOf(role).can.includes(a);
