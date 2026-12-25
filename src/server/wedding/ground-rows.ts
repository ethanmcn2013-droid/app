import "server-only";

import type { ToolsRows, ToolsTab } from "@/components/app/wedding/tools/ground";
import type { WeddingDoc } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import * as engine from "./tools/engine";
import { moneyFor } from "./tools/rules";

/**
 * The tabs of Guests, Money and Run sheet as they stand when the tool opens:
 * what they are called and what they count, and how many marks Guests' ring
 * has. The page has them in its first picture, before a tool can be drawn
 * (ground.tsx).
 *
 * The numbers come out of the tools' own rules. Which tabs there are is theirs
 * too: `tabsOf`, `making` and `standing` in wedding-tools/guests, `tabsEl` in
 * money/view.js, `tabsOf1` in run/day.js. ground-rows.test.ts holds this
 * against what they draw.
 */
export function rowsOf(W: WeddingDoc): ToolsRows | undefined {
  try {
    const wedding = W as unknown as Wedding;
    return { guests: guestsRow(wedding), money: moneyRow(wedding), run: runRow(wedding) };
  } catch {
    // A row that can't be counted comes with the tool. It never keeps them from their wedding.
    return undefined;
  }
}

/** What the tools' rules can do besides what the server asks them otherwise (tools/engine.d.ts). */
type Counts = Readonly<Record<"guests" | "two" | "coming" | "waiting" | "no" | "notInvited" | "seats" | "dinnerMost", number>>;
type Sums = Readonly<{ budget: number | null; cost: number; costs: number }>;
type Named = Readonly<{ id: string; name: string }>;
type Day = Readonly<{ asks?: string | null; given: readonly Named[]; noChair?: readonly unknown[]; list: readonly Readonly<{ id: string; who: readonly Named[]; book?: Readonly<{ who?: string }> | null }>[] }>;
const { G, M, Run } = engine as unknown as Readonly<{
  G: { facts(S: engine.GuestsPlan): Counts };
  M: { facts(S: engine.MoneyPlan): Sums; duePays(S: engine.MoneyPlan): readonly unknown[] };
  Run: { dayOf(W: Wedding): Day };
}>;

function guestsRow(W: Wedding): ToolsRows["guests"] {
  const S = engine.guestsOf(W), f = G.facts(S), people = S.households.flatMap((h) => h.people), making = !S.households.some((h) => h.sent) && !people.some((p) => p.reply);
  // The two of them have a mark as well, and while the list is made so has every chair that is still free.
  const ring = { of: 2 + people.length + (making ? Math.min(400, Math.max(0, (f.seats || 60) - f.dinnerMost)) : 0), no: people.filter((p) => p.reply === "no").length };
  if (!S.households.length) return { state: "empty", tabs: [{ name: "Who would you like there?" }], ring };
  if (making) return { state: "making", tabs: [{ name: "On your list", n: f.guests + f.two }], ring };
  const first = f.waiting ? "waiting" : f.notInvited ? "notInvited" : "yes";
  const tab = (mark: NonNullable<ToolsTab["mark"]>, name: string, n: number): ToolsTab => ({ name, n, ...(mark !== "notInvited" && { mark }), ...(mark === first && { on: true }) });
  return { state: "list", ring, tabs: [tab("waiting", "No reply yet", f.waiting), tab("yes", "Coming", f.coming), tab("no", "Can't come", f.no), ...(f.notInvited ? [tab("notInvited", "Not invited", f.notInvited)] : [])] };
}

function moneyRow(W: Wedding): ToolsRows["money"] {
  const S = moneyFor(W), f = M.facts(S), due = M.duePays(S).length;
  return { over: f.budget == null && !f.costs ? "asks" : f.budget == null || !f.cost ? "sum" : "bar", tabs: [{ name: "Costs", on: true, ...(f.costs && { n: f.costs }) }, { name: "Payments", ...(due && { n: due }) }] };
}

/** How wide the tool's own window is when the ground is this wide (wedding-tools/host/widths.mjs). The ground is 10 px narrower than the page beside the sidebar. */
const windowAt = (ground: number) => Math.max(901, ground + (ground > 1182 ? 258 : ground > 1061 ? 218 : ground > 1037 ? 66 : 58));
/** Where the row can get longer: at each of the widths of a narrow page, and from there on at four. */
const GROUNDS = [...Array.from({ length: 228 }, (_, i) => 834 + i), 1062, 1183, 1443, 1743];

/**
 * After the day itself come those who look after something on it, whoever has
 * the sheet first, and of them as many as there is room for. The others stand
 * behind the last word, "3 more". How many that are is what the tool reckons
 * (`LEFT1` and `tabsOf1` in run/day.js), so its numbers are here once more.
 */
function runRow(W: Wedding): ToolsRows["run"] {
  const S = Run.dayOf(W), all = new Map(S.given.map((g) => [g.id, { name: g.name, n: 0, has: true }]));
  for (const x of S.list) for (const p of x.who) {
    const one = all.get(p.id) ?? { name: p.name, n: 0, has: false };
    all.set(p.id, { ...one, name: one.name || p.name, n: one.n + 1 });
  }
  const carers = [...all.values()].filter((c) => c.name).sort((a, b) => +b.has - +a.has || b.n - a.n);
  const short = (name: string) => {
    const [first, ...rest] = name.split(" ");
    return rest.length && carers.some((c) => c.name !== name && c.name.split(" ")[0] === first) ? `${first} ${rest.at(-1)![0]}.` : first!;
  };
  const open = S.list.filter((x) => (x.book && !x.book.who) || (x.id === "tables" && S.noChair?.length)).length;
  const first = { name: "The day", n: S.list.length, on: true as const }, those = carers.map(({ name, n }) => ({ name: short(name), n })), last = open ? [{ name: "Still open", n: open }] : [];
  const fit = (window: number) => {
    const [size, gap, row, ends] = window > 1700 ? [18, 32, window > 2000 ? 1184 : 1000, 372] : window > 1400 ? [17, 26, 760, 312] : window > 1240 ? [16, 22, 664, 252] : [16, 18, Math.max(440, window - 408), 100];
    const wide = (t: { name: string; n: number }) => [...t.name].length * size * 0.51 + 9 + String(t.n).length * size * 0.6 + gap, sum = (l: readonly { name: string; n: number }[]) => l.reduce((n, t) => n + wide(t), 0);
    let room = row - ends - sum([first, ...last]) + gap, n = 0;
    if (sum(those) <= room) return those.length;
    room -= 6 * size * 0.52 + gap;
    while (n < those.length && wide(those[n]!) <= room) room -= wide(those[n++]!);
    return n;
  };
  const at: { from: number; n: number }[] = [];
  for (const from of GROUNDS) {
    const n = fit(windowAt(from));
    if (at.at(-1)?.n !== n) at.push({ from: at.length ? from : 0, n });
  }
  return { at: at.map(({ from, n }) => ({ from, tabs: [first, ...those.slice(0, n), ...last, ...(n < those.length ? [{ name: `${those.length - n} more`, more: true as const }] : [])] })), print: !S.asks };
}
