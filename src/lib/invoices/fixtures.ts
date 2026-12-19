import { daysBetween, type Invoice, type Party, type Seller } from "./model";
import { sellerFrom } from "./seller";

/**
 * The prototype's six cases, with invented customers only. Demo and review
 * mode serve these instead of the database; the unit tests check their sums
 * against the prototype's check.mjs.
 */

const ORCHARD: Party = { name: "The Orchard Weddings Ltd", addr: ["The Orchard, Ballyvaughan Road", "Ennistymon, Co. Clare V95 X0X0", "Ireland"], vat: "IE0000000BB", email: "accounts@theorchard.ie", contact: "Ciara", short: "The Orchard", country: "IE" };
const HARBOUR: Party = { name: "Harbour Collection Hotels Ltd", addr: ["Pier Road", "Kinsale, Co. Cork P17 X0X0", "Ireland"], vat: "IE0000000CC", email: "finance@harbourcollection.ie", contact: "Declan", short: "Harbour Collection", country: "IE" };
const GROUP_VENUES = ["Pier House, Kinsale", "The Boathouse, Baltimore", "Quay Gardens, Cobh", "The Granary, Clonakilty", "Seaview Lodge, Schull", "The Old Rectory, Bantry", "Lighthouse Barn, Glandore", "Mill Court, Skibbereen", "The Walled Garden, Timoleague"];

export type DemoCase = "venues" | "extra" | "pro" | "reverse" | "credit" | "group";
export type Moment = "due" | "transfer" | "overdue" | "paid";

/** The prototype's paid, overdue and transfer moments for the unpaid invoice. */
export const MOMENT = { on: "2027-05-08", today: "2027-05-19", receipt: "RC-0091", by: { card: "Visa ending 4417", apple: "Apple Pay", google: "Google Pay" }, told: "2027-05-12", expected: "2027-05-14" } as const;

export function demoInvoices(origin: string, seller: Seller = sellerFrom(null)): Record<DemoCase, Invoice> {
  const base = { seller, test: true } as const;
  const link = (t: string) => `${origin}/i/${t}`;
  return {
    venues: { ...base, kind: "invoice", number: "SS-0142", token: "REVIEW-VENUES", issued: "2027-04-01", from: "2027-04-01", to: "2027-04-30", buyer: ORCHARD,
      lead: "Signal Studio Venues for The Orchard, for the month of April.", intro: "Here is your invoice for April.", forWhat: "April",
      lines: [{ name: "Signal Studio Venues", qty: 1, unitCents: 12500 }], vat: "standard", paid: { on: "2027-04-01", by: "Visa ending 4417", how: "card" }, link: link("REVIEW-VENUES"), sentAt: "1 Apr 2027, 07:02" },
    extra: { ...base, kind: "invoice", number: "SS-0198", token: "REVIEW-EXTRA", issued: "2027-05-01", from: "2027-05-01", to: "2027-05-31", due: "2027-05-15", buyer: ORCHARD,
      lead: "Venues for The Orchard for May, with 3 extra couples from April.", intro: "Here is your invoice for May, including 3 extra couples from April.", forWhat: "May",
      lines: [{ name: "Signal Studio Venues", qty: 1, unitCents: 12500 }, { name: "Extra couples", detail: "83 of 80 this licence year", qty: 3, unitCents: 500, from: "2027-04-01", to: "2027-04-30" }],
      vat: "standard", paid: null, link: link("REVIEW-EXTRA"), sentAt: "1 May 2027, 07:02" },
    pro: { ...base, kind: "invoice", number: "SS-0151", token: "REVIEW-PRO", issued: "2027-04-03", from: "2027-04-03", to: "2028-04-02",
      buyer: { name: "Aoife Byrne", trading: "Aoife Byrne Weddings", addr: ["14 Harbour Row", "Cobh, Co. Cork P24 X0X0", "Ireland"], email: "aoife@aoifebyrne.ie", contact: "Aoife", country: "IE" },
      lead: "Signal Studio Pro for Aoife Byrne Weddings, for one year.", intro: "Here is your invoice for a year of Pro.", forWhat: "a year of Pro",
      lines: [{ name: "Signal Studio Pro", detail: "Yearly plan", qty: 1, unitCents: 12000 }], vat: "standard", paid: { on: "2027-04-03", by: "Mastercard ending 2210", how: "card" }, link: link("REVIEW-PRO"), sentAt: "3 Apr 2027, 14:26" },
    reverse: { ...base, kind: "invoice", number: "SS-0160", token: "REVIEW-REVERSE", issued: "2027-04-01", from: "2027-04-01", to: "2027-04-30",
      buyer: { name: "Domaine de la Source SAS", addr: ["Chemin des Sources", "84220 Gordes", "France"], vat: "FR00000000000", email: "compta@domainedelasource.fr", contact: "Camille", short: "Domaine de la Source", country: "FR" },
      lead: "Signal Studio Venues for Domaine de la Source, for the month of April.", intro: "Here is your invoice for April.", forWhat: "April",
      lines: [{ name: "Signal Studio Venues", qty: 1, unitCents: 12500 }], vat: "reverse_charge", paid: { on: "2027-04-01", by: "SEPA Direct Debit", how: "debit" }, link: link("REVIEW-REVERSE"), sentAt: "1 Apr 2027, 07:03" },
    credit: { ...base, kind: "credit_note", number: "CN-0007", token: "REVIEW-CREDIT", ref: { number: "SS-0139", on: "2027-04-01", totalCents: 2952 }, issued: "2027-04-09", from: "2027-04-01", to: "2027-04-30",
      buyer: { name: "Niamh Gallagher", addr: ["3 Fair Green", "Westport, Co. Mayo F28 X0X0", "Ireland"], email: "niamh@niamhgallagher.ie", contact: "Niamh", country: "IE" },
      lead: "It usually shows on the card within 5 to 10 working days.", intro: "SS-0139 billed Pro twice for April, so we have refunded the second charge. It usually shows within 5 to 10 working days.", forWhat: "a refund",
      reason: "SS-0139 of 1 April 2027 billed Pro twice for April.",
      lines: [{ name: "Signal Studio Pro", detail: "Second April charge", qty: -1, unitCents: 1200 }], vat: "standard", paid: { on: "2027-04-09", by: "Visa ending 0386", how: "card" }, link: link("REVIEW-CREDIT"), sentAt: "9 Apr 2027, 11:40" },
    group: { ...base, kind: "invoice", number: "SS-0204", token: "REVIEW-GROUP", issued: "2027-05-01", from: "2027-05-01", to: "2027-05-31", buyer: HARBOUR,
      lead: "Venues for the nine Harbour Collection venues for May, with 6 extra couples from April.", intro: "Here is your May invoice for the nine Harbour Collection venues, including 6 extra couples from April.", forWhat: "May",
      lines: [...GROUP_VENUES.map((v) => ({ name: v, detail: "Signal Studio Venues", qty: 1, unitCents: 12500, mail: v })),
        { name: "Extra couples, Pier House", detail: "84 of 80 this licence year", qty: 4, unitCents: 500, from: "2027-04-01", to: "2027-04-30" },
        { name: "Extra couples, The Granary", detail: "82 of 80 this licence year", qty: 2, unitCents: 500, from: "2027-04-01", to: "2027-04-30" }],
      vat: "standard", paid: { on: "2027-05-01", by: "SEPA Direct Debit", how: "debit" }, link: link("REVIEW-GROUP"), sentAt: "1 May 2027, 07:04" },
  };
}

export const DEMO_TOKENS: Record<string, DemoCase> = {
  "REVIEW-VENUES": "venues", "REVIEW-EXTRA": "extra", "REVIEW-PRO": "pro", "REVIEW-REVERSE": "reverse", "REVIEW-CREDIT": "credit", "REVIEW-GROUP": "group",
};

/** The prototype's moments, for an invoice that was sent unpaid. */
export function withMoment(inv: Invoice, moment: Moment, method: keyof typeof MOMENT.by = "card"): Invoice {
  if (inv.paid || moment === "due") return inv;
  if (moment === "paid") return { ...inv, paid: { on: MOMENT.on, by: MOMENT.by[method] ?? MOMENT.by.card, how: "card" }, receipt: MOMENT.receipt };
  if (moment === "transfer") return { ...inv, transfer: { told: MOMENT.told, expected: MOMENT.expected } };
  return { ...inv, overdue: { on: MOMENT.today, days: daysBetween(inv.due!, MOMENT.today) } };
}
