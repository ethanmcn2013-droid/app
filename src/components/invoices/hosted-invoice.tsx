"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import * as Sentry from "@sentry/nextjs";
import { GLYPH, MARK } from "@/lib/invoices/document";
import { D, esc, eur, monthOf, owes, pdfName, words, type Invoice } from "@/lib/invoices/model";
import { notSentAction, sentTransferAction } from "@/app/i/[token]/actions";
import { copyText } from "@/lib/copy-text";
import { InvoiceDocument } from "./invoice-document";

const svg = (html: string) => ({ __html: html });
/** Document numbers in prose never break at the hyphen. */
const nwNumbers = (s: string) => esc(s).replace(/\b[A-Z]{2}-\d{4}\b/g, '<span class="nw">$&</span>');

function CopyButton({ value, what }: { value: string; what: string }) {
  const [said, setSaid] = useState<"Copied" | "Failed" | null>(null);
  return (
    <button
      className="cp"
      type="button"
      aria-label={said === "Copied" ? `Copied ${what}` : said ? `${what} not copied. Select it and copy it by hand.` : `Copy ${what}`}
      onClick={async () => {
        const copied = await copyText(value);
        setSaid(copied ? "Copied" : "Failed");
        setTimeout(() => setSaid(null), copied ? 1600 : 4000);
      }}
    >
      {said ?? "Copy"}
    </button>
  );
}

export function HostedInvoice({ invoice: inv, demo, landed, openFull }: { invoice: Invoice; demo: boolean; landed: boolean; openFull: boolean }) {
  const router = useRouter();
  const w = words(inv), t = w.t, b = inv.buyer, S = inv.seller;
  const paidNow = !!inv.receipt;
  const who = b.short || b.trading || b.name;
  const [xfer, setXfer] = useState(false);
  const [full, setFull] = useState(openFull);
  const [pending, start] = useTransition();
  const [unsent, setUnsent] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  const fullRef = useRef<HTMLDivElement>(null);
  const base = `/i/${encodeURIComponent(inv.token)}`;
  // demo only: the downloads follow the moment on screen
  const q = demo ? (paidNow ? "?moment=paid" : w.tr ? "?moment=transfer" : w.od ? "?moment=overdue" : "") : "";

  // paying lands at the top, so the thank-you and the filling glyph are in view
  useEffect(() => {
    if (landed && (paidNow || w.tr)) { scrollTo(0, 0); head.current?.focus({ preventScroll: true }); }
  }, [landed, paidNow, w.tr]);

  const lead = paidNow ? "Thank you. We have emailed your receipt."
    : w.tr ? "We will email your receipt when it arrives."
    : w.od ? "Paid by transfer in the last 2 days? It may still be on its way."
    : `${w.docName} ${inv.number} for ${who}.`;

  const goMoment = (m: "transfer" | "due") => start(async () => {
    setUnsent(false);
    let res;
    try {
      res = m === "transfer" ? await sentTransferAction(inv.token) : await notSentAction(inv.token);
    } catch (error) {
      // A dropped connection must not take the invoice off the screen.
      Sentry.captureException(error);
      setUnsent(true);
      return;
    }
    if (res.demo) router.push(`${base}?moment=${m}${m === "transfer" ? "&landed=1" : ""}`);
    else router.refresh();
  });

  // Always on the page, so a screen reader hears the words arrive.
  const notice = <p className="h-small h-unsent" role="status">{unsent ? "We did not get that. Check your connection, then try again." : ""}</p>;

  let panel: React.ReactNode;
  if (w.tr && inv.transfer) {
    panel = (
      <aside className="h-pay" aria-labelledby="payh">
        <p className="lab" id="payh">What happens next</p>
        <ol className="steps">
          <li><span dangerouslySetInnerHTML={svg(GLYPH("Paid"))} /><b>You sent {eur(t.due)}</b><span className="when" dangerouslySetInnerHTML={svg(`${D(inv.transfer.told)}, reference ${inv.number}`)} /></li>
          <li><span dangerouslySetInnerHTML={svg(GLYPH("On its way"))} /><b>It reaches our bank</b><span className="when" dangerouslySetInnerHTML={svg(`Usually by ${D(inv.transfer.expected)}`)} /></li>
          <li className="next"><span dangerouslySetInnerHTML={svg(GLYPH("Due"))} /><b>We email your receipt</b><span className="when">To {b.email}</span></li>
        </ol>
        <p className="h-small">No reminders while it is on its way.</p>
        <button className="tl" type="button" disabled={pending} onClick={() => goMoment("due")}>Not sent yet? See ways to pay</button>
        {notice}
      </aside>
    );
  } else if (!inv.paid) {
    const pay = (m: string) => `${base}/pay?method=${m}`;
    panel = (
      <aside className="h-pay" aria-label="Pay">
        <a className="pm card num" href={pay("card")}>Pay {eur(t.due)} by card</a>
        <div className="pm-row"><a className="pm" href={pay("apple")}>Apple Pay</a><a className="pm" href={pay("google")}>Google Pay</a></div>
        <button className="tl xbtn" type="button" aria-expanded={xfer} aria-controls="xfer" onClick={() => setXfer((x) => !x)}>Pay by bank transfer</button>
        <div className="xfer" id="xfer" hidden={!xfer}>
          <dl className="hbank">
            <div><dt>IBAN</dt><dd>{S.bank.iban}<CopyButton value={S.bank.iban.replace(/ /g, "")} what="IBAN" /></dd></div>
            <div><dt>BIC</dt><dd>{S.bank.bic}<CopyButton value={S.bank.bic} what="BIC" /></dd></div>
            <div><dt>Reference</dt><dd>{inv.number}<CopyButton value={inv.number} what="reference" /></dd></div>
          </dl>
          <p className="h-small">Use <span className="nw">{inv.number}</span> as the reference.</p>
          <button className="tl" type="button" disabled={pending} onClick={() => goMoment("transfer")}>I have sent a bank transfer</button>
          {notice}
        </div>
      </aside>
    );
  } else {
    // the headline already gives the amount and the date, so the card keeps only what it cannot
    const p = inv.paid;
    const rows: Array<[string, string]> = w.cr ? [["To", p.by], ["Against", inv.ref?.number ?? ""]]
      : paidNow ? [["By", p.by], ["Receipt", inv.receipt!], ["Invoice", inv.number]]
      : [[p.how === "debit" ? "Collected by" : "Paid by", p.by]];
    panel = (
      <aside className="h-pay" aria-labelledby="payh">
        <p className="lab" id="payh">{w.cr ? "Refund" : paidNow ? "Receipt" : "Payment"}</p>
        <dl className="rcpt">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl>
        {w.cr ? <p className="h-small">Card refunds usually show within 5 to 10 working days.</p> : null}
      </aside>
    );
  }

  const fullLabel = `full ${w.docName.toLowerCase()}`;
  return (
    <div className={`hosted${owes(inv) ? " has-pay" : ""}${landed && (paidNow || w.tr) ? " moment" : ""}`}>
      <header className="h-top">
        <div className="lock" dangerouslySetInnerHTML={svg(`${MARK(20)}Signal Studio`)} />
        <a className="h-help" href={`mailto:${S.email}?subject=${encodeURIComponent(w.docName + " " + inv.number)}`}>Questions?&nbsp;<b>{S.email}</b></a>
      </header>
      {inv.test ? <p className="h-note lab">{demo ? "Sample invoice. No payment is taken." : "Test invoice. The seller details are placeholders."}</p> : null}
      <section className="h-main">
        <div className="h-sum">
          <p className="lab state"><span dangerouslySetInnerHTML={svg(GLYPH(w.state))} style={{ display: "contents" }} /><span>{w.state}</span></p>
          <h1 className="hl" data-k="hhead" tabIndex={-1} ref={head} dangerouslySetInnerHTML={svg(w.head)} />
          <p className="lead" dangerouslySetInnerHTML={svg(nwNumbers(lead))} />
        </div>
        {panel}
        <section className="h-card" aria-label="Summary">
          <table className="hs"><tbody>
            {t.lines.map((l, i) => (
              <tr key={i}><th scope="row"><span className="nm">{l.mail || l.name}</span><span className="per" dangerouslySetInnerHTML={svg(`${monthOf(l.from, l.to)}${l.qty > 1 ? `, ${l.qty} × ${eur(l.unitCents)}` : ""}`)} /></th><td>{eur(l.amount)}</td></tr>
            ))}
            <tr className="s"><th scope="row">Subtotal, excluding VAT</th><td>{eur(t.sub)}</td></tr>
            <tr className="s"><th scope="row">{w.vatLine}</th><td>{eur(t.vat)}</td></tr>
            <tr className="tot"><th scope="row">{w.cr ? "Total credit" : "Total"}</th><td data-k="htotal">{eur(t.total)}</td></tr>
          </tbody></table>
        </section>
        <div className="h-act">
          <a className="ghost" href={`${base}/pdf${q}`} data-k="pdf" data-name={pdfName(inv)}>Download PDF</a>
          <button className="tl" type="button" aria-expanded={full} aria-controls="hfull" onClick={() => {
            setFull((f) => !f);
            if (!full) requestAnimationFrame(() => fullRef.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
          }}>{full ? "Hide" : "View"} {fullLabel}</button>
        </div>
      </section>
      <div className="h-full" id="hfull" ref={fullRef}>{full ? <InvoiceDocument invoice={inv} hosted /> : null}</div>
      <p className="h-foot"><a className="tl" href={`${base}/md${q}`} data-dl="md">Download markdown</a></p>
    </div>
  );
}
