import assert from "node:assert/strict";
import test from "node:test";
import { budgetCoverageLine, currencyOf, currencySign, formatCents, formatMoney, isCoupleCurrency, isProjectCurrency } from "./money";

test("amounts carry the project currency's sign, and euro when unset", () => {
  assert.equal(formatCents(1_840_000, "EUR"), "€18,400");
  assert.equal(formatCents(1_840_000, "GBP"), "£18,400");
  assert.equal(formatCents(120_050, "GBP"), "£1,200.50");
  assert.equal(formatCents(120_050, "USD"), "US$1,200.50");
  // Unset or unknown currency reads in the euro default.
  assert.equal(formatCents(120_000, null), "€1,200");
  assert.equal(formatCents(120_000, "ZZZ"), "€1,200");
  // A column of figures keeps both digits, so the points line up.
  assert.equal(formatCents(120_000, "GBP", { aligned: true }), "£1,200.00");
  assert.equal(formatMoney("GBP")(4500), "£4,500");
  assert.equal(formatMoney("EUR")(4500), "€4,500");
});

test("the sign is the only thing a change of currency changes", () => {
  for (const cents of [1, 99, 100, 120_050, 1_840_000, 99_999_999]) {
    const digits = (currency: string) => formatCents(cents, currency).replace(currencySign(currency), "");
    assert.equal(digits("GBP"), digits("EUR"));
  }
});

test("the project's own choice wins, then the wedding's, then euro", () => {
  assert.equal(currencyOf({ project: null, wedding: null }), "EUR");
  assert.equal(currencyOf({ project: null, wedding: "GBP" }), "GBP");
  assert.equal(currencyOf({ project: "GBP", wedding: "EUR" }), "GBP");
  assert.equal(currencyOf({ project: "EUR", wedding: "GBP" }), "EUR");
  assert.equal(currencyOf({ project: "USD", wedding: "EUR" }), "USD");
  assert.equal(currencyOf({ project: "ZZZ", wedding: "GBP" }), "GBP");
});

test("a couple chooses euro or pound; an older code is recognised, not offered", () => {
  assert.deepEqual(["EUR", "GBP", "USD", "BTC", null].map(isCoupleCurrency), [true, true, false, false, false]);
  assert.deepEqual(["EUR", "GBP", "USD", "BTC", null].map(isProjectCurrency), [true, true, true, false, false]);
});

test("the roll-up leads with coverage and never fakes a total", () => {
  assert.equal(
    budgetCoverageLine({
      summedCents: 1_840_000,
      costedCount: 12,
      uncostedCount: 31,
      budgetCents: 5_000_000,
      currency: "EUR",
    }),
    "€18,400 of €50,000. 12 tasks costed, 31 without a price.",
  );
  assert.equal(
    budgetCoverageLine({
      summedCents: 90_000,
      costedCount: 1,
      uncostedCount: 0,
      budgetCents: null,
      currency: "GBP",
    }),
    "£900 recorded. 1 task costed.",
  );
  // Nothing costed and no budget: say nothing rather than "€0 of…".
  assert.equal(
    budgetCoverageLine({
      summedCents: 0,
      costedCount: 0,
      uncostedCount: 9,
      budgetCents: null,
      currency: null,
    }),
    null,
  );
});
