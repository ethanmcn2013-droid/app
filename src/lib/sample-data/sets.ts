/**
 * The sample set. Invented content only: no real business or person. Supplier names are made up for this file. Sentence
 * case, plain words, and every date is a day offset from the run day.
 *
 * Project keys are part of each project's identity. Change the text freely;
 * never rename a key.
 */

import type { ColumnColorKey } from "@/lib/board-colors";
import type { SampleProject, SampleSet, SampleSetId, SampleStatus, SampleStep, SampleTask } from "./model";

type Extra = Omit<SampleTask, "title" | "status" | "due">;

function t(title: string, status: SampleStatus, due: number | null, extra: Extra = {}): SampleTask {
  return { title, status, due, ...extra };
}

/** A big date. One in the past reads as done unless a status says otherwise. */
function big(title: string, due: number, extra: Extra = {}, status?: SampleStatus): SampleTask {
  return { title, status: status ?? (due < 0 ? "done" : "todo"), due, bigDate: true, ...extra };
}

function steps(...items: Array<string | [string, true]>): readonly SampleStep[] {
  return items.map((item) => (typeof item === "string" ? { title: item } : { title: item[0], done: true }));
}

function labels(...items: Array<[string, ColumnColorKey]>) {
  return items.map(([name, color]) => ({ name, color }));
}

// ── Couple planning a wedding ────────────────────────────────────────

const WEDDING: SampleSet = {
  id: "wedding",
  name: "couple planning a wedding",
  blurb: "A couple's year: the wedding, the hen and stag, the honeymoon and moving in together.",
  projects: [
    {
      key: "the-wedding",
      status: "on-track",
      name: "The wedding",
      about: "Venue, guests, suppliers, fittings and payments, up to the day.",
      mainDate: { due: 75, label: "The day" },
      budgetEuros: 28000,
      labels: labels(
        ["Venue", "violet"], ["Flowers", "pink"], ["Music", "teal"], ["Guests", "sky"],
        ["Paperwork", "amber"], ["Food", "emerald"], ["Outfits", "rose"],
      ),
      tasks: [
        t("Set the budget", "done", -40),
        t("Book the venue", "done", -35, {
          labels: ["Venue"], euros: 2500, notes: "Deposit paid to Tullymarrow House.",
          link: { title: "Venue brochure", path: "the-wedding/venue-brochure" },
        }),
        t("Book the registrar and give notice", "done", -30, { labels: ["Paperwork"] }),
        t("Draft the guest list", "done", -21, { labels: ["Guests"] }),
        t("Book the photographer", "done", -18, { euros: 600, notes: "Deposit paid to Marlowfinch Photography." }),
        t("Send save the dates", "done", -12, { labels: ["Guests"] }),
        t("Choose the florist", "done", -9, { labels: ["Flowers"] }),
        t("Second payment to the venue", "doing", -2, {
          labels: ["Venue"], euros: 4000, priority: "p0", mine: true,
        }),
        t("Final guest list from both families", "waiting", -1, {
          labels: ["Guests"], notes: "Waiting on Mam for the cousins' addresses.",
        }),
        t("Book the band", "doing", 0, {
          labels: ["Music"], euros: 500, priority: "p1", notes: "The Lanternquay Band is holding the date until Friday.",
        }),
        t("Flower order and deposit", "review", 2, {
          labels: ["Flowers"], euros: 350, notes: "Quote is in from Quillfern Flowers. Checking it against the budget.",
        }),
        t("Send invitations", "todo", 3, {
          labels: ["Guests"], mine: true,
          steps: steps(["Proof the wording", true], ["Order the print run", true], "Address the envelopes", "Post them"),
        }),
        big("Menu tasting", 6, { labels: ["Food", "Venue"] }),
        t("Choose the menu", "todo", 8, { labels: ["Food"] }),
        t("Order the cake", "todo", 10, { labels: ["Food"], euros: 420, notes: "Crumbwell Bakery needs six weeks." }),
        big("Dress fitting", 12, { labels: ["Outfits"] }),
        t("Suit fitting", "todo", 14, { labels: ["Outfits"] }),
        t("First dance song", "todo", 20, { labels: ["Music"] }),
        t("Wedding rings", "todo", 25, { euros: 1800 }),
        t("Collect the marriage registration form", "todo", 30, { labels: ["Paperwork"] }),
        t("Order of service", "todo", 45),
        t("Seating plan", "todo", 55, {
          labels: ["Guests"],
          steps: steps("Top table", "Family tables", "Friends", "Check for anyone sitting alone"),
          link: { title: "Seating plan draft", path: "the-wedding/seating-plan" },
        }),
        big("Final numbers to the venue", 61, { labels: ["Venue", "Guests"] }),
        t("Final payment to the venue", "todo", 65, { labels: ["Venue"], euros: 9500 }),
        big("Final dress fitting", 66, { labels: ["Outfits"] }),
        big("Rehearsal at the venue", 73, { labels: ["Venue"] }),
        big("The day", 75, { priority: "p0" }),
        t("Thank you cards", "todo", 95, { labels: ["Guests"] }),
      ],
    },
    {
      key: "hen-and-stag",
      status: "on-track",
      name: "Hen and stag",
      about: "Two weekends away, with bookings and a kitty for each.",
      mainDate: { due: 33, label: "Hen weekend" },
      budgetEuros: 2000,
      labels: labels(["Guests", "sky"], ["Travel", "teal"], ["Payments", "amber"]),
      tasks: [
        t("Pick the dates", "done", -20),
        t("Guest lists for both weekends", "done", -15, { labels: ["Guests"] }),
        t("Book the house for the hen", "done", -10, { euros: 900 }),
        t("Collect hen deposits", "doing", -3, {
          labels: ["Payments"], euros: 720, notes: "Seven of twelve paid.",
        }),
        t("Book the stag activity", "waiting", 0, { notes: "Waiting on Eoin to confirm numbers." }),
        t("Book the hen dinner", "review", 1, { euros: 480 }),
        t("Book the stag dinner", "todo", 4, { euros: 300 }),
        t("Transport for the hen", "todo", 9, { labels: ["Travel"] }),
        t("Playlist and games", "todo", 20),
        t("Shopping list for the house", "todo", 28),
        big("Hen weekend", 33),
        big("Stag weekend", 40),
        t("Settle up the kitty", "todo", 44, { labels: ["Payments"] }),
      ],
    },
    {
      key: "honeymoon",
      status: "at-risk",
      name: "Honeymoon",
      about: "Flights, two stops, paperwork and the packing list.",
      mainDate: { due: 78, label: "Flights out" },
      budgetEuros: 5000,
      labels: labels(["Travel", "teal"], ["Paperwork", "amber"], ["Payments", "emerald"]),
      tasks: [
        t("Agree the budget", "done", -25),
        t("Shortlist three places", "done", -18),
        t("Book flights", "done", -8, { labels: ["Travel"], euros: 1240 }),
        t("Renew the passport", "waiting", -1, {
          labels: ["Paperwork"], priority: "p1", notes: "Application sent. Waiting on the passport office.",
        }),
        t("Travel insurance", "todo", 0, { labels: ["Paperwork"], euros: 85 }),
        t("Book the first hotel", "doing", 2, {
          labels: ["Travel"], euros: 980, notes: "Casa Marevento, five nights.",
          link: { title: "Hotel shortlist", path: "honeymoon/hotel-shortlist" },
        }),
        t("Check entry and vaccination rules", "todo", 5, { labels: ["Paperwork"] }),
        t("Book the second stop", "todo", 7, { labels: ["Travel"] }),
        t("Car hire", "todo", 15, { labels: ["Travel"], euros: 260 }),
        big("Final balance on the hotel", 48, { labels: ["Payments"], euros: 600 }),
        t("Currency and cards", "todo", 60, { labels: ["Payments"] }),
        t("Packing list", "todo", 70, {
          steps: steps("Passports and bookings", "Chargers and adaptors", "Sun cream", "Something smart for dinner"),
        }),
        big("Flights out", 78),
        big("Flights home", 90),
      ],
    },
    {
      key: "moving-in",
      status: "on-track",
      name: "Moving in",
      about: "The lease, the move and setting up the new place.",
      mainDate: { due: 20, label: "Keys" },
      budgetEuros: 4000,
      labels: labels(["Paperwork", "amber"], ["Payments", "emerald"], ["Furniture", "teal"], ["Utilities", "sky"]),
      tasks: [
        t("View the last two apartments", "done", -22),
        t("Send references and payslips", "done", -14, { labels: ["Paperwork"] }),
        t("Pay the deposit", "done", -9, { labels: ["Payments"], euros: 2100 }),
        t("Book the van", "doing", -1, { euros: 120, mine: true }),
        t("Sign the lease", "review", 0, { labels: ["Paperwork"], notes: "Lease is with Ronan for a read." }),
        t("Broadband order", "waiting", 3, { labels: ["Utilities"], notes: "Waiting on an install date." }),
        t("Order the bed and mattress", "todo", 10, { labels: ["Furniture"], euros: 850 }),
        t("Set up electricity and gas", "todo", 16, { labels: ["Utilities"] }),
        t("Contents insurance", "todo", 18, { labels: ["Payments"], euros: 140 }),
        big("Keys", 20),
        t("Measure the rooms", "todo", 21, { labels: ["Furniture"] }),
        big("Moving day", 22, { priority: "p1" }),
        t("Sofa delivery slot", "todo", 24, { labels: ["Furniture"] }),
        t("Change of address list", "todo", 26, {
          labels: ["Paperwork"],
          steps: steps("Bank", "Work", "Revenue", "Doctor"),
        }),
        t("House warming", "todo", 50),
      ],
    },
  ],
};

export const SAMPLE_SETS: Readonly<Record<SampleSetId, SampleSet>> = Object.freeze({
  wedding: WEDDING,
});
