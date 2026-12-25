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
type Day = Readonly<{ given: readonly Named[]; noChair?: readonly unknown[]; list: readonly Readonly<{ id: string; who: readonly Named[]; book?: Readonly<{ who?: string }> | null }>[] }>;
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
  if (making) return { state: "making", tabs: [{ name: "On your list", n: f.guests + f.two, mark: "notInvited" }], ring };
  const first = f.waiting ? "waiting" : f.notInvited ? "notInvited" : "yes";
  const tab = (mark: NonNullable<ToolsTab["mark"]>, name: string, n: number): ToolsTab => ({ name, n, mark, ...(mark === first && { on: true }) });
  return { state: "list", ring, tabs: [tab("waiting", "No reply yet", f.waiting), tab("yes", "Coming", f.coming), tab("no", "Can't come", f.no), ...(f.notInvited ? [tab("notInvited", "Not invited yet", f.notInvited)] : [])] };
}

function moneyRow(W: Wedding): ToolsRows["money"] {
  const S = moneyFor(W), f = M.facts(S), due = M.duePays(S).length;
  return { over: f.budget == null && !f.costs ? "asks" : f.budget == null || !f.cost ? "sum" : "bar", tabs: [{ name: "Costs", on: true, ...(f.costs && { n: f.costs }) }, { name: "Payments", ...(due && { n: due }) }] };
}

/** After the day itself come those who look after most of it, whoever has the sheet first. A wide window has room for three of them. */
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
  return { tabs: [{ name: "The day", n: S.list.length, on: true }, ...carers.slice(0, 3).map(({ name, n }, i) => ({ name: short(name), n, ...(i === 2 && { wide: true as const }) })), ...(open ? [{ name: "Still open", n: open }] : [])] };
}
