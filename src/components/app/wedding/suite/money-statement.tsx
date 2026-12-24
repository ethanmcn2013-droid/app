"use client";
import { useMoneyView, useWedding, type Money } from "./wedding-context";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { SET_ASIDE_LABEL, arrivedTotal, dayWords, inHand, isOwnMoney, owedList, paidLine, totals, type MoneyData, type Source } from "./money-model";
import { weddingWords } from "@/lib/wedding/couple";
import { downloadStatement } from "./money-download";
import { CoupleNames, PaperSprig, SuiteDialog, useCopy, useOutboundLink } from "./suite-ui";
import ui from "./suite.module.css";
import m from "./money.module.css";

/**
 * The money, on one page: what a couple sends to a parent who is helping to
 * pay. It sits beside the invitation and the table sign, on the same ivory
 * paper and serif, and every figure on it is the one the tabs show. It
 * downloads as a page to print or save as a PDF, the way Seating's sign does.
 *
 * What one family gives is nobody else's business. The couple say who the
 * page is for; a contributor's page shows their own line and one total for
 * everyone else. Their own line reads as a gift, not a bill: nothing on their
 * page is "due" or "late", and it ends with thanks.
 *
 * Only the sample offers a link and an email, and its links are made up. A
 * wedding's figures aren't kept behind a link, so a real one never offers any.
 */

const LINK_BASE = "https://signalstudio.ie/money/mara-and-finn-";
/** The couple's own page, with every contribution on it. */
const OWN_CODE = "6t4w";
/** A short code per reader, so each link opens that reader's page and no other. */
function readerCode(id: string): string {
  let hash = 7;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 1679616;
  return hash.toString(36).padStart(4, "0");
}

const FULL_DATE = new Intl.DateTimeFormat("en-IE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const isDate = (iso: string | null): iso is string => Boolean(iso && /^\d{4}-\d{2}-\d{2}/.test(iso));
const format = (iso: string, how: Intl.DateTimeFormat): string => how.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`)).replace(",", "");

/** What one person is giving, said to them: what it is towards and roughly when, or thanks once it has come. */
function giftWords(eur: Money, source: Source, year: string): string {
  const rest = source.promised - source.arrived;
  if (rest <= 0) return `${eur(source.promised)}, received with thanks`;
  const towards = source.covers ? ` towards ${source.covers.charAt(0).toLowerCase()}${source.covers.slice(1)}` : "";
  const around = source.arrives ? `, around ${dayWords(source.arrives, year)}` : "";
  const coming = `${eur(rest)}${towards}${around}`;
  return source.arrived > 0 ? `${eur(source.arrived)} received with thanks, and ${coming}` : coming;
}

/** A figure, with "about" in front when any of it is an estimate. */
function Figure({ amount, about = false, name }: { amount: number; about?: boolean; name?: string }) {
  const { eur } = useMoneyView();
  return <td className={m.stNum} data-statement={name}>{about ? <em>about </em> : null}{eur(amount)}</td>;
}

export function MoneyStatement({
  open, onClose, data, today, weddingDate,
}: { open: boolean; onClose: () => void; data: MoneyData; today: string; weddingDate: string | null }) {
  const { eur, couple } = useMoneyView();
  const { sample } = useWedding();
  const paper = useRef<HTMLElement>(null);
  const copy = useCopy();
  const outbound = useOutboundLink();
  const forId = useId();
  const [copied, setCopied] = useState(false);
  /** Who the page is for: nobody but the couple, or one of the people helping to pay. */
  const [readerId, setReaderId] = useState<string | null>(null);
  const radios = useRef<Record<string, HTMLButtonElement | null>>({});
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const readers = data.sources.filter((s) => !isOwnMoney(s));
  const reader = readers.find((s) => s.id === readerId) ?? null;
  const choices: readonly { id: string | null; label: string }[] = [{ id: null, label: "Just us" }, ...readers.map((s) => ({ id: s.id, label: s.name }))];
  const choose = (id: string | null) => { setReaderId(id); setCopied(false); window.clearTimeout(timer.current); };
  const onReaderKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = choices.findIndex((c) => c.id === (reader?.id ?? null));
    const move = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    const next = event.key === "Home" ? choices[0] : event.key === "End" ? choices.at(-1) : move ? choices[(index + move + choices.length) % choices.length] : undefined;
    if (!next) return;
    event.preventDefault();
    choose(next.id);
    radios.current[next.id ?? "us"]?.focus();
  };
  const copyLink = () => {
    if (reader) copy(`${LINK_BASE}${readerCode(reader.id)}`, `Link copied. ${reader.name} will see only their own part.`);
    else copy(`${LINK_BASE}${OWN_CODE}`, "Link copied. This one shows what everyone is giving, so keep it to the two of you.");
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2400);
  };

  const t = totals(data);
  const line = paidLine(eur, data);
  const rough = t.estimates > 0;
  /** What is still to go out to suppliers. Money held back is not owed to anyone, so it has its own line. */
  const toPay = t.bookedLeft + t.estimates;
  /** Dates carry a year only when it is not the wedding year. */
  const year = isDate(weddingDate) ? weddingDate : today;
  const next = owedList(data.costs).slice(0, 3);
  const promised = data.sources.reduce((total, s) => total + s.promised, 0);
  const arrived = arrivedTotal(data);
  /** A contributor's page never names whose money is late. */
  const hand = inHand(eur, data, today, "We", reader === null);
  const others = reader ? data.sources.filter((s) => s.id !== reader.id) : [];
  const shown = reader ? [reader] : data.sources;
  const titled = `The money for ${weddingWords(couple)}, on one page`;
  /** Opens the reader's own mail with a subject and nothing else: the figures stay on the page. */
  const emailHref = `mailto:?subject=${encodeURIComponent(titled)}`;

  return (
    <SuiteDialog
      open={open}
      onClose={onClose}
      title="The money, on one page"
      sub={reader
        ? `For ${reader.name}. They see their own part and one total for everyone else. Nothing is sent.`
        : "For the two of you. It shows what everyone is giving. Nothing is sent."}
      width={662}
      footer={sample ? (
        <>
          <p className={ui.dialogNote}>Downloads are switched off in this sample.</p>
          <button type="button" className={`${ui.btn} ${m.stDownload}`} disabled>Download PDF</button>
          <a className={ui.btn} href={emailHref} onClick={outbound}>Email it</a>
          <button type="button" className={`${ui.btnPrimary} ${m.stCopy}`} onClick={copyLink}>{copied ? "Link copied" : "Copy a link"}</button>
        </>
      ) : (
        <>
          <p className={ui.dialogNote}>Opens in your browser to print, or save as a PDF.</p>
          <button type="button" className={ui.btnPrimary} onClick={() => { if (paper.current) downloadStatement(paper.current, titled, couple, reader?.name ?? null); }}>Download</button>
        </>
      )}
    >
      {readers.length ? (
        <div className={m.stFor}>
          <p id={forId} className={m.stForLabel}>Who is this for?</p>
          <div className={`${ui.segmented} ${m.readers}`} role="radiogroup" aria-labelledby={forId} onKeyDown={onReaderKey}>
            {choices.map((choice) => {
              const on = choice.id === (reader?.id ?? null);
              return (
                <button
                  key={choice.id ?? "us"}
                  ref={(node) => { radios.current[choice.id ?? "us"] = node; }}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  data-reader={choice.id ?? "us"}
                  onClick={() => choose(choice.id)}
                >
                  {choice.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      <article ref={paper} className={m.statement} data-statement="page" data-reader={reader?.id ?? "us"} aria-label={titled}>
        <PaperSprig corner="top" />
        <PaperSprig corner="foot" />
        <header className={m.stHead}>
          <p className={m.stEyebrow}>The money for{couple.names ? " the wedding of" : ""}</p>
          <p className={m.stTitle}><CoupleNames /></p>
          <span className={m.stRule} aria-hidden="true" />
          {isDate(weddingDate) ? <p className={m.stWhen}>{format(weddingDate, FULL_DATE)}</p> : null}
          <p className={m.stAsOf}>As it stands on {dayWords(today, year)}</p>
          {reader ? <p className={m.stPrepared} data-statement="for">Prepared for {reader.name}</p> : null}
        </header>

        <section className={m.stSection}>
          <h3 className={m.stLabel}>What the day costs</h3>
          <table className={m.stTable}>
            <tbody>
              <tr className={m.stLead}><th scope="row">Planned in all</th><Figure amount={t.planned} about={rough} name="planned" /></tr>
              {t.paid + t.bookedLeft > 0 ? <tr className={m.stPart}><th scope="row">Booked with suppliers</th><Figure amount={t.paid + t.bookedLeft} name="booked" /></tr> : null}
              {t.estimates > 0 ? <tr className={m.stPart}><th scope="row">Estimates</th><Figure amount={t.estimates} about name="estimates" /></tr> : null}
              {t.aside > 0 ? <tr className={m.stPart}><th scope="row">{SET_ASIDE_LABEL}</th><Figure amount={t.aside} name="aside" /></tr> : null}
              {t.budget !== null ? <tr className={m.stLead}><th scope="row">Our budget</th><Figure amount={t.budget} name="budget" /></tr> : null}
              {t.budget !== null && (t.under || t.over) ? (
                <tr className={m.stPart}><th scope="row">{t.over ? "Over budget by" : "Under budget by"}</th><Figure amount={t.over || t.under} about={rough} name="margin" /></tr>
              ) : null}
            </tbody>
          </table>
        </section>

        <section className={m.stSection}>
          <h3 className={m.stLabel}>Paid, and still to pay</h3>
          <table className={m.stTable}>
            <tbody>
              <tr className={m.stLead}>
                <th scope="row">
                  Paid so far
                  {line.suppliers ? <span className={m.stSub}>{line.settled} of {line.suppliers} {line.suppliers === 1 ? "supplier" : "suppliers"} paid in full</span> : null}
                </th>
                <Figure amount={t.paid} name="paid" />
              </tr>
              <tr className={m.stLead}><th scope="row">Still to pay</th><Figure amount={toPay} about={rough} name="toPay" /></tr>
              {t.aside > 0 ? <tr className={m.stLead}><th scope="row">{SET_ASIDE_LABEL}</th><Figure amount={t.aside} name="heldBack" /></tr> : null}
            </tbody>
          </table>
          {next.length ? (
            <>
              <p className={m.stNext}>{next.length === 1 ? "The next date" : `The next ${next.length === 2 ? "two" : "three"} dates`}</p>
              <table className={`${m.stTable} ${m.stDates}`}>
                <tbody>
                  {next.map((d) => (
                    <tr key={d.payment.id} data-statement-next={d.payment.id}>
                      <td className={m.stDay}>{d.payment.due < today && !reader ? <>{dayWords(d.payment.due, year)}, late</> : dayWords(d.payment.due, year)}</td>
                      <th scope="row">{d.cost.supplier ?? d.cost.name}{d.cost.supplier ? <span className={m.stSub}>{d.cost.name}</span> : null}</th>
                      <Figure amount={d.payment.amount} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : null}
        </section>

        {data.sources.length ? (
          <section className={m.stSection}>
            <h3 className={m.stLabel}>Who is contributing</h3>
            <table className={`${m.stTable} ${m.stWho}`}>
              <thead>
                <tr><th scope="col"><span className={ui.srOnly}>From</span></th><th scope="col" className={m.stNum}>Promised</th><th scope="col" className={m.stNum}>Arrived</th></tr>
              </thead>
              <tbody>
                {shown.map((s) => {
                  const rest = s.promised - s.arrived;
                  return (
                    <tr key={s.id} data-statement-source={s.id}>
                      <th scope="row">
                        {s.name}
                        {reader
                          ? <span className={m.stSub} data-statement="gift">{giftWords(eur, s, year)}</span>
                          : rest > 0 ? <span className={m.stSub}>{eur(rest)} {s.arrives ? `due ${dayWords(s.arrives, year)}` : "still to come"}</span> : null}
                      </th>
                      <Figure amount={s.promised} />
                      <Figure amount={s.arrived} />
                    </tr>
                  );
                })}
                {others.length ? (
                  <tr data-statement-source="others">
                    <th scope="row">Everyone else</th>
                    <Figure amount={others.reduce((total, s) => total + s.promised, 0)} />
                    <Figure amount={others.reduce((total, s) => total + s.arrived, 0)} />
                  </tr>
                ) : null}
              </tbody>
              <tfoot>
                <tr><th scope="row">In all</th><Figure amount={promised} name="promised" /><Figure amount={arrived} name="arrived" /></tr>
              </tfoot>
            </table>
          </section>
        ) : null}

        {hand ? (
          <footer className={m.stClose}>
            <span className={m.stRule} aria-hidden="true" />
            <p className={m.stSentence} data-statement="hand">{hand.text}</p>
            {reader ? <p className={m.stThanks} data-statement="thanks">Thank you for helping us do this.</p> : null}
            <p className={m.stSign}><CoupleNames /></p>
          </footer>
        ) : null}
        {rough ? <p className={m.stFootnote}>Figures marked “about” are estimates until they are booked.</p> : null}
      </article>
    </SuiteDialog>
  );
}
