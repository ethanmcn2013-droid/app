/**
 * Money's budget figures and the Budget list's groups, pure so they can be
 * tested on their own. money-model re-exports them.
 *
 * The Budget list's groups. Every cost the totals count is listed: a cost
 * whose category is not one of the five named groups (an old or hand-edited
 * row) is listed under "Other", after them, never left out.
 */
import type { Cost } from "./suite-demo";

export const BUDGET_CATEGORIES: readonly Cost["category"][] = ["Venue and food", "Photos and music", "Look and feel", "Ceremony and extras", "Just in case"];

export const OTHER_GROUP = "Other";

export type BudgetGroup<C> = Readonly<{ name: string; costs: readonly C[] }>;

/** The named groups in order, then "Other"; empty groups are left out. */
export function budgetGroups<C extends Readonly<{ category: string }>>(costs: readonly C[]): BudgetGroup<C>[] {
  const named = new Set<string>(BUDGET_CATEGORIES);
  const groups: BudgetGroup<C>[] = BUDGET_CATEGORIES.map((name) => ({ name, costs: costs.filter((cost) => cost.category === name) }));
  groups.push({ name: OTHER_GROUP, costs: costs.filter((cost) => !named.has(cost.category)) });
  return groups.filter((group) => group.costs.length > 0);
}

export const paidOf = (cost: Cost): number => cost.payments.reduce((total, p) => (p.paid ? total + p.amount : total), 0);

export type Totals = Readonly<{
  planned: number; paid: number; bookedLeft: number; estimates: number; aside: number;
  estimateCount: number; budget: number | null; under: number; over: number; mostlyEstimates: boolean;
}>;

/** Every figure in the budget headline. It counts every cost, whatever its group. */
export function totals(data: Readonly<{ budget: number | null; costs: readonly Cost[] }>): Totals {
  let paid = 0, bookedLeft = 0, estimates = 0, aside = 0, estimateCount = 0;
  for (const cost of data.costs) {
    if (cost.state === "estimate") { estimates += cost.amount; estimateCount += 1; }
    else if (cost.state === "set_aside") aside += cost.amount;
    else {
      const p = Math.min(paidOf(cost), cost.amount);
      paid += p;
      bookedLeft += cost.amount - p;
    }
  }
  const planned = paid + bookedLeft + estimates + aside;
  const gap = data.budget === null ? 0 : data.budget - planned;
  return {
    planned, paid, bookedLeft, estimates, aside, estimateCount, budget: data.budget,
    under: Math.max(0, gap), over: Math.max(0, -gap), mostlyEstimates: planned > 0 && estimates > planned / 2,
  };
}

/** A payment's name as the screens say it. */
export const paymentLabel = (label: string): string => (label === "Balance" ? "Last payment" : label === "Instalment" ? "Part payment" : label);
