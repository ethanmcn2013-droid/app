import { esc, eur, owes, plain, qn, span, words, type Invoice } from "./model";

/**
 * The A4 sheet as HTML strings, ported from the prototype's sheetParts().
 * Every buyer-supplied value is escaped here. The client paginator lays the
 * parts onto real A4 pages (desktop and print) or one continuous sheet (phone).
 */

export const MARK = (s = 20, cls = "") =>
  `<svg class="mk${cls ? " " + cls : ""}" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.75" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="4.3" fill="currentColor"/></svg>`;

/** State glyph in ink density and shape, never hue. */
export const GLYPH_INNER = (st: string) =>
  st === "Due" ? ""
  : st === "On its way" ? '<circle cx="6" cy="6" r="1.5" fill="currentColor"/>'
  : st === "Overdue" ? '<path d="M6 3.4V6h2.1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
  : st === "Refunded" ? '<path d="M3.25 6h5.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'
  : '<circle class="dot" cx="6" cy="6" r="2.5" fill="currentColor"/>';
export const GLYPH = (st: string) =>
  `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" data-glyph="${st}"><circle cx="6" cy="6" r="5.25" fill="none" stroke="currentColor" stroke-width="1.5"/>${GLYPH_INNER(st)}</svg>`;

export type SheetParts = {
  docName: string;
  number: string;
  owes: boolean;
  top: string;
  head: string;
  facts: string;
  parties: string;
  rows: string[];
  /** The table opening and closing around its rows, for page n. */
  tableOpen: (n: number) => string;
  tableClose: string;
  settle: string;
  foot: (pg: string) => string;
};

export function sheetParts(inv: Invoice, o: { hosted?: boolean } = {}): SheetParts {
  const w = words(inv), t = w.t, b = inv.buyer, S = inv.seller, H = o.hosted ? "h2" : "h1";
  const testMark = inv.test ? `<span class="lab test" title="Placeholder seller details: not a valid tax invoice">Test</span>` : "";
  const docid = `<div class="docid">${testMark}<span class="lab">${w.docName}</span><span class="code" data-k="no">${inv.number}</span></div>`;
  const top = o.hosted
    ? `<header class="s-top s-hosted">${docid}</header>`
    : `<header class="s-top"><div class="lock">${MARK(20)}Signal Studio</div>${docid}</header>`;
  const head = o.hosted ? "" : `<section class="s-head"><p class="lab state">${GLYPH(w.state)}<span>${w.state}</span></p><${H} class="hl" data-k="head">${w.head}</${H}><p class="lead">${esc(inv.lead)}</p>${owes(inv) ? `<a class="paytop num" href="${esc(inv.link)}">Pay ${eur(t.due)}</a>` : ""}</section>`;
  // a fact longer than one track (about 18 mono characters) takes two tracks rather than wrap
  const facts = `<dl class="facts g4">${w.facts.map(([k, v, cls]) => {
    const c = cls || (plain(v).length > 18 ? "w2" : "");
    return `<div${c ? ` class="${c}"` : ""}><dt class="lab">${k}</dt><dd>${v}</dd></div>`;
  }).join("")}</dl>`;
  const parties = `<section class="parties g4"><div class="party from"><p class="lab">From</p><p class="who">${esc(S.name)}</p>${S.addr.map((a) => `<p>${esc(a)}</p>`).join("")}<p class="vatno code"><span class="lab">VAT</span>${esc(S.vat)}</p></div><div class="party to"><p class="lab">${w.cr ? "Credited to" : "Billed to"}</p><p class="who">${esc(b.name)}</p>${b.trading ? `<p>${esc(b.trading)}</p>` : ""}${b.addr.map((a) => `<p>${esc(a)}</p>`).join("")}<p>${esc(b.email)}</p>${b.vat ? `<p class="vatno code"><span class="lab">VAT</span>${esc(b.vat)}</p>` : ""}</div></section>`;
  const rc = inv.vat === "reverse_charge";
  // name, then the period on its own mono line, then the words: never mono and sans on one line
  const rows = t.lines.map((l) => `<tr data-line><th scope="row" class="desc"><span class="nm">${esc(l.name)}</span><span class="per own" data-k="per">${span(l.from, l.to)}</span>${l.detail ? `<span class="dt">${esc(l.detail)}</span>` : ""}<span class="mob num">${qn(l.qty)} × ${eur(l.unitCents)}${rc ? ", reverse charge" : `, VAT ${t.rate}%`}</span></th><td class="c-q num" data-k="qty">${qn(l.qty)}</td><td class="c-u num" data-k="unit">${eur(l.unitCents)}</td><td class="c-v num${rc ? " rc" : ""}">${rc ? "Reverse charge" : t.rate + "%"}</td><td class="c-a num" data-k="amt">${eur(l.amount)}</td></tr>`);
  const tableOpen = (n: number) => `<table class="lines"><caption class="vh">Lines on ${w.docName.toLowerCase()} ${inv.number}${n > 1 ? ", continued" : ""}</caption><colgroup><col class="k-d"><col class="k-q"><col class="k-u"><col class="k-v"><col class="k-a"></colgroup><thead><tr><th scope="col" class="lab desc">Description</th><th scope="col" class="lab c-q">Qty</th><th scope="col" class="lab c-u">Unit price</th><th scope="col" class="lab c-v">VAT</th><th scope="col" class="lab c-a">Amount</th></tr></thead><tbody>`;
  const tableClose = "</tbody></table>";
  const sum = [
    `<div><dt>Subtotal, excluding VAT</dt><dd data-k="sub">${eur(t.sub)}</dd></div>`,
    `<div><dt>${w.vatLine}</dt><dd data-k="vat">${eur(t.vat)}</dd></div>`,
    `<div class="tot"><dt>${w.cr ? "Total credit" : "Total"}</dt><dd data-k="total">${eur(t.total)}</dd></div>`,
  ];
  if (t.settled !== 0) sum.push(`<div class="after"><dt>${w.settledLabel}</dt><dd data-k="settled">${eur(t.settled)}</dd></div>`);
  if (t.due !== t.total) sum.push(`<div class="key${t.settled ? "" : " after"}"><dt>${w.cr ? "Balance" : "Amount due"}</dt><dd data-k="due">${eur(t.due)}</dd></div>`);
  const help = `<p class="q">Questions: <a class="mail" href="mailto:${esc(S.email)}?subject=${encodeURIComponent(w.docName + " " + inv.number)}">${esc(S.email)}</a></p>`;
  let pay: string;
  if (owes(inv)) {
    pay = `<div class="blk"><p class="lab">How to pay</p><div class="payrow"><a class="paybtn num" href="${esc(inv.link)}">Pay ${eur(t.due)} by card</a><span class="payurl code">${esc(inv.link.replace(/^https?:\/\//, ""))}</span></div></div><div class="blk"><p class="lab">Or by bank transfer</p><dl class="bank"><dt>IBAN</dt><dd>${esc(S.bank.iban)}</dd><dt>BIC</dt><dd>${esc(S.bank.bic)}</dd><dt>Reference</dt><dd>${inv.number}</dd></dl></div>`;
  } else if (!w.cr) pay = `<div class="blk"><p class="lab">Payment</p><p>${w.payText ?? ""}</p></div>`;
  else pay = "";
  if (w.note) pay += `<div class="blk"><p class="lab">${rc ? "Reverse charge" : "Note"}</p><p>${w.note}</p></div>`;
  pay += help;
  // totals first in the reading order; the grid puts How to pay on the left on wide pages
  const settle = `<div class="settle g4"><dl class="sum">${sum.join("")}</dl><div class="pay">${pay}</div></div>`;
  const foot = (pg: string) => `<footer class="s-foot"><div><p>${esc(S.name)} · Registered in Ireland No.&nbsp;${esc(S.cro)}</p><p>VAT ${esc(S.vat)}</p></div><span class="pg lab">${inv.number}${pg ? " · " + pg : ""}</span></footer>`;
  return { docName: w.docName, number: inv.number, owes: owes(inv), top, head, facts, parties, rows, tableOpen, tableClose, settle, foot };
}

/** The document title, so a saved PDF carries its own name. */
export const docTitle = (inv: Invoice) => `${inv.kind === "credit_note" ? "Credit note" : "Invoice"} ${inv.number}${inv.receipt ? ", paid" : ""}`;
