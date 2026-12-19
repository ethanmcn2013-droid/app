import { D, dec, owes, periods, plain, span, statusOf, words, type Invoice } from "./model";

/**
 * The markdown download. Strict front matter: every string is a double-quoted
 * YAML scalar, dates are ISO, money is a plain decimal. Ported from the
 * prototype's markdown().
 */
export function invoiceMarkdown(inv: Invoice): string {
  const w = words(inv), t = w.t, b = inv.buyer, S = inv.seller, rc = inv.vat === "reverse_charge", p = inv.paid ?? null;
  const Y = (v: unknown) => JSON.stringify(plain(String(v)));
  const cell = (v: unknown) => plain(String(v)).replace(/\\/g, "\\\\").replace(/\|/g, "\\|");
  const unhtml = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
  const status = w.od ? "overdue" : statusOf(inv);
  const froms = t.lines.map((l) => l.from).sort(), tos = t.lines.map((l) => l.to).sort();
  const L = ["---", `document: ${Y(w.cr ? "credit_note" : "invoice")}`, `number: ${Y(inv.number)}`];
  if (inv.test) L.push("test: true");
  if (w.cr && inv.ref) L.push(`credits_invoice: ${Y(inv.ref.number)}`, `credits_invoice_total: ${dec(inv.ref.totalCents)}`, ...(inv.reason ? [`reason: ${Y(inv.reason)}`] : []));
  L.push(`issued: ${inv.issued}`, `period_start: ${froms[0]}`, `period_end: ${tos[tos.length - 1]}`);
  if (inv.due) L.push(`due: ${inv.due}`);
  L.push('currency: "EUR"', `subtotal_excl_vat: ${dec(t.sub)}`, `vat_treatment: ${Y(rc ? "reverse_charge" : "standard")}`, `vat_rate_percent: ${t.rate}`, `vat: ${dec(t.vat)}`, `total: ${dec(t.total)}`,
    ...(w.cr ? [`refunded: ${dec(-t.settled)}`] : [`amount_due: ${dec(t.due)}`]), `status: ${Y(status)}`);
  if (w.tr && inv.transfer) L.push(`transfer_told_on: ${inv.transfer.told}`, `transfer_expected: ${inv.transfer.expected}`);
  if (p) L.push(`${w.cr ? "refunded_on" : "paid_on"}: ${p.on}`, `${w.cr ? "refunded_to" : "paid_by"}: ${Y(p.by)}`);
  if (inv.receipt) L.push(`receipt: ${Y(inv.receipt)}`);
  L.push(`seller: ${Y(S.name)}`, `seller_vat: ${Y(S.vat)}`, `buyer: ${Y(b.name)}`);
  if (b.vat) L.push(`buyer_vat: ${Y(b.vat)}`);
  L.push(`link: ${Y(inv.link)}`);
  if (owes(inv)) L.push(`iban: ${Y(S.bank.iban.replace(/ /g, ""))}`, `bic: ${Y(S.bank.bic)}`, `payment_reference: ${Y(inv.number)}`);
  L.push("lines:");
  for (const l of t.lines) L.push(`  - description: ${Y(l.name)}`, ...(l.detail ? [`    detail: ${Y(l.detail)}`] : []), `    supply_start: ${l.from}`, `    supply_end: ${l.to}`, `    quantity: ${l.qty}`, `    unit_price: ${dec(l.unitCents)}`, `    amount: ${dec(l.amount)}`);
  const per = periods(t.lines);
  L.push("---", "", `# ${w.docName} ${inv.number}${inv.test ? " (test)" : ""}`, "", `**${plain(w.head)}**`, "", plain(inv.lead), "",
    "| Field | Value |", "|---|---|",
    `| ${w.cr ? "Credit note number" : "Invoice number"} | ${inv.number} |`, `| Date of issue | ${plain(D(inv.issued))} |`);
  if (w.cr && inv.ref && p) {
    L.push(`| Against invoice | ${inv.ref.number}, ${plain(D(inv.ref.on))} |`);
    if (inv.reason) L.push(`| Reason | ${cell(inv.reason)} |`);
    L.push(`| Refunded on | ${plain(D(p.on))}, to ${cell(p.by)} |`);
  } else {
    L.push(`| ${per[0]} | ${plain(per[1])} |`, p ? `| ${p.how === "debit" ? "Collected on" : "Paid on"} | ${plain(D(p.on))}, by ${cell(p.by)} |` : `| Due by | ${plain(D(inv.due!))} |`);
  }
  if (inv.receipt) L.push(`| Receipt | ${inv.receipt} |`);
  L.push("", "## Parties", "", "| Role | Name | Address | Email | VAT number |", "|---|---|---|---|---|",
    `| From | ${cell(S.name)} | ${cell(S.addr.join(", "))} | ${cell(S.email)} | ${cell(S.vat)} |`,
    `| ${w.cr ? "Credited to" : "Billed to"} | ${cell(b.name + (b.trading ? ", trading as " + b.trading : ""))} | ${cell(b.addr.join(", "))} | ${cell(b.email)} | ${cell(b.vat || "Not given")} |`,
    "", "## Lines", "", "| Description | Supplied | Qty | Unit price | VAT | Amount |", "|---|---|--:|--:|--:|--:|",
    ...t.lines.map((l) => `| ${cell(l.name + (l.detail ? ": " + l.detail : ""))} | ${plain(span(l.from, l.to))} | ${l.qty} | ${dec(l.unitCents)} | ${rc ? "reverse charge" : t.rate + "%"} | ${dec(l.amount)} |`),
    "", "## Totals", "", "| Line | EUR |", "|---|--:|", `| Subtotal, excluding VAT | ${dec(t.sub)} |`, `| ${rc ? "VAT, reverse charge" : `VAT at ${t.rate}% on ${dec(t.sub)}`} | ${dec(t.vat)} |`, `| **${w.cr ? "Total credit" : "Total"}** | **${dec(t.total)}** |`);
  if (t.settled) L.push(`| ${cell(unhtml(w.settledLabel))} | ${dec(t.settled)} |`);
  if (t.due !== t.total) L.push(`| **${w.cr ? "Balance" : "Amount due"}** | **${dec(t.due)}** |`);
  L.push("");
  if (owes(inv)) L.push("## How to pay", "", `${w.od ? `This was due on ${plain(D(inv.due!))}. ` : ""}By card, Apple Pay or Google Pay at ${inv.link}, or by bank transfer:`, "", `- IBAN: ${S.bank.iban}`, `- BIC: ${S.bank.bic}`, `- Reference: ${inv.number}`, "");
  else if (!w.cr && w.payText) L.push("## Payment", "", plain(unhtml(w.payText)), "");
  if (w.note) L.push(`## ${rc ? "Reverse charge" : "Note"}`, "", plain(unhtml(w.note)), "");
  L.push("## Questions", "", `Email ${S.email}.`, "");
  L.push("---", "", `${S.name}, registered in Ireland No. ${S.cro}. VAT ${S.vat}. Registered office ${S.addr.slice(0, 2).join(", ")}, Ireland. Prices exclude VAT; all amounts in euro.`, "");
  return L.join("\n");
}
