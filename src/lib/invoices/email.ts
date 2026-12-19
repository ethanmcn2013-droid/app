import { D, dlong, esc, eur, monthOf, nb, owes, pdfName, plain, words, type Invoice } from "./model";

/**
 * One grammar for every email: the invoice as sent, the reminder when it is
 * overdue, the note when a transfer is on its way, the receipt when it is
 * paid, and the credit note. Ported from the prototype's mailCopy, mailBody,
 * mailDoc and mailText. Each is one adaptive HTML document plus plain text.
 */

function flat(fgv: number, a: number, bgv: number) {
  const v = Math.round(bgv + (fgv - bgv) * a);
  return "#" + v.toString(16).padStart(2, "0").repeat(3);
}
function pal(dark: boolean) {
  return dark
    ? { bg: "#111111", fg: "#ffffff", fg2: flat(255, 0.72, 17), fg3: flat(255, 0.6, 17), rule: flat(255, 0.16, 17), wash: flat(255, 0.06, 17), btn: "#4f46e5" }
    : { bg: "#ffffff", fg: "#111111", fg2: flat(17, 0.72, 255), fg3: flat(17, 0.62, 255), rule: flat(17, 0.12, 255), wash: flat(17, 0.04, 255), btn: "#4f46e5" };
}

export type MailKind = "invoice" | "reminder" | "transfer" | "receipt" | "credit";

export function mailKindOf(inv: Invoice): MailKind {
  const w = words(inv);
  return w.cr ? "credit" : inv.receipt ? "receipt" : w.tr ? "transfer" : w.od ? "reminder" : "invoice";
}

export function mailCopy(inv: Invoice) {
  const w = words(inv), t = w.t, rc = !!inv.receipt, od = w.od, tr = w.tr, p = inv.paid ?? null;
  const short = (iso: string) => nb(dlong(iso).replace(/ \d{4}$/, ""));
  const subject0 = w.cr ? `Credit note ${inv.number}, ${eur(-t.total)} refunded`
    : rc ? `Receipt ${inv.receipt} for invoice ${inv.number}, ${eur(t.total)} paid`
    : tr ? `Invoice ${inv.number}, your transfer of ${eur(t.due)} is on its way`
    : od ? `Reminder: invoice ${inv.number}, ${eur(t.due)} was due on ${short(inv.due!)}`
    : p ? `Invoice ${inv.number} for ${inv.forWhat}, paid`
    : `Invoice ${inv.number} for ${inv.forWhat}, ${eur(t.due)} due by ${short(inv.due!)}`;
  const subject = (inv.test ? "Test: " : "") + subject0;
  // the card holds the numbers, so the intro says only what they cannot
  const body = rc ? "Thank you, your receipt is below."
    : tr ? "Thank you for letting us know. We will email your receipt when it arrives, and send no reminders while it is on its way."
    : od ? `A reminder about your invoice for ${inv.forWhat}. Paid by transfer in the last 2 days? It may still be on its way.`
    : inv.intro;
  // amounts in prose and the hero are unsigned, because the verb carries the sign; the ledger rows keep their minus
  const amount = w.cr ? eur(-t.total) : p ? eur(t.total) : eur(t.due);
  const amountLine = w.cr && p ? `Refunded to ${esc(p.by)} on ${D(p.on)}`
    : p ? `${p.how === "debit" ? "Collected" : "Paid"} on ${D(p.on)} by ${esc(p.by)}`
    : tr ? `Expected by ${D(inv.transfer!.expected)}, reference ${inv.number}`
    : od ? `Was due on ${D(inv.due!)}` : `Due by ${D(inv.due!)}`;
  const lines = t.lines.map((l) => ({ name: l.mail || l.name, sub: monthOf(l.from, l.to) + (l.qty > 1 ? `, ${l.qty} × ${eur(l.unitCents)}` : ""), amt: eur(l.amount) }));
  const sums: Array<[string, string]> = [["Subtotal, excluding VAT", eur(t.sub)], [w.vatLine, eur(t.vat)], [w.cr ? "Total credit" : "Total", eur(t.total)]];
  // once settled, the ledger closes as the sheet does: what was paid, collected or refunded, then what is left
  const after: Array<[string, string]> = p ? [[w.cr ? `Refunded to ${esc(p.by)}` : `${p.how === "debit" ? "Collected by" : "Paid by"} ${esc(p.by)}`, eur(t.settled)], [w.cr ? "Balance" : "Amount due", eur(t.due)]] : [];
  const cta = !p ? (tr ? "View invoice" : `Pay ${eur(t.due)}`) : w.cr ? "View credit note" : rc ? "View receipt" : "View invoice";
  const label = rc ? `Receipt ${inv.receipt}` : `${w.docName} ${inv.number}`;
  const help = "Questions? Reply to this email.";
  return { w, kind: mailKindOf(inv), subject, preheader: `${amount}. ${plain(amountLine)}.`, hi: `Hi ${inv.buyer.contact || inv.buyer.short || inv.buyer.name},`, body, amount, amountLine, lines, sums, after, cta, pay: owes(inv), label, help, url: inv.link, pdf: pdfName(inv) };
}

type BodyOpts = { mode?: "light" | "dark" | "adaptive"; img: string; href?: string };

export function mailBody(inv: Invoice, o: BodyOpts): string {
  const mode = o.mode || "light", A = mode === "adaptive", p = pal(mode === "dark"), m = mailCopy(inv), w = m.w, S = inv.seller;
  const img = o.img, href = esc(o.href || m.url);
  const F = "font-family:Geist,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;", MO = "font-family:'Geist Mono',ui-monospace,Menlo,Consolas,monospace;";
  const lab = `${MO}font-size:12px;line-height:16px;letter-spacing:.08em;text-transform:uppercase;color:${p.fg3};`;
  // a picture in both grounds: the light one shows by default, the dark one only where the client honours the dark block
  const pic = (name: string, s: number, alt: string) => {
    const one = (v: string, extra = "") => `<img src="${img}${name}-${v}@2x.png" width="${s}" height="${s}" alt="${alt}" style="display:block;border:0;outline:none;width:${s}px;height:${s}px${extra}"${A ? ` class="m-${v === "light" ? "lt" : "dk"}"` : ""}>`;
    if (!A) return one(mode);
    return one("light") + `<!--[if !mso]><!-->${one("dark", ";display:none").replace("display:block;", "")}<!--<![endif]-->`;
  };
  const row = (l: string, r: string, i: number, last: boolean) => {
    const pad = `padding:${i ? 10 : 14}px 0 ${last ? 0 : 10}px;`;
    return `<tr><td class="m-bd" style="border-top:1px solid ${p.rule};${pad}vertical-align:top">${l}</td><td class="m-bd m-fg" align="right" style="${F}font-size:15px;line-height:22px;color:${p.fg};border-top:1px solid ${p.rule};${pad}vertical-align:top;white-space:nowrap;font-variant-numeric:tabular-nums">${r}</td></tr>`;
  };
  const nm = (a: string, b: string) => `<div class="m-fg" style="${F}font-size:15px;line-height:22px;color:${p.fg}">${esc(a)}</div>${b ? `<div class="m-fg3" style="${F}font-size:13px;line-height:18px;color:${p.fg3}">${b}</div>` : ""}`;
  const lineRows = m.lines.map((l, i) => row(nm(l.name, l.sub), l.amt, i, false)).join("");
  const totPad = m.after.length ? "12px 0 10px" : "12px 0 0";
  const sumRows = m.sums.map(([k, v], i) => {
    if (i !== m.sums.length - 1) return row(`<div class="m-fg2" style="${F}font-size:15px;line-height:22px;color:${p.fg2}">${k}</div>`, v, 1, false);
    return `<tr><td class="m-tot m-fg" style="border-top:5px double ${p.fg};padding:${totPad};${F}font-size:17px;line-height:24px;font-weight:600;color:${p.fg}">${k}</td><td class="m-tot m-fg" align="right" style="border-top:5px double ${p.fg};padding:${totPad};${F}font-size:17px;line-height:24px;font-weight:600;color:${p.fg};white-space:nowrap;font-variant-numeric:tabular-nums">${v}</td></tr>`;
  }).join("") + m.after.map(([k, v], i) => {
    const key = i === m.after.length - 1;
    return row(`<div class="${key ? "m-fg" : "m-fg2"}" style="${F}font-size:15px;line-height:22px;color:${key ? p.fg : p.fg2};font-weight:${key ? 600 : 400}" data-k="${key ? "maildue" : "mailsettled"}">${k}</div>`, key ? `<span style="font-weight:600">${v}</span>` : v, 1, key);
  }).join("");
  // the one indigo moment: a pay button runs the width of the card, any other button sits at its own width
  const bw = m.pay ? 510 : Math.round(m.cta.length * 8.6 + 40);
  const button = `<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${href}" style="height:44px;v-text-anchor:middle;width:${bw}px" arcsize="23%" stroke="f" fillcolor="${p.btn}"><w:anchorlock/><center style="color:#ffffff;font-family:'Segoe UI',Arial,sans-serif;font-size:15px;font-weight:bold">${m.cta}</center></v:roundrect><![endif]-->
<!--[if !mso]><!--><table role="presentation" cellpadding="0" cellspacing="0" border="0"${m.pay ? ' width="100%"' : ""}><tr><td class="m-btn" bgcolor="${p.btn}" align="center" style="background:${p.btn};border-radius:10px;padding:12px 20px"><a href="${href}" style="display:block;${F}font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;font-variant-numeric:tabular-nums" data-k="mailbtn">${m.cta}</a></td></tr></table><!--<![endif]-->`;
  const test = inv.test ? `<tr><td class="m-fg2" style="${lab}padding:0 0 16px">Test invoice. The seller details are placeholders.</td></tr>` : "";
  return `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(plain(m.preheader))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="m-bg" bgcolor="${p.bg}" style="background:${p.bg};${F}">
<tr><td align="center" class="m-outer" style="padding:36px 40px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%">
${test}<tr><td class="m-fg" style="${F}font-size:16px;line-height:24px;color:${p.fg};padding:0 0 12px">${esc(m.hi)}</td></tr>
<tr><td class="m-fg2" style="${F}font-size:16px;line-height:24px;color:${p.fg2};padding:0 0 28px" data-k="mailbody">${esc(m.body)}</td></tr>
<tr><td class="m-bd" style="border:1px solid ${p.rule};border-radius:12px;padding:24px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr><td class="m-fg3" style="${lab}white-space:nowrap">${m.label}</td><td align="right"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:8px;vertical-align:middle">${pic("state-" + w.state.toLowerCase().replace(/ /g, "-"), 12, "")}</td><td class="m-fg" style="${lab}color:${p.fg};vertical-align:middle">${w.state}</td></tr></table></td></tr>
  <tr><td colspan="2" class="m-fg m-amt" style="${F}font-size:38px;line-height:40px;font-weight:600;letter-spacing:-.03em;color:${p.fg};padding:16px 0 8px;font-variant-numeric:tabular-nums" data-k="mailamt">${m.amount}</td></tr>
  <tr><td colspan="2" class="m-fg2" style="${F}font-size:15px;line-height:22px;color:${p.fg2};padding:0 0 20px">${m.amountLine}</td></tr>
  <tr><td colspan="2" style="padding:0 0 24px">${button}</td></tr>
  ${lineRows}${sumRows}
  </table>
</td></tr>
<tr><td class="m-fg2" style="padding:24px 0 0;${F}font-size:15px;line-height:22px;color:${p.fg2}" data-k="help">${m.help}</td></tr>
<tr><td style="padding:48px 0 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr><td style="padding:0 0 16px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:8px">${pic("mark", 20, "")}</td><td class="m-fg" style="${F}font-size:17px;line-height:24px;font-weight:600;letter-spacing:-.01em;color:${p.fg}">Signal Studio</td></tr></table></td></tr>
  <tr><td class="m-bd" style="border-top:1px solid ${p.rule};padding:16px 0 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:16px"><a href="https://www.instagram.com/signalstudio.ie">${pic("instagram", 16, "Instagram")}</a></td><td><a href="https://www.linkedin.com/company/signalstudio">${pic("linkedin", 16, "LinkedIn")}</a></td></tr></table></td></tr>
  <tr><td class="m-fg2" style="${F}font-size:13px;line-height:20px;color:${p.fg2};padding:16px 0 0">Project management in plain English.</td></tr>
  <tr><td style="${F}font-size:13px;line-height:20px;padding:4px 0 0"><a class="m-fg" href="https://signalstudio.ie" style="color:${p.fg};text-decoration:underline;text-underline-offset:3px;font-weight:600">signalstudio.ie →</a></td></tr>
  <tr><td class="m-fg3" style="${F}font-size:13px;line-height:18px;color:${p.fg3};padding:16px 0 0">${esc(S.name)} · ${esc(S.town)}</td></tr>
  <tr><td class="m-fg3" style="${F}font-size:13px;line-height:18px;color:${p.fg3}">Registered in Ireland No.&nbsp;${esc(S.cro)}</td></tr>
  </table>
</td></tr>
</table></td></tr></table>`;
}

/** The document that is sent: one adaptive file, light inline, dark by class. */
export function mailDoc(inv: Invoice, o: { img: string }): string {
  const m = mailCopy(inv), l = pal(false), d = pal(true);
  const dark = `.m-bg{background:${d.bg}!important}.m-fg{color:${d.fg}!important}.m-fg2{color:${d.fg2}!important}.m-fg3{color:${d.fg3}!important}.m-bd{border-color:${d.rule}!important}.m-wash{background:${d.wash}!important}.m-tot{border-top-color:${d.fg}!important}`;
  const ogsc = dark.split("}").filter(Boolean).map((r) => {
    const [sel, body] = r.split("{");
    return /background/.test(body) ? `[data-ogsb] ${sel}{${body}}` : `[data-ogsc] ${sel}{${body}}`;
  }).join("");
  const css = `:root{color-scheme:light dark;supported-color-schemes:light dark}
body{margin:0;padding:0;-webkit-text-size-adjust:100%}
img{-ms-interpolation-mode:bicubic}
@media (prefers-color-scheme:dark){${dark}.m-lt{display:none!important}.m-dk{display:block!important}}
${ogsc}
@media (max-width:600px){.m-outer{padding:28px 16px 32px!important}.m-amt{font-size:32px!important;line-height:36px!important}}`;
  return `<!doctype html><html lang="en-IE" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(plain(m.subject))}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>${css}</style></head><body class="m-bg" style="margin:0;background:${l.bg}">${mailBody(inv, { mode: "adaptive", img: o.img })}</body></html>`;
}

export function mailText(inv: Invoice): string {
  const m = mailCopy(inv), S = inv.seller, pad = (s: string) => (s + ":").padEnd(10, " ");
  const un = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
  const L = (a: string, b: string) => plain(un(a)).padEnd(40, " ") + plain(b).padStart(12, " ");
  return plain([m.subject, "", m.hi, "", m.body, "",
    ...(inv.test ? ["Test invoice. The seller details are placeholders.", ""] : []),
    pad("Amount") + m.amount + ", " + un(m.amountLine.charAt(0).toLowerCase() + m.amountLine.slice(1)),
    ...(inv.receipt ? [pad("Receipt") + inv.receipt] : []),
    pad(m.w.docName === "Invoice" ? "Invoice" : "Credit") + inv.number, "",
    ...m.lines.map((l) => L(l.name + ", " + l.sub, l.amt)), ...m.sums.map(([k, v]) => L(k, v)), ...m.after.map(([k, v]) => L(k, v)), "",
    (m.pay ? `${m.cta}: ` : "View online: ") + m.url,
    `PDF: ${m.url}/pdf`, "",
    m.help, "",
    "-- ", "Signal Studio", "Project management in plain English.", "signalstudio.ie", `${S.name} · ${S.town}`, "Registered in Ireland No. " + S.cro].join("\n"));
}
