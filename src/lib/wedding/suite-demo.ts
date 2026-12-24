/**
 * Wedding tools design pass (14 Dec 2026): one sample wedding shared by
 * Guests, Money and Seating in review and demo mode. Pure and client-safe.
 *
 * Every figure here agrees with the sample guest list in
 * `src/server/wedding/guests-demo.ts`: 91 people in 46 households; for dinner
 * 58 coming, 20 with no reply yet and 3 not coming, so the venue is told up to
 * 80 with the couple. Nothing in this file is read in production.
 */

// ── The two partners ────────────────────────────────────────────────────

/** A partner is a member's user id in a real wedding; the sample uses "mara" and "finn". */
export type PartnerId = string;
export const PARTNERS: Readonly<Record<PartnerId, { id: PartnerId; name: string; initial: string }>> = {
  mara: { id: "mara", name: "Mara", initial: "M" },
  finn: { id: "finn", name: "Finn", initial: "F" },
};
/** The person signed in for the sample. */
export const SAMPLE_VIEWER: PartnerId = "mara";
/** What the sample couple call their wedding. */
export const SAMPLE_WEDDING = "Mara & Finn";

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
  "demo-wh-20": extra("mara", "link", "e2r8-brendan"),
  "demo-wh-21": extra("mara", "link", "u7k3-clodagh"),
  "demo-wh-22": extra("mara", "mara", "a5n9-colm"),
  "demo-wh-23": extra("mara", "link", "s3f6-sorcha"),
  "demo-wh-24": extra("finn", "link", "l8w2-eimear"),
  "demo-wh-25": extra("finn", "link", "o4t7-hennessy"),
  "demo-wh-26": extra("finn", "finn", "i9d5-peadar"),
  "demo-wh-27": extra("finn", null, "h2m6-ronan", "2026-07-11"),
  "demo-wh-28": extra("finn", "link", "g6c1-mullins"),
  "demo-wh-29": extra("mara", "link", "w1p8-aoibheann"),
  "demo-wh-30": extra("finn", "link", "k4z2-padraic"),
  "demo-wh-31": extra("mara", "link", "b7e5-chloe"),
  "demo-wh-32": extra("mara", "link", "n3x9-eva"),
  "demo-wh-33": extra("mara", null, "r6j4-rachel"),
  "demo-wh-34": extra("mara", "link", "t8q3-deirdre"),
  "demo-wh-35": extra("mara", "link", "c1v6-amira"),
  "demo-wh-36": extra("mara", "mara", "y5g2-niall"),
  "demo-wh-37": extra("finn", "link", "f9b7-barry"),
  "demo-wh-38": extra("finn", null, "m2s8-priya", "2026-07-14"),
  "demo-wh-39": extra("finn", "link", "d6h1-fergal"),
  "demo-wh-40": extra("finn", null, "p3l5-eoghan"),
  "demo-wh-41": extra("finn", "finn", "z8r4-donal"),
  "demo-wh-42": extra("mara", "link", "q5w3-lisa"),
  "demo-wh-43": extra("mara", "link", "j1k7-jen"),
  "demo-wh-44": extra("mara", null, "x6n2-grace", "2026-07-09"),
  "demo-wh-45": extra("mara", "mara", "v2t9-mags"),
  "demo-wh-46": extra("finn", "finn", "s7a4-hanlon"),
};

export const GUESTS_SAMPLE = {
  /** Everyone the venue seats for dinner, the couple included. */
  dinnerPlaces: 84,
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

/** Dinner for the sample list, at most: 71 adults and 7 children, before the couple. */
export const DINNER_SAMPLE = { adult: 95, child: 40, comingAdults: 54, comingChildren: 4, atMostAdults: 71, atMostChildren: 7 } as const;

export const MONEY_SAMPLE = {
  budget: 24500,
  costs: [
    cost({
      id: "venue", name: "Venue hire", category: "Venue and food", state: "booked", amount: 4500,
      supplier: "The Orchard", phone: "056 555 0142", email: "events@theorchard.example", lookingAfter: "mara", hours: "12:00 to 01:00",
      payments: [pay("venue-1", "Deposit", 1500, "2026-03-12", "2026-03-12", "mara"), pay("venue-2", "Balance", 3000, "2026-09-04")],
    }),
    cost({
      id: "dinner", name: "Dinner and drinks", category: "Venue and food", state: "estimate", amount: 7025,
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
    { id: "savings", name: "Our savings", promised: 17500, arrived: 9000, arrives: null as string | null, covers: null as string | null },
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
    { id: "t1", number: 1, name: "Top table", shape: "long", places: 8, x: 0.5, y: 0.14 },
    { id: "t2", number: 2, name: "Hazel", shape: "round", places: 10, x: 0.125, y: 0.5 },
    { id: "t3", number: 3, name: "Birch", shape: "round", places: 10, x: 0.375, y: 0.5 },
    { id: "t4", number: 4, name: "Rowan", shape: "round", places: 10, x: 0.625, y: 0.5 },
    { id: "t5", number: 5, name: "Ash", shape: "round", places: 10, x: 0.875, y: 0.5 },
    { id: "t6", number: 6, name: "Alder", shape: "round", places: 10, x: 0.125, y: 0.84 },
    { id: "t7", number: 7, name: "Oak", shape: "round", places: 8, x: 0.375, y: 0.84 },
    { id: "t8", number: 8, name: "Elm", shape: "round", places: 8, x: 0.625, y: 0.84 },
    { id: "t9", number: 9, name: "Yew", shape: "round", places: 8, x: 0.875, y: 0.84 },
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
    "demo-wh-20-g1": "t2", "demo-wh-20-g2": "t2",
    "demo-wh-22-g1": "t2", "demo-wh-22-g2": "t2",
    "demo-wh-29-g1": "t3", "demo-wh-29-g2": "t3",
    "demo-wh-33-g1": "t3",
    // Rowan keeps seven places for the O’Brien household, the Lynch household and Kevin Nolan.
    "demo-wh-34-g1": "t4", "demo-wh-34-g2": "t4",
    "demo-wh-39-g1": "t4",
    "demo-wh-24-g1": "t5", "demo-wh-24-g2": "t5",
    "demo-wh-25-g1": "t5", "demo-wh-25-g2": "t5",
    "demo-wh-26-g1": "t5",
    "demo-wh-27-g1": "t5", "demo-wh-27-g2": "t5", "demo-wh-27-g3": "t5",
    "demo-wh-28-g1": "t5", "demo-wh-28-g2": "t5",
    "demo-wh-21-g1": "t6", "demo-wh-21-g2": "t6", "demo-wh-21-g3": "t6", "demo-wh-21-g4": "t6",
    "demo-wh-23-g1": "t6", "demo-wh-23-g2": "t6",
    "demo-wh-45-g1": "t6", "demo-wh-45-g2": "t6",
    "demo-wh-30-g1": "t7", "demo-wh-30-g2": "t7",
    "demo-wh-31-g1": "t7", "demo-wh-31-g2": "t7",
    "demo-wh-32-g1": "t7", "demo-wh-32-g2": "t7",
    "demo-wh-37-g1": "t8", "demo-wh-37-g2": "t8",
    "demo-wh-38-g1": "t8", "demo-wh-38-g2": "t8",
    "demo-wh-41-g1": "t8", "demo-wh-41-g2": "t8",
    "demo-wh-40-g1": "t8", "demo-wh-40-g2": "t8",
    "demo-wh-42-g1": "t9", "demo-wh-42-g2": "t9", "demo-wh-42-g3": "t9",
    "demo-wh-35-g1": "t9", "demo-wh-35-g2": "t9",
    "demo-wh-36-g1": "t9",
  } as Readonly<Record<string, string>>,
  /** Guest ids with a need the venue should know about. */
  needs: { "demo-wh-03-g1": "Step-free", "demo-wh-02-g3": "High chair", "demo-wh-26-g1": "Step-free", "demo-wh-21-g4": "High chair" } as Readonly<Record<string, string>>,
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
