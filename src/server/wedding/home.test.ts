import assert from "node:assert/strict";
import { test } from "node:test";
import { PROJECT_PAGE_PATH } from "@/lib/product-urls";
import type { Some, WeddingFigures, WeddingPayment } from "./figures";
import { homeWedding } from "./home";

/**
 * What Home's wedding card says from the first day to the day after, in which
 * order, and where each line leads. Whether the figures are the tools' own is
 * asked in `figures.test.ts`.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/home.test.ts
 */

const nobody: Some = { dinner: 0, evening: 0, only: null };
const nothing = { count: 0, amount: "€0" };

/** As the demo's own wedding has them. */
const MARA: WeddingFigures = {
  today: "2026-07-16", day: "2026-10-03", place: "The Orchard",
  guests: { listed: 81, most: 70, making: false, notInvited: nobody, waiting: { dinner: 10, evening: 2, only: null }, replyBy: "2026-08-14", allIn: false },
  venue: { needs: null, by: "2026-09-19", knows: false },
  seating: { begun: true, standing: { dinner: 3, evening: 0, only: null } },
  money: {
    begun: true, late: nothing, undated: nothing, allPaid: false,
    toPay: [
      { id: "photo-p1", costId: "photo", cost: "Photography", label: "Second payment", amount: "€450", due: "2026-07-24" },
      { id: "outfits-p1", costId: "outfits", cost: "Outfits", label: "The rest", amount: "€750", due: "2026-08-14" },
      { id: "ceremony-p1", costId: "ceremony", cost: "Ceremony", label: "The rest", amount: "€350", due: "2026-08-21" },
      { id: "venue-p1", costId: "venue", cost: "Venue hire", label: "The rest", amount: "€3,000", due: "2026-09-04" },
      { id: "flowers-p1", costId: "flowers", cost: "Flowers", label: "The rest", amount: "€900", due: "2026-09-18" },
      { id: "dinner-p0", costId: "dinner", cost: "Dinner and drinks", label: "All of it", amount: "€6,430", due: "2026-09-19" },
      { id: "photo-p2", costId: "photo", cost: "Photography", label: "The rest", amount: "€900", due: "2026-09-25" },
    ],
  },
};

type More = { [K in keyof WeddingFigures]?: WeddingFigures[K] extends object ? Partial<WeddingFigures[K]> : WeddingFigures[K] };
const figures = ({ guests, venue, seating, money, ...more }: More = {}): WeddingFigures => ({
  ...MARA, ...more, guests: { ...MARA.guests, ...guests }, venue: { ...MARA.venue, ...venue }, seating: { ...MARA.seating, ...seating }, money: { ...MARA.money, ...money },
} as WeddingFigures);
const some = (dinner: number, evening = 0, only: string | null = null): Some => ({ dinner, evening, only });
const bill = (cost: string, amount: string, due: string | null): WeddingPayment => ({ id: `${cost}-1`, costId: cost.toLowerCase(), cost, label: "The rest", amount, due });

const card = (more: More = {}, setDate = true) => homeWedding(figures(more), { id: "ws-000000000001", name: "Mara & Finn" }, { setDate });
const said = (more: More = {}, setDate = true) => card(more, setDate).steps.map(({ text, when, late, href }) => `${text}${when && ` | ${late ? "late: " : ""}${when.replaceAll("\u00a0", " ")}`} > ${href.replace("/mara-and-finn-000001", "")}`);

const DONE: More = {
  guests: { waiting: some(0), notInvited: some(0), allIn: true }, venue: { needs: null, knows: true }, seating: { begun: true, standing: some(0) },
  money: { toPay: [], late: { count: 0, amount: "€0" }, undated: { count: 0, amount: "€0" }, allPaid: true },
};

test("79 days to go: the payment, the replies, a chair for everybody, each with its own page", () => {
  assert.equal(card().countdown, "79 days to go");
  assert.deepEqual(said(), [
    "€450 for Photography | by 24 July > /money?cost=photo",
    "No reply yet: 10 for dinner, 2 more for the evening, | by 14 August > /guests",
    "3 to seat > /seating",
  ]);
});

test("a day has its year only when it is more than eleven months away", () => {
  const paying = (due: string, today: string) => said({ today, day: "2028-05-20", guests: { waiting: some(0) }, seating: { standing: some(0) }, money: { toPay: [bill("Band", "€800", due)] } })[0];
  assert.equal(paying("2027-01-22", "2026-12-25"), "€800 for Band | by 22 January > /money?cost=band", "next year, and four weeks away");
  assert.equal(paying("2027-11-20", "2026-12-25"), "€800 for Band | by 20 November > /money?cost=band");
  assert.equal(paying("2027-12-20", "2026-12-25"), "€800 for Band | by 20 December 2027 > /money?cost=band");
});

test("a wedding with nothing yet begins with the date, the guests and the budget", () => {
  const empty: More = { guests: { listed: 0, most: 2, waiting: some(0), replyBy: null }, venue: { by: null }, seating: { begun: false, standing: some(0) }, money: { begun: false, toPay: [] } };
  assert.deepEqual(said({ ...empty, day: null }), [`Set the date > ${PROJECT_PAGE_PATH}?set=target#wedding-date`, "Add your guests > /guests", "Set your budget > /money"]);
  assert.equal(card({ ...empty, day: null }).countdown, "No date yet");
  // Their partner can't set it: the page it leads to has nothing to press for them.
  assert.deepEqual(said({ ...empty, day: null }, false), ["Add your guests > /guests", "Set your budget > /money"]);
  assert.equal(card({ ...empty, day: null }, false).countdown, "No date yet");
  assert.deepEqual(said(empty), ["Add your guests > /guests", "Set your budget > /money"]);
});

test("while they make the list nobody is told to ask anybody", () => {
  const making: More = { guests: { listed: 23, most: 25, making: true, waiting: some(0), notInvited: some(23) }, seating: { begun: false, standing: some(0) } };
  assert.deepEqual(said(making), ["Finish your guest list, | 25 for dinner so far > /guests", "€450 for Photography | by 24 July > /money?cost=photo"]);
});

test("invitations go before the replies to them, and people are counted as Guests counts them", () => {
  const asked = (waiting: Some, notInvited = some(0)) => said({ guests: { waiting, notInvited }, seating: { standing: some(0) }, money: { toPay: [] } });
  assert.deepEqual(asked(some(10), some(22, 6)), ["Invitation not sent yet: 22 for dinner, 6 more for the evening > /guests", "No reply yet: 10 for dinner, | by 14 August > /guests"]);
  assert.deepEqual(asked(some(1, 0, "Rachel Tierney")), ["No reply yet from Rachel Tierney, | by 14 August > /guests"]);
  assert.deepEqual(asked(some(0, 2)), ["No reply yet: 2 for the evening, | by 14 August > /guests"]);
  assert.deepEqual(asked(some(1, 1)), ["No reply yet: 1 for dinner, 1 more for the evening, | by 14 August > /guests"]);
});

test("what is late says so, and several late payments are one line", () => {
  assert.deepEqual(said({ today: "2026-08-20", money: { late: { count: 2, amount: "€1,200" } } }), [
    "2 payments are late, | late: €1,200 together > /money",
    "No reply yet: 10 for dinner, 2 more for the evening, | late: was due 14 August > /guests",
    "3 to seat > /seating",
  ]);
  assert.equal(said({ today: "2026-07-25", money: { late: { count: 1, amount: "€450" } } })[0], "€450 for Photography | late: was due 24 July > /money?cost=photo");
  assert.equal(said({ today: "2026-07-24" })[0], "€450 for Photography | due today > /money?cost=photo");
  assert.equal(said({ today: "2026-07-23" })[0], "€450 for Photography | due tomorrow > /money?cost=photo");
});

test("a sum is as Money shows it, and one that is a guess begins its sentence", () => {
  const paying = (b: WeddingPayment) => said({ money: { toPay: [b] } })[0];
  assert.equal(paying(bill("Cake", "about €450.50", "2026-07-20")), "About €450.50 for Cake | by 20 July > /money?cost=cake");
  assert.equal(paying(bill("Cake", "£80", "2027-01-20")), "No reply yet: 10 for dinner, 2 more for the evening, | by 14 August > /guests");
});

test("the venue hears the final number, and what changes after it", () => {
  const near: More = { ...DONE, today: "2026-09-15", money: { ...DONE.money, toPay: [bill("Photography", "€900", "2026-09-25")] } };
  assert.deepEqual(said({ ...near, venue: { needs: "number" } }), ["Give The Orchard your final number | by 19 September > /guests", "€900 for Photography | by 25 September > /money?cost=photography"]);
  assert.deepEqual(said({ ...near, today: "2026-09-24", place: "", venue: { needs: "changes" } }), ["Tell your venue what has changed > /guests", "€900 for Photography | due tomorrow > /money?cost=photography"]);
});

test("nobody hears of chairs before they mean anything", () => {
  const chairs = (more: More) => said({ ...DONE, ...more, money: { ...DONE.money }, guests: { ...DONE.guests, allIn: false, waiting: some(0), ...more.guests } }).filter((s) => s.includes("seat"));
  assert.deepEqual(chairs({ seating: { begun: false, standing: some(60) } }), [], "nobody has begun, and replies are still open");
  assert.deepEqual(chairs({ seating: { begun: false, standing: some(60) }, guests: { allIn: true } }), ["60 to seat > /seating"]);
  assert.deepEqual(chairs({ today: "2026-09-10", seating: { begun: false, standing: some(60) } }), ["60 to seat > /seating"]);
  assert.deepEqual(chairs({ seating: { begun: true, standing: some(1, 0, "Tom Ryan") } }), ["Tom Ryan still to seat > /seating"]);
});

test("with nothing to do it says what is done, and no more than that", () => {
  assert.deepEqual(said(DONE), []);
  assert.equal(card(DONE).calm, "Everybody has replied, everybody has a seat and everything is paid.");
  assert.equal(card({ ...DONE, money: { ...DONE.money, allPaid: false } }).calm, "Everybody has replied and everybody has a seat.");
  assert.equal(card({ ...DONE, seating: { begun: false }, money: { ...DONE.money, allPaid: false } }).calm, "Everybody has replied.");
  assert.equal(card({ ...DONE, guests: { ...DONE.guests, listed: 0 } }).calm, "Everything is paid.");
});

test("tomorrow, today and the day after", () => {
  const open: More = { ...DONE, money: { ...DONE.money, allPaid: false, toPay: [bill("Band", "€800", "2026-10-03"), bill("Album", "€300", "2026-10-20")] } };
  assert.equal(card({ ...DONE, today: "2026-10-02" }).countdown, "Tomorrow");
  assert.deepEqual(said({ ...open, today: "2026-10-02" }), ["€800 for Band | due tomorrow > /money?cost=band"]);

  assert.equal(card({ ...DONE, today: "2026-10-03" }).countdown, "Today");
  assert.equal(card({ ...DONE, today: "2026-10-03" }).calm, "Enjoy the day.");
  assert.deepEqual(said({ ...open, today: "2026-10-03" }), ["€800 for Band | due today > /money?cost=band"]);
  assert.deepEqual(said({ ...DONE, today: "2026-10-03", money: { ...DONE.money, toPay: [bill("Album", "€300", "2026-10-20")] } }), [], "a later bill can wait until the day is over");

  // Replies, chairs and the venue's number are over with it. What isn't paid is not.
  const after = (toPay: readonly WeddingPayment[], undated = { count: 0, amount: "€0" }) => said({ ...figures(), today: "2026-10-04", venue: { needs: "changes" }, money: { toPay, undated, late: { count: 0, amount: "€0" } } });
  assert.equal(card({ today: "2026-10-04" }).countdown, "Married");
  assert.deepEqual(after([bill("Album", "€300", "2026-10-20")]), ["€300 for Album | by 20 October > /money?cost=album"]);
  assert.deepEqual(after([bill("Album", "€300", null)], { count: 1, amount: "€300" }), ["€300 for Album, | no date yet > /money?cost=album"]);
  assert.deepEqual(after([bill("Album", "€300", null), bill("Band", "€800", null)], { count: 2, amount: "€1,100" }), ["2 payments are still open, | €1,100 together > /money"]);
  assert.deepEqual(after([]), []);
  assert.equal(card({ today: "2026-10-04" }).calm, "Nothing left to do but enjoy it.");
});
