/**
 * Invoices: the record, the arithmetic and the words.
 *
 * Pure and dependency-free so the hosted page, the print route, the emails,
 * the markdown download and the tests all read the same numbers. Ported from
 * the finished prototype (file-share/invoices/src.html), which stays the
 * source of truth for layout, copy and arithmetic.
 *
 * Money is integer cents in EUR. Prices exclude VAT; VAT is 23% of the
 * subtotal, rounded half up once, on the subtotal (DECISIONS.md, 1).
 */

export const VAT_RATE_PERCENT = 23;

export type InvoiceKind = "invoice" | "credit_note";
export type VatTreatment = "standard" | "reverse_charge";
export type PaidHow = "card" | "debit" | "transfer";
export type InvoiceStatus = "due" | "transfer_on_its_way" | "paid" | "refunded";

export type Party = {
  name: string;
  trading?: string | null;
  addr: string[];
  vat?: string | null;
  email: string;
  contact?: string | null;
  short?: string | null;
  /** ISO 3166 alpha-2, used only to decide the VAT treatment. */
  country?: string | null;
};

export type Seller = {
  name: string;
  addr: string[];
  vat: string;
  cro: string;
  email: string;
  town: string;
  bank: { iban: string; bic: string };
  /** True while any legal detail is still a placeholder. */
  placeholder: boolean;
};

export type InvoiceLine = {
  name: string;
  detail?: string | null;
  qty: number;
  unitCents: number;
  /** Supply period, ISO dates; defaults to the invoice period. */
  from?: string | null;
  to?: string | null;
  /** Shorter name for the email and the hosted summary. */
  mail?: string | null;
};

export type Payment = { on: string; by: string; how: PaidHow };

export type Invoice = {
  kind: InvoiceKind;
  number: string;
  token: string;
  issued: string;
  from: string;
  to: string;
  due?: string | null;
  buyer: Party;
  lines: InvoiceLine[];
  vat: VatTreatment;
  /** One line under the headline: what the document is for. */
  lead: string;
  /** The email intro: one sentence the card cannot say. */
  intro: string;
  /** Month name for subjects ("May"), or a phrase ("a year of Pro"). */
  forWhat: string;
  paid?: Payment | null;
  receipt?: string | null;
  transfer?: { told: string; expected: string } | null;
  overdue?: { on: string; days: number } | null;
  ref?: { number: string; on: string; totalCents: number } | null;
  reason?: string | null;
  /** Marked "Test" while the seller details are placeholders, or in demo. */
  test: boolean;
  seller: Seller;
  /** Absolute URL of the hosted page. */
  link: string;
  sentAt?: string | null;
};

/* ---------- arithmetic ---------- */

/** VAT on a subtotal: one rounding, half up (away from zero), in integer maths. */
export function vatOn(subCents: number, ratePercent: number): number {
  const sign = Math.sign(subCents);
  return sign * Math.floor((Math.abs(subCents) * ratePercent + 50) / 100);
}

export type Totals = {
  lines: Array<InvoiceLine & { from: string; to: string; amount: number }>;
  sub: number;
  rate: number;
  vat: number;
  total: number;
  settled: number;
  due: number;
};

export function totals(inv: Pick<Invoice, "lines" | "from" | "to" | "vat" | "paid">): Totals {
  const lines = inv.lines.map((l) => ({
    ...l,
    from: l.from || inv.from,
    to: l.to || inv.to,
    amount: l.qty * l.unitCents,
  }));
  for (const l of lines) {
    if (!Number.isSafeInteger(l.amount) || !Number.isInteger(l.qty) || !Number.isInteger(l.unitCents)) {
      throw new Error("Invoice amounts must be integer cents.");
    }
  }
  const sub = lines.reduce((a, l) => a + l.amount, 0);
  const rate = inv.vat === "reverse_charge" ? 0 : VAT_RATE_PERCENT;
  const vat = vatOn(sub, rate);
  const total = sub + vat;
  const settled = inv.paid ? total : 0; // paid, collected or refunded in full
  return { lines, sub, rate, vat, total, settled, due: total - settled };
}

/* ---------- VAT treatment ---------- */

const EU = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);

/**
 * A business buyer elsewhere in the EU with a VAT number is reverse charged
 * (Article 196). Everyone else in Ireland, and every consumer, pays Irish VAT.
 * The VAT number is not checked against VIES here; that is a launch item.
 */
export function vatTreatmentFor(buyer: Pick<Party, "country" | "vat">): VatTreatment {
  const country = (buyer.country ?? "").toUpperCase();
  if (country && country !== "IE" && EU.has(country) && buyer.vat && buyer.vat.trim()) return "reverse_charge";
  return "standard";
}

/* ---------- numbering ---------- */

export type Series = "SS" | "CN" | "RC";
export const SERIES_FOR: Record<InvoiceKind, Series> = { invoice: "SS", credit_note: "CN" };

export function formatNumber(series: Series, n: number): string {
  if (!Number.isSafeInteger(n) || n < 1) throw new Error("Document numbers start at 1.");
  return `${series}-${String(n).padStart(4, "0")}`;
}

/* ---------- words ---------- */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const parts = (iso: string) => iso.split("-").map(Number) as [number, number, number];
export const dlong = (iso: string) => {
  const [y, m, d] = parts(iso);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
export const nb = (s: string) => s.replace(/ /g, "\u00a0");
export const D = (iso: string) => nb(dlong(iso));
export const plain = (s: string) => s.replace(/\u00a0/g, " ");
export const monthName = (iso: string) => MONTHS[parts(iso)[1] - 1];

export function span(a: string, b: string): string {
  const [ya, ma, da] = parts(a);
  const [yb, mb] = parts(b);
  if (ya === yb && ma === mb) return nb(`${da} to `) + D(b);
  return D(a) + " to " + D(b);
}
export function monthOf(a: string, b: string): string {
  const [ya, ma, da] = parts(a);
  const [yb, mb, db] = parts(b);
  const last = new Date(Date.UTC(yb, mb, 0)).getUTCDate();
  return ya === yb && ma === mb && da === 1 && db === last ? nb(`${MONTHS[ma - 1]} ${ya}`) : span(a, b);
}
export function periods(lines: Array<{ from: string; to: string }>): [string, string] {
  const keys = [...new Set(lines.map((l) => l.from + "/" + l.to))];
  if (keys.length === 1) return ["Period of supply", span(lines[0].from, lines[0].to)];
  const ms = [...new Set(lines.map((l) => l.from.slice(0, 7)))].sort();
  const y = ms[ms.length - 1].slice(0, 4);
  return ["Periods of supply", nb(ms.map((m) => MONTHS[+m.slice(5) - 1]).join(" and ") + " " + y)];
}
export function daysBetween(a: string, b: string): number {
  const t = (iso: string) => {
    const [y, m, d] = parts(iso);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((t(b) - t(a)) / 864e5);
}
export function addDays(iso: string, n: number): string {
  const [y, m, d] = parts(iso);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/** Today as an ISO date in Ireland, where the seller is. */
export function todayInDublin(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Dublin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export const eur = (c: number) => {
  const a = Math.abs(c);
  const e = Math.floor(a / 100);
  const s = String(a % 100).padStart(2, "0");
  return (c < 0 ? "\u2212" : "") + "€" + String(e).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + s;
};
export const qn = (n: number) => (n < 0 ? "\u2212" : "") + Math.abs(n);
export const dec = (c: number) => (c < 0 ? "-" : "") + (Math.abs(c) / 100).toFixed(2);
export const esc = (s: unknown) =>
  String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] as string);

/** Is there anything to pay right now? A transfer on its way is not paid, but nobody is asked to pay again. */
export const owes = (inv: Pick<Invoice, "paid" | "transfer">) => !inv.paid && !inv.transfer;

export function statusOf(inv: Pick<Invoice, "kind" | "paid" | "transfer">): InvoiceStatus {
  if (inv.kind === "credit_note") return "refunded";
  if (inv.paid) return "paid";
  if (inv.transfer) return "transfer_on_its_way";
  return "due";
}

export type Words = ReturnType<typeof words>;

export function words(inv: Invoice) {
  const t = totals(inv);
  const cr = inv.kind === "credit_note";
  const p = inv.paid ?? null;
  const tr = !p && !!inv.transfer;
  const od = !p && !tr && !!inv.overdue;
  const state = cr ? "Refunded" : p ? "Paid" : tr ? "On its way" : od ? "Overdue" : "Due";
  const head = cr && p
    ? `${eur(-t.total)} refunded on ${D(p.on)}.`
    : p ? `${eur(t.total)} paid on ${D(p.on)}.`
    : tr ? `${eur(t.due)} on its way.`
    : od ? `${eur(t.due)} was due on ${D(inv.due!)}.`
    : `${eur(t.due)} due by ${D(inv.due!)}.`;
  const docName = cr ? "Credit note" : "Invoice";
  const vatLine = inv.vat === "reverse_charge" ? "VAT, reverse charge" : `VAT at ${t.rate}% on ${eur(t.sub)}`;
  const facts: Array<[string, string, string?]> = [["Date of issue", D(inv.issued)]];
  if (cr && p && inv.ref) {
    facts.push(["Against invoice", inv.ref.number], ["Refunded on", D(p.on)], ["Refunded to", esc(p.by)]);
    if (inv.reason) facts.push(["Reason", esc(inv.reason), "wide"]);
  } else {
    facts.push(periods(t.lines));
    if (p) facts.push([p.how === "debit" ? "Collected on" : "Paid on", D(p.on)], [p.how === "debit" ? "Collected by" : "Paid by", esc(p.by)]);
    else {
      facts.push(["Due by", D(inv.due!)]);
      if (tr) facts.push(["Transfer expected", D(inv.transfer!.expected)]);
      else if (od) facts.push(["Overdue by", `${inv.overdue!.days} days`]);
    }
  }
  let payText: string | null = null;
  if (cr && p) payText = `Refunded to <strong>${esc(p.by)}</strong> on ${D(p.on)}.`;
  else if (tr) payText = `Sent by bank transfer on ${D(inv.transfer!.told)}, reference <span class="nw">${inv.number}</span>. There is nothing more to do.`;
  else if (p && p.how === "debit") payText = "Collected in full by direct debit.";
  else if (p) payText = `Paid in full${inv.receipt ? `, receipt ${inv.receipt}` : ""}.`;
  const note = inv.vat === "reverse_charge"
    ? `VAT is not charged on this invoice. The customer, VAT number ${esc(inv.buyer.vat ?? "")}, accounts for the VAT under the reverse charge, Article 196 of Council Directive 2006/112/EC.`
    : cr && inv.ref ? `${inv.ref.number} was ${eur(inv.ref.totalCents)}. This credit takes it to ${eur(inv.ref.totalCents + t.total)}.` : null;
  const settledLabel = cr && p ? `Refunded to ${esc(p.by)}` : p && p.how === "debit" ? "Amount collected" : "Amount paid";
  return { t, cr, od, tr, state, head, docName, vatLine, facts, payText, note, settledLabel };
}

/** The paid copy has its own name, so a bookkeeper who keeps both never overwrites one with the other. */
export const pdfName = (inv: Pick<Invoice, "number" | "receipt">) => `SignalStudio-${inv.number}${inv.receipt ? "-paid" : ""}.pdf`;

/** A PDF is the invoice as sent: overdue changes the page and the reminder, never the document. */
export const asSent = (inv: Invoice): Invoice => (inv.overdue ? { ...inv, overdue: null } : inv);

/* ---------- the overdue policy (DECISIONS.md, 3) ---------- */

export type ReminderStep = "first" | "second" | "personal";

/**
 * Due date: nothing. Three days after: one reminder. Ten days after: the
 * second and last automatic reminder. Thirty days after: a person from billing
 * writes. No late fees, no interest, nothing locked. No reminders while a bank
 * transfer is marked as on its way.
 */
export function nextReminder(input: {
  status: InvoiceStatus;
  due: string | null | undefined;
  remindersSent: number;
  personalFlagged: boolean;
  today: string;
}): ReminderStep | null {
  if (input.status !== "due" || !input.due) return null;
  const over = daysBetween(input.due, input.today);
  if (over >= 30) return input.personalFlagged ? null : "personal";
  if (over >= 10 && input.remindersSent < 2) return input.remindersSent === 0 ? "first" : "second";
  if (over >= 3 && input.remindersSent < 1) return "first";
  return null;
}

/* ---------- describing a new invoice ---------- */

/** The lead, intro and subject phrase for an invoice built from provider lines. */
export function describe(input: {
  kind: InvoiceKind;
  buyer: Party;
  from: string;
  to: string;
  lines: InvoiceLine[];
  reason?: string | null;
  refNumber?: string | null;
}): { lead: string; intro: string; forWhat: string } {
  const who = input.buyer.short || input.buyer.trading || input.buyer.name;
  if (input.kind === "credit_note") {
    return {
      lead: "It usually shows on the card within 5 to 10 working days.",
      intro: `${input.reason ? input.reason.replace(/\.$/, "") + ", so we" : "We"} have refunded ${input.refNumber ? `part of ${input.refNumber}` : "the charge"}. It usually shows within 5 to 10 working days.`,
      forWhat: "a refund",
    };
  }
  const main = input.lines.find((l) => !/^Extra couples/.test(l.name)) ?? input.lines[0];
  const extras = input.lines.filter((l) => /^Extra couples/.test(l.name));
  const extraCount = extras.reduce((a, l) => a + l.qty, 0);
  const extraMonth = extras[0]?.from ? monthName(extras[0].from) : null;
  const days = daysBetween(input.from, input.to);
  const monthly = days < 32;
  const month = monthName(input.from);
  const forWhat = monthly ? month : `a year of ${main.name.replace(/^Signal Studio /, "")}`;
  const extraPhrase = extraCount ? `, with ${extraCount} extra couple${extraCount === 1 ? "" : "s"}${extraMonth ? ` from ${extraMonth}` : ""}` : "";
  const lead = monthly
    ? extraCount ? `${main.name.replace(/^Signal Studio /, "")} for ${who} for ${month}${extraPhrase}.` : `${main.name} for ${who}, for the month of ${month}.`
    : `${main.name} for ${who}, for one year.`;
  const intro = monthly
    ? `Here is your invoice for ${month}${extraCount ? `, including ${extraCount} extra couple${extraCount === 1 ? "" : "s"}${extraMonth ? ` from ${extraMonth}` : ""}` : ""}.`
    : `Here is your invoice for ${forWhat}.`;
  return { lead, intro, forWhat };
}

/** A bank transfer usually lands in two working days. */
export function addWorkingDays(iso: string, n: number): string {
  let d = iso, left = n;
  while (left > 0) {
    d = addDays(d, 1);
    const dow = new Date(d + "T00:00:00Z").getUTCDay();
    if (dow !== 0 && dow !== 6) left--;
  }
  return d;
}

/** One row of the Settings list. */
export type InvoiceListItem = { number: string; kind: InvoiceKind; issued: string; totalCents: number; status: InvoiceStatus; overdue: boolean; test: boolean; link: string; token: string };
