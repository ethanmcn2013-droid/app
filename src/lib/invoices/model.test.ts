import { test } from "node:test";
import assert from "node:assert/strict";
import { demoInvoices, withMoment, type DemoCase } from "./fixtures";
import { describe as describeInvoice, eur, formatNumber, nextReminder, totals, vatOn, vatTreatmentFor, words, type Invoice } from "./model";
import { invoiceMarkdown } from "./markdown";
import { mailCopy, mailDoc, mailText } from "./email";
import { sheetParts } from "./document";
import { sellerFrom } from "./seller";

const CASES = demoInvoices("https://app.signalstudio.test");
const ids = Object.keys(CASES) as DemoCase[];

/* The sums check.mjs reads back from the prototype's sheet, case by case. */
const EXPECTED: Record<DemoCase, { sub: number; vat: number; total: number; due: number; head: string }> = {
  venues: { sub: 12500, vat: 2875, total: 15375, due: 0, head: "€153.75 paid on 1 April 2027." },
  extra: { sub: 14000, vat: 3220, total: 17220, due: 17220, head: "€172.20 due by 15 May 2027." },
  pro: { sub: 12000, vat: 2760, total: 14760, due: 0, head: "€147.60 paid on 3 April 2027." },
  reverse: { sub: 12500, vat: 0, total: 12500, due: 0, head: "€125.00 paid on 1 April 2027." },
  credit: { sub: -1200, vat: -276, total: -1476, due: 0, head: "€14.76 refunded on 9 April 2027." },
  group: { sub: 115500, vat: 26565, total: 142065, due: 0, head: "€1,420.65 paid on 1 May 2027." },
};

for (const id of ids) {
  test(`${id}: qty x unit = each line, lines add to the subtotal, VAT on the subtotal, total and due`, () => {
    const inv = CASES[id], t = totals(inv), e = EXPECTED[id];
    for (const l of t.lines) assert.equal(l.qty * l.unitCents, l.amount);
    assert.equal(t.lines.reduce((a, l) => a + l.amount, 0), t.sub);
    assert.equal(t.sub, e.sub);
    const reverse = inv.vat === "reverse_charge";
    assert.equal(t.vat, reverse ? 0 : Math.sign(t.sub) * Math.round(Math.abs(t.sub) * 23 / 100));
    assert.equal(t.vat, e.vat);
    assert.equal(t.sub + t.vat, t.total);
    assert.equal(t.total, e.total);
    assert.equal(t.total - t.settled, t.due);
    assert.equal(t.due, e.due);
    assert.equal(words(inv).head.replace(/\u00a0/g, " "), e.head);
    assert.equal(words(inv).vatLine, reverse ? "VAT, reverse charge" : `VAT at 23% on ${eur(t.sub)}`);
  });
}

test("VAT rounds once, half up, away from zero, in integer cents", () => {
  assert.equal(vatOn(50, 23), 12); // 11.5 -> 12
  assert.equal(vatOn(-50, 23), -12);
  assert.equal(vatOn(150, 23), 35); // 34.5 -> 35
  assert.equal(vatOn(149, 23), 34); // 34.27 -> 34
  assert.equal(vatOn(0, 23), 0);
  assert.equal(vatOn(12500, 0), 0);
});

test("amounts must be integer cents", () => {
  assert.throws(() => totals({ ...CASES.extra, lines: [{ name: "x", qty: 1, unitCents: 1.5 }] }));
});

test("numbering is sequential and padded: SS-, CN- and RC-", () => {
  assert.equal(formatNumber("SS", 198), "SS-0198");
  assert.equal(formatNumber("CN", 7), "CN-0007");
  assert.equal(formatNumber("RC", 91), "RC-0091");
  assert.equal(formatNumber("SS", 12345), "SS-12345");
  assert.throws(() => formatNumber("SS", 0));
});

test("reverse charge only for an EU business outside Ireland with a VAT number", () => {
  assert.equal(vatTreatmentFor({ country: "FR", vat: "FR00000000000" }), "reverse_charge");
  assert.equal(vatTreatmentFor({ country: "FR", vat: null }), "standard");
  assert.equal(vatTreatmentFor({ country: "IE", vat: "IE0000000BB" }), "standard");
  assert.equal(vatTreatmentFor({ country: null, vat: "X" }), "standard");
});

test("the paid moment lands on €172.20 paid on 8 May 2027, with receipt RC-0091", () => {
  const paid = withMoment(CASES.extra, "paid");
  assert.equal(words(paid).head.replace(/\u00a0/g, " "), "€172.20 paid on 8 May 2027.");
  assert.equal(paid.receipt, "RC-0091");
  const od = withMoment(CASES.extra, "overdue");
  assert.equal(words(od).head.replace(/\u00a0/g, " "), "€172.20 was due on 15 May 2027.");
  assert.equal(words(od).state, "Overdue");
  const tr = withMoment(CASES.extra, "transfer");
  assert.equal(words(tr).head.replace(/\u00a0/g, " "), "€172.20 on its way.");
});

test("the credit note names SS-0139 and takes it from €29.52 to €14.76", () => {
  const w = words(CASES.credit);
  assert.equal(w.note, "SS-0139 was €29.52. This credit takes it to €14.76.");
  assert.ok(w.facts.some(([k, v]) => k === "Against invoice" && v === "SS-0139"));
});

test("overdue policy: nothing on the day, reminders at 3 and 10 days, a person at 30, none while a transfer is on its way", () => {
  const base = { status: "due" as const, due: "2027-05-15", remindersSent: 0, personalFlagged: false };
  assert.equal(nextReminder({ ...base, today: "2027-05-15" }), null);
  assert.equal(nextReminder({ ...base, today: "2027-05-17" }), null);
  assert.equal(nextReminder({ ...base, today: "2027-05-18" }), "first");
  assert.equal(nextReminder({ ...base, remindersSent: 1, today: "2027-05-24" }), null);
  assert.equal(nextReminder({ ...base, remindersSent: 1, today: "2027-05-25" }), "second");
  assert.equal(nextReminder({ ...base, remindersSent: 2, today: "2027-06-01" }), null);
  assert.equal(nextReminder({ ...base, remindersSent: 2, today: "2027-06-14" }), "personal");
  assert.equal(nextReminder({ ...base, remindersSent: 2, personalFlagged: true, today: "2027-07-14" }), null);
  assert.equal(nextReminder({ ...base, status: "transfer_on_its_way", today: "2027-05-25" }), null);
  assert.equal(nextReminder({ ...base, status: "paid", today: "2027-05-25" }), null);
});

test("seller details come from configuration; any placeholder marks the invoice a test", () => {
  assert.equal(sellerFrom(undefined).placeholder, true);
  assert.equal(sellerFrom("not json").placeholder, true);
  const real = sellerFrom(JSON.stringify({ addr: ["2 Real Street", "Limerick V94 AB12", "Ireland"], vat: "IE1234567AB", cro: "823488", iban: "IE29 AIBK 9311 5212 3456 78", bic: "AIBKIE2D" }));
  assert.equal(real.placeholder, false);
  assert.equal(real.cro, "823488");
  assert.equal(sellerFrom(JSON.stringify({ cro: "823488" })).placeholder, true);
});

test("markdown: valid front matter with the totals, iban only while due, Not given for a missing VAT number", () => {
  const md = invoiceMarkdown(CASES.extra);
  assert.match(md, /^total: 172\.20$/m);
  assert.match(md, /^vat: 32\.20$/m);
  assert.match(md, /^iban: "IE00BANK00000000000000"$/m);
  assert.match(md, /^payment_reference: "SS-0198"$/m);
  assert.match(md, /^period_start: 2027-04-01$/m);
  assert.doesNotMatch(invoiceMarkdown(CASES.venues), /^iban:/m);
  const cr = invoiceMarkdown(CASES.credit);
  assert.match(cr, /\| Not given \|/);
  assert.match(cr, /^refunded: 14\.76$/m);
  assert.match(cr, /^credits_invoice_total: 29\.52$/m);
  assert.doesNotMatch(cr, /amount_due/);
  assert.doesNotMatch(md + cr, /\bNone\b/);
});

test("markdown: a hostile name stays one cell and one quoted scalar", () => {
  const hostile: Invoice = { ...CASES.extra, buyer: { ...CASES.extra.buyer, name: 'Smith & Co: "Weddings" | #1' }, lines: CASES.extra.lines.map((l) => ({ ...l, name: 'Venues | extra: "one"' })) };
  const md = invoiceMarkdown(hostile);
  assert.match(md, /^buyer: "Smith & Co: \\"Weddings\\" \| #1"$/m);
  const rows = md.split("\n").filter((l) => l.startsWith("| Venues"));
  assert.equal(rows.length, 2);
  for (const r of rows) assert.equal(r.split(/(?<!\\)\|/).length, 8);
});

test("emails: subjects, one tokened link, no inline SVG, plain text keeps the link and the delimiter", () => {
  assert.equal(mailCopy(CASES.extra).subject.replace(/\u00a0/g, " "), "Test: Invoice SS-0198 for May, €172.20 due by 15 May");
  assert.equal(mailCopy(withMoment(CASES.extra, "overdue")).subject.replace(/\u00a0/g, " "), "Test: Reminder: invoice SS-0198, €172.20 was due on 15 May");
  assert.equal(mailCopy(withMoment(CASES.extra, "paid")).subject, "Test: Receipt RC-0091 for invoice SS-0198, €172.20 paid");
  assert.equal(mailCopy(withMoment(CASES.extra, "transfer")).subject, "Test: Invoice SS-0198, your transfer of €172.20 is on its way");
  assert.equal(mailCopy(CASES.credit).subject, "Test: Credit note CN-0007, €14.76 refunded");
  for (const id of ids) {
    const inv = CASES[id];
    const doc = mailDoc(inv, { img: "https://app.signalstudio.test/email/" }), txt = mailText(inv);
    assert.ok(!/<svg/i.test(doc));
    assert.ok(doc.includes(inv.link) && txt.includes(inv.link) && txt.includes(inv.link + "/pdf"));
    assert.ok(doc.includes("Subtotal, excluding VAT") && !/\bNet\b/.test(doc + txt));
    assert.ok(txt.includes("\n-- \n") && txt.includes("Questions? Reply to this email."));
    assert.ok(/@media \(prefers-color-scheme:dark\)/.test(doc) && /<v:roundrect/.test(doc));
  }
  const receipt = mailText(withMoment(CASES.extra, "paid"));
  assert.match(receipt, /Paid by Visa ending 4417 +€172\.20\nAmount due +€0\.00/);
});

test("copy rules hold in every document", () => {
  const BANNED = /\b(AI|smart|intelligent|recommends|seamless|delight\w*|knows)\b|!|\u2014/i;
  for (const id of ids) for (const m of ["due", "overdue", "transfer", "paid"] as const) {
    const inv = withMoment(CASES[id], m);
    const p = sheetParts(inv);
    const text = [invoiceMarkdown(inv), mailText(inv), mailCopy(inv).subject, p.head, p.settle, p.facts].join("\n").replace(/<!--[\s\S]*?-->/g, "");
    assert.doesNotMatch(text, BANNED, `${id} ${m}`);
  }
});

test("describe() writes the prototype's lead and intro for a new invoice", () => {
  const d = describeInvoice({ kind: "invoice", buyer: CASES.extra.buyer, from: "2027-05-01", to: "2027-05-31", lines: CASES.extra.lines });
  assert.equal(d.lead, "Venues for The Orchard for May, with 3 extra couples from April.");
  assert.equal(d.intro, "Here is your invoice for May, including 3 extra couples from April.");
  const v = describeInvoice({ kind: "invoice", buyer: CASES.venues.buyer, from: "2027-04-01", to: "2027-04-30", lines: CASES.venues.lines });
  assert.equal(v.lead, "Signal Studio Venues for The Orchard, for the month of April.");
  const p = describeInvoice({ kind: "invoice", buyer: CASES.pro.buyer, from: "2027-04-03", to: "2028-04-02", lines: CASES.pro.lines });
  assert.equal(p.lead, "Signal Studio Pro for Aoife Byrne Weddings, for one year.");
  assert.equal(p.forWhat, "a year of Pro");
});
