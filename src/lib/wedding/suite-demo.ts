/**
 * Wedding tools design pass (14 Dec 2026): one sample wedding shared by
 * Guests, Money and Seating in review and demo mode. Pure and client-safe.
 *
 * Every figure here agrees with the sample guest list in
 * `src/server/wedding/guests-demo.ts`: 38 people in 19 households; for dinner
 * 18 coming, 10 with no reply yet and 2 not coming. Nothing in this file is
 * read in production.
 */

// ── The two partners ────────────────────────────────────────────────────

export type PartnerId = "mara" | "finn";
export const PARTNERS: Readonly<Record<PartnerId, { id: PartnerId; name: string; initial: string }>> = {
  mara: { id: "mara", name: "Mara", initial: "M" },
  finn: { id: "finn", name: "Finn", initial: "F" },
};
/** The person signed in for the sample. */
export const SAMPLE_VIEWER: PartnerId = "mara";

// ── Guests: what the existing list does not hold yet ────────────────────

export type HouseholdExtra = Readonly<{
  /** Which partner chases this household. */
  lookingAfter: PartnerId;
  /** ISO date of the last reminder, if any. */
  lastReminder: string | null;
  /** How the reply arrived, once there is one. */
  via: "link" | PartnerId | null;
  /** The private reply link's last part. Invented; nothing resolves it. */
  linkCode: string;
}>;

const extra = (lookingAfter: PartnerId, via: HouseholdExtra["via"], linkCode: string, lastReminder: string | null = null): HouseholdExtra =>
  ({ lookingAfter, via, linkCode, lastReminder });

export const HOUSEHOLD_EXTRAS: Readonly<Record<string, HouseholdExtra>> = {
  "demo-wh-01": extra("mara", "link", "k7m2-byrne"),
  "demo-wh-02": extra("mara", "link", "p4x9-aoife"),
  "demo-wh-03": extra("mara", "mara", "t2c8-kathleen"),
  "demo-wh-04": extra("finn", "link", "h6r1-gallagher"),
  "demo-wh-05": extra("finn", "finn", "w3n5-conor"),
  "demo-wh-06": extra("finn", null, "d9q4-lynch", "2026-07-09"),
  "demo-wh-07": extra("finn", "finn", "b1v7-brid"),
  "demo-wh-08": extra("mara", "link", "z5j3-niamh"),
  "demo-wh-09": extra("mara", "link", "f8s2-ciara"),
  "demo-wh-10": extra("finn", null, "m4y6-sean"),
  "demo-wh-11": extra("finn", "link", "c7g9-dara"),
  "demo-wh-12": extra("finn", "link", "r2k5-tom"),
  "demo-wh-13": extra("mara", "link", "n6d1-obrien"),
  "demo-wh-14": extra("mara", null, "j3w8-emma", "2026-07-14"),
  "demo-wh-15": extra("finn", "link", "v9b4-kevin"),
  "demo-wh-16": extra("finn", null, "q1h7-roisin"),
  "demo-wh-17": extra("finn", "finn", "x5t3-football"),
  "demo-wh-18": extra("mara", "mara", "g8p2-kinsella"),
  "demo-wh-19": extra("mara", "link", "y4c6-bookclub"),
};

export const GUESTS_SAMPLE = {
  /** Everyone the venue seats for dinner, the couple included. */
  dinnerPlaces: 32,
  /** The date replies are asked for. */
  replyBy: "2026-08-14",
  /** Shown as the start of every reply link. */
  linkBase: "signalstudio.ie/reply/",
} as const;

// ── Money ───────────────────────────────────────────────────────────────

export type Payment = Readonly<{
  id: string;
  label: string;
  amount: number;
  due: string;
  /** ISO date it was paid, or null while it is still owed. */
  paid: string | null;
  recordedBy: PartnerId | null;
}>;

export type Quote = Readonly<{ id: string; supplier: string; amount: number; note: string }>;

export type CostState = "estimate" | "booked" | "set_aside";

export type Cost = Readonly<{
  id: string;
  name: string;
  category: "Venue and food" | "Photos and music" | "Look and feel" | "Ceremony and extras" | "Just in case";
  state: CostState;
  /** The estimate, or the agreed price once booked. */
  amount: number;
  supplier: string | null;
  phone: string | null;
  email: string | null;
  lookingAfter: PartnerId | null;
  /** "17:00 to 22:00" once booked for a time on the day. */
  hours: string | null;
  note: string | null;
  payments: readonly Payment[];
  quotes: readonly Quote[];
  /** Set when the amount follows the guest list. */
  perPerson: Readonly<{ adult: number; child: number }> | null;
}>;

const pay = (id: string, label: string, amount: number, due: string, paid: string | null = null, recordedBy: PartnerId | null = null): Payment =>
  ({ id, label, amount, due, paid, recordedBy });

const cost = (c: Partial<Cost> & Pick<Cost, "id" | "name" | "category" | "state" | "amount">): Cost => ({
  supplier: null, phone: null, email: null, lookingAfter: null, hours: null, note: null, payments: [], quotes: [], perPerson: null, ...c,
});

/** Dinner for the sample list, at most: 25 adults and 3 children. */
export const DINNER_SAMPLE = { adult: 95, child: 40, comingAdults: 17, comingChildren: 1, atMostAdults: 25, atMostChildren: 3 } as const;

export const MONEY_SAMPLE = {
  budget: 20000,
  costs: [
    cost({
      id: "venue", name: "Venue hire", category: "Venue and food", state: "booked", amount: 4500,
      supplier: "The Orchard", phone: "056 555 0142", email: "events@theorchard.example", lookingAfter: "mara", hours: "12:00 to 01:00",
      payments: [pay("venue-1", "Deposit", 1500, "2026-03-12", "2026-03-12", "mara"), pay("venue-2", "Balance", 3000, "2026-09-04")],
    }),
    cost({
      id: "dinner", name: "Dinner and drinks", category: "Venue and food", state: "estimate", amount: 2495,
      supplier: "The Orchard", lookingAfter: "mara", perPerson: { adult: DINNER_SAMPLE.adult, child: DINNER_SAMPLE.child },
      note: "Final numbers go to the venue two weeks before.",
    }),
    cost({ id: "cake", name: "Cake", category: "Venue and food", state: "estimate", amount: 450 }),
    cost({
      id: "photo", name: "Photography", category: "Photos and music", state: "booked", amount: 1800,
      supplier: "Lark Studio", phone: "087 555 0119", email: "hello@larkstudio.example", lookingAfter: "mara", hours: "13:00 to 21:00",
      payments: [
        pay("photo-1", "Deposit", 450, "2026-04-20", "2026-04-20", "mara"),
        pay("photo-2", "Instalment", 450, "2026-07-24"),
        pay("photo-3", "Balance", 900, "2026-09-25"),
      ],
    }),
    cost({
      id: "music", name: "Music", category: "Photos and music", state: "estimate", amount: 2200, lookingAfter: "finn",
      quotes: [
        { id: "music-q1", supplier: "The Night Owls", amount: 2850, note: "Five-piece band, two sets, then a DJ until 1am." },
        { id: "music-q2", supplier: "Halfway Home", amount: 2100, note: "Four-piece band, one long set, playlist after." },
      ],
    }),
    cost({
      id: "flowers", name: "Flowers", category: "Look and feel", state: "booked", amount: 1200,
      supplier: "Wild Stem", phone: "085 555 0177", email: "orders@wildstem.example", lookingAfter: "finn",
      payments: [pay("flowers-1", "Deposit", 300, "2026-05-08", "2026-05-08", "finn"), pay("flowers-2", "Balance", 900, "2026-09-18")],
    }),
    cost({
      id: "outfits", name: "Outfits", category: "Look and feel", state: "booked", amount: 1750,
      supplier: "Willow Bridal", phone: "056 555 0163", email: "fittings@willowbridal.example", lookingAfter: "mara",
      payments: [pay("outfits-1", "Deposit", 1000, "2026-02-27", "2026-02-27", "mara"), pay("outfits-2", "Balance", 750, "2026-08-14")],
    }),
    cost({ id: "hair", name: "Hair and make-up", category: "Look and feel", state: "estimate", amount: 500 }),
    cost({
      id: "stationery", name: "Invitations", category: "Look and feel", state: "booked", amount: 380,
      supplier: "Paper and Pine", email: "print@paperandpine.example", lookingAfter: "mara",
      payments: [pay("stationery-1", "Paid in full", 380, "2026-06-02", "2026-06-02", "mara")],
    }),
    cost({
      id: "ceremony", name: "Ceremony", category: "Ceremony and extras", state: "booked", amount: 700,
      supplier: "Oak Ceremonies", phone: "086 555 0108", email: "aine@oakceremonies.example", lookingAfter: "finn", hours: "14:00 to 14:45",
      payments: [pay("ceremony-1", "Deposit", 350, "2026-03-30", "2026-03-30", "finn"), pay("ceremony-2", "Balance", 350, "2026-08-21")],
    }),
    cost({
      id: "rings", name: "Rings", category: "Ceremony and extras", state: "booked", amount: 1600,
      supplier: "Fern and Gold", lookingAfter: "finn",
      payments: [pay("rings-1", "Paid in full", 1600, "2026-05-22", "2026-05-22", "finn")],
    }),
    cost({ id: "transport", name: "Transport", category: "Ceremony and extras", state: "estimate", amount: 600 }),
    cost({ id: "aside", name: "Set aside for surprises", category: "Just in case", state: "set_aside", amount: 1000 }),
  ] as readonly Cost[],
  sources: [
    { id: "savings", name: "Our savings", promised: 13000, arrived: 9000, arrives: null as string | null, covers: null as string | null },
    { id: "mara-parents", name: "Mara’s parents", promised: 4000, arrived: 4000, arrives: null as string | null, covers: null as string | null },
    { id: "finn-parents", name: "Finn’s parents", promised: 3000, arrived: 0, arrives: "2026-09-01" as string | null, covers: "The band" as string | null },
  ],
} as const;

// ── Seating ─────────────────────────────────────────────────────────────

export type SeatTable = Readonly<{
  id: string;
  number: number;
  name: string;
  shape: "round" | "long";
  places: number;
  /** Where the table sits on the room canvas, as a share of its size. */
  x: number;
  y: number;
}>;

export const SEATING_SAMPLE = {
  tables: [
    { id: "t1", number: 1, name: "Top table", shape: "long", places: 8, x: 0.5, y: 0.17 },
    { id: "t2", number: 2, name: "Hazel", shape: "round", places: 8, x: 0.2, y: 0.66 },
    { id: "t3", number: 3, name: "Birch", shape: "round", places: 8, x: 0.5, y: 0.7 },
    { id: "t4", number: 4, name: "Rowan", shape: "round", places: 8, x: 0.8, y: 0.66 },
  ] as readonly SeatTable[],
  /** The couple sit at the top table and are not on the guest list. */
  couple: [
    { id: "couple-mara", firstName: "Mara", tableId: "t1" },
    { id: "couple-finn", firstName: "Finn", tableId: "t1" },
  ],
  /** Guest id to table id. Anyone for dinner who is missing is still to seat. */
  seats: {
    "demo-wh-01-g1": "t1", "demo-wh-01-g2": "t1",
    "demo-wh-04-g1": "t1", "demo-wh-04-g2": "t1",
    "demo-wh-02-g1": "t2", "demo-wh-02-g2": "t2", "demo-wh-02-g3": "t2",
    "demo-wh-03-g1": "t2",
    "demo-wh-05-g1": "t2", "demo-wh-05-g2": "t2",
    "demo-wh-08-g1": "t3", "demo-wh-08-g2": "t3",
    "demo-wh-09-g1": "t3",
    "demo-wh-11-g1": "t3", "demo-wh-11-g2": "t3",
    "demo-wh-10-g1": "t3", "demo-wh-10-g2": "t3",
  } as Readonly<Record<string, string>>,
  /** Guest ids with a need the venue should know about. */
  needs: { "demo-wh-03-g1": "Step-free", "demo-wh-02-g3": "High chair" } as Readonly<Record<string, string>>,
  /** Pairs the couple would rather not seat together. */
  keepApart: [["demo-wh-15-g1", "demo-wh-05-g1"]] as readonly (readonly [string, string])[],
} as const;

// ── Formatting shared by all three ──────────────────────────────────────

const EUR = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
export const eur = (amount: number): string => EUR.format(amount);

const DAY_MONTH = new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "short", timeZone: "UTC" });
const DAY_MONTH_LONG = new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "long", timeZone: "UTC" });
/** "24 Jul" from "2026-07-24". */
export const shortDate = (iso: string): string => DAY_MONTH.format(new Date(`${iso}T00:00:00Z`));
/** "24 July" from "2026-07-24". */
export const longDate = (iso: string): string => DAY_MONTH_LONG.format(new Date(`${iso}T00:00:00Z`));
/** Whole days from one ISO date to another. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);


// ── One count of dinner, used by Guests, Money and Seating ───────────────

/** The couple eat too. Every "places" figure counts them. */
export const COUPLE_SIZE = 2;

export type DinnerCount = Readonly<{
  /** Dinner guests who have said yes. */
  coming: number;
  /** Dinner guests invited or listed who have not answered. */
  noReply: number;
  /** coming + noReply: the most guests there could be. */
  atMost: number;
  /** atMost plus the couple: the number to give the venue. */
  places: number;
  adultsComing: number;
  childrenComing: number;
  adultsAtMost: number;
  childrenAtMost: number;
}>;

type CountableHousehold = Readonly<{
  invitedTo: "day" | "evening";
  guests: readonly Readonly<{ rsvp: "awaiting" | "attending" | "not_attending"; isChild: boolean }>[];
}>;

/** Dinner numbers from the guest list. Evening-only guests and anyone not coming are left out. */
export function dinnerCount(households: readonly CountableHousehold[]): DinnerCount {
  let adultsComing = 0, childrenComing = 0, adultsWaiting = 0, childrenWaiting = 0;
  for (const household of households) {
    if (household.invitedTo !== "day") continue;
    for (const guest of household.guests) {
      if (guest.rsvp === "attending") { if (guest.isChild) childrenComing++; else adultsComing++; }
      else if (guest.rsvp === "awaiting") { if (guest.isChild) childrenWaiting++; else adultsWaiting++; }
    }
  }
  const coming = adultsComing + childrenComing;
  const noReply = adultsWaiting + childrenWaiting;
  return {
    coming, noReply, atMost: coming + noReply, places: coming + noReply + COUPLE_SIZE,
    adultsComing, childrenComing, adultsAtMost: adultsComing + adultsWaiting, childrenAtMost: childrenComing + childrenWaiting,
  };
}


// ── One name for everyone, in every tool and on every printed copy ───────

type NameableGuest = Readonly<{ id: string; firstName: string | null; lastName: string | null; plusOneOf: string | null }>;

/** A guest's full name. A plus-one with no name yet is "Conor’s guest", never "+1" or "Guest of". */
export function personName(guest: NameableGuest, all: readonly NameableGuest[]): string {
  const name = [guest.firstName, guest.lastName].filter(Boolean).join(" ").trim();
  if (name) return name;
  const host = guest.plusOneOf ? all.find((g) => g.id === guest.plusOneOf) : undefined;
  return host?.firstName ? `${host.firstName}’s guest` : "Guest, name to come";
}

/** The short form used in lists and around tables: a first name, or "Conor’s guest". */
export function personFirstName(guest: NameableGuest, all: readonly NameableGuest[]): string {
  return guest.firstName ?? personName(guest, all);
}


/** The invented day the sample invitation describes. */
export const DAY_SAMPLE = {
  venue: "The Orchard",
  place: "Co. Wicklow",
  ceremony: "2 o’clock",
  evening: "8 o’clock",
} as const;
