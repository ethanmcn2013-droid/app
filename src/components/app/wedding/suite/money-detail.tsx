"use client";
import { useMoneyView, type Money } from "./wedding-context";
import { newMoneyId } from "@/lib/wedding/money-sync";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ShellIcon } from "@/components/shell/shell-icons";
import { type Cost, type PartnerId, type Quote } from "@/lib/wedding/suite-demo";
import {
  CATEGORIES, PaidTick, SET_ASIDE_ABOUT, SET_ASIDE_LABEL, againstOffer, dayWords, focusSoon, isPaid, nameIs, paidOf, parseAmount, perPersonSum, plainAmount, relativeDay,
  scheduledOf,
  type DinnerHeads, type Source,
} from "./money-model";
import { PartnerAvatar, useOutboundLink } from "./suite-ui";
import ui from "./suite.module.css";
import m from "./money.module.css";

/** A whole-euro amount with its currency sign inside the field. */
export function MoneyInput({
  id, value, onChange, onCommit, placeholder, size = "normal", inputRef, focusKey, invalid = false, describedBy,
}: {
  /** "hero" is the figure at the head of a cost; "first" is the first-visit question, at the family's field height. */
  size?: "normal" | "hero" | "first";
  /** A `data-money-focus` key, so focus can be sent here or kept here. */
  focusKey?: string;
  invalid?: boolean;
  describedBy?: string;
  id: string;
  value: string;
  onChange: (next: string) => void;
  /** Called on blur and on Enter, which keeps focus in the field; without it Enter submits the form. */
  onCommit?: () => void;
  placeholder?: string;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  const { CURRENCY_SIGN } = useMoneyView();
  return (
    <span className={size === "hero" ? `${m.money} ${m.moneyLarge}` : size === "first" ? `${m.money} ${m.moneyFirst}` : m.money}>
      <span aria-hidden="true">{CURRENCY_SIGN}</span>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        data-money-focus={focusKey}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onCommit}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !onCommit) return;
          event.preventDefault();
          onCommit();
          // Saving can redraw the field; keep the caret where the person is working.
          if (focusKey) focusSoon(focusKey);
        }}
      />
    </span>
  );
}

export type NewCost = Readonly<{ name: string; amount: number; category: Cost["category"] }>;
/** A cost most couples have, offered with its name and group filled in. */
export type Starter = Readonly<{ name: string; category: Cost["category"] }>;

/** A name and a rough amount is enough. */
export function AddCostForm({
  onAdd, onCancel, first = false, starter,
}: { onAdd: (cost: NewCost) => void; onCancel?: () => void; first?: boolean; starter?: Starter }) {
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(starter?.name ?? "");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<Cost["category"]>(starter?.category ?? "Venue and food");
  /** Set once Add cost has been pressed with something missing; the message then follows the fields. */
  const [asked, setAsked] = useState(false);
  const noName = name.trim().length === 0;
  const noAmount = parseAmount(amount) <= 0;
  const missing = !asked ? null
    : noName && noAmount ? "Add a name and a rough amount first."
      : noName ? "Give it a name first."
        : noAmount ? "Add a rough amount first, in whole euro."
          : null;

  // With the name already filled in, the typing starts at the amount.
  const named = Boolean(starter);
  useEffect(() => { (named ? amountRef : nameRef).current?.focus({ preventScroll: true }); }, [named]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (noName || noAmount) {
      setAsked(true);
      (noName ? nameRef : amountRef).current?.focus();
      return;
    }
    onAdd({ name: name.trim(), amount: parseAmount(amount), category });
  };

  return (
    <form className={m.form} onSubmit={submit} noValidate>
      <label className={ui.field} htmlFor={`${id}-name`}>
        What is it?
        <input ref={nameRef} id={`${id}-name`} className={`${ui.input} ${m.ph} ${m.tapField}`} data-money-focus="cost-name" aria-invalid={(asked && noName) || undefined} aria-describedby={`${id}-missing`} value={name} onChange={(event) => setName(event.target.value)} placeholder={first ? "Venue hire" : "Flowers, a band, the cake"} autoComplete="off" />
      </label>
      <label className={ui.field} htmlFor={`${id}-amount`}>
        Roughly how much?
        <MoneyInput id={`${id}-amount`} value={amount} onChange={setAmount} placeholder="2,000" inputRef={amountRef} invalid={asked && noAmount} describedBy={`${id}-missing`} />
      </label>
      <label className={ui.field} htmlFor={`${id}-group`}>
        Group
        <select id={`${id}-group`} className={`${ui.select} ${m.select}`} value={category} onChange={(event) => setCategory(event.target.value as Cost["category"])}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <p className={m.hint}>
        {category === "Just in case"
          ? "Money held back for surprises is an ordinary line in your budget."
          : "A guess is fine. It stays an estimate until you book a supplier."}
      </p>
      <p id={`${id}-missing`} className={m.missing} role="status" aria-live="polite">{missing}</p>
      <div className={m.formActions}>
        <button type="submit" className={`${ui.btnPrimary} ${m.tap}`}>Add cost</button>
        {onCancel ? <button type="button" className={`${ui.ghostBtn} ${m.tap}`} onClick={onCancel}>Cancel</button> : null}
      </div>
    </form>
  );
}

/** Saves one edit with its confirmation; `back` is the control Undo hands focus to. */
type ChangeCost = (next: Cost, message: string, back?: string) => void;

function EstimateAmount({ cost, onChange }: { cost: Cost; onChange: ChangeCost }) {
  const { eur } = useMoneyView();
  const id = useId();
  const [text, setText] = useState(plainAmount(cost.amount));
  const commit = () => {
    const next = parseAmount(text);
    if (!next || next === cost.amount) { setText(plainAmount(cost.amount)); return; }
    onChange({ ...cost, amount: next }, cost.state === "set_aside" ? `${eur(next)} held back for surprises` : `${cost.name} is now about ${eur(next)}`, "estimate");
  };
  return (
    <div className={m.hero}>
      <label className={m.heroLabel} htmlFor={id}>{cost.state === "set_aside" ? SET_ASIDE_LABEL : "Your estimate"}</label>
      <MoneyInput id={id} value={text} onChange={setText} onCommit={commit} size="hero" focusKey="estimate" />
      <p className={m.heroSub}>
        {cost.state === "set_aside"
          ? SET_ASIDE_ABOUT
          : "A guess, shown as “about” until you book a supplier."}
      </p>
    </div>
  );
}

function NoteField({ cost, onChange }: { cost: Cost; onChange: ChangeCost }) {
  const id = useId();
  const [text, setText] = useState(cost.note ?? "");
  const commit = () => {
    const next = text.trim();
    const before = cost.note ?? "";
    if (next === before) return;
    const note = next.length ? next : null;
    onChange({ ...cost, note }, next.length ? "Note saved" : "Note removed", "note");
  };
  return (
    <section className={ui.panelSection}>
      <label className={`${ui.panelLabel} ${m.block}`} htmlFor={id}>Note</label>
      <textarea id={id} className={`${ui.input} ${m.note} ${m.ph}`} data-money-focus="note" rows={2} value={text} onChange={(event) => setText(event.target.value)} onBlur={commit} placeholder="Deposit terms, what is included, anything to remember" />
    </section>
  );
}

function quoteDifference(eur: Money, quote: Quote, estimate: number): string {
  const gap = quote.amount - estimate;
  if (gap > 0) return `${eur(gap)} over your estimate`;
  if (gap < 0) return `${eur(-gap)} under your estimate`;
  return "The same as your estimate";
}

/** A quote with nothing written about it yet: one optional line, saved when the field is left. */
function QuoteIncludes({ quote, onSave }: { quote: Quote; onSave: (text: string) => void }) {
  const id = useId();
  const [text, setText] = useState("");
  const commit = () => { if (text.trim()) onSave(text.trim()); };
  return (
    <label className={m.quoteIncludes} htmlFor={id}>
      What’s included
      <input
        id={id}
        className={`${ui.input} ${m.ph} ${m.tapField}`}
        value={text}
        placeholder="Optional"
        autoComplete="off"
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => { if (event.key === "Enter" && text.trim()) { event.preventDefault(); focusSoon(`quote:${quote.id}`); } }}
      />
    </label>
  );
}

function Quotes({ cost, viewer, coveredBy, onChange }: { cost: Cost; viewer: PartnerId; coveredBy: Source | null; onChange: ChangeCost }) {
  const { eur } = useMoneyView();
  const id = useId();
  const [adding, setAdding] = useState(false);
  const [supplier, setSupplier] = useState("");
  const [price, setPrice] = useState("");
  const ready = supplier.trim().length > 0 && parseAmount(price) > 0;

  const choose = (quote: Quote) => {
    onChange(
      { ...cost, state: "booked", supplier: quote.supplier, amount: quote.amount, lookingAfter: cost.lookingAfter ?? viewer },
      `${quote.supplier} booked at ${eur(quote.amount)}. Nothing is paid yet.`,
      `quote:${quote.id}`,
    );
    // The quotes give way to payment dates; the next step is the first thing focused.
    focusSoon("add-date", "panel-heading");
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    const quote: Quote = { id: newMoneyId("wq"), supplier: supplier.trim(), amount: parseAmount(price), note: "" };
    onChange({ ...cost, quotes: [...cost.quotes, quote] }, `Quote from ${quote.supplier} added`, "add-quote");
    setSupplier(""); setPrice(""); setAdding(false);
    focusSoon("add-quote");
  };

  return (
    <section className={ui.panelSection}>
      <h3 className={ui.panelLabel}>Quotes</h3>
      {cost.quotes.length ? (
        <ul className={m.quotes}>
          {cost.quotes.map((quote) => (
            <li key={quote.id} className={m.quote}>
              <p className={m.quoteName}>{quote.supplier}</p>
              <p className={m.quotePrice}>{eur(quote.amount)}</p>
              <p className={m.quoteGap}>{quoteDifference(eur, quote, cost.amount)}</p>
              {coveredBy ? <p className={m.quoteOffer}>{againstOffer(eur, quote.amount, coveredBy.promised, "this", coveredBy.name)}.</p> : null}
              {quote.note
                ? <p className={m.quoteNote}>{quote.note}</p>
                : (
                  <QuoteIncludes
                    quote={quote}
                    onSave={(text) => onChange({ ...cost, quotes: cost.quotes.map((q) => (q.id === quote.id ? { ...q, note: text } : q)) }, `Saved what ${quote.supplier} includes`, `quote:${quote.id}`)}
                  />
                )}
              <button type="button" className={`${ui.btn} ${ui.btnSmall} ${m.tap} ${m.quoteChoose}`} data-money-focus={`quote:${quote.id}`} onClick={() => choose(quote)} aria-label={`Book ${quote.supplier} at ${eur(quote.amount)}`}>
                Book at {eur(quote.amount)}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={m.quiet}>No quotes yet. Add one when it arrives and compare it with your estimate.</p>
      )}
      {cost.quotes.length ? <p className={`${m.quiet} ${m.quotesAbout}`}>Booking one sets the price. You can add payment dates next.</p> : null}
      {adding ? (
        <form className={m.inlineForm} onSubmit={add}>
          <label className={ui.field} htmlFor={`${id}-s`}>
            Supplier
            <input id={`${id}-s`} className={`${ui.input} ${m.tapField}`} data-money-focus="quote-supplier" value={supplier} onChange={(event) => setSupplier(event.target.value)} autoComplete="off" />
          </label>
          <label className={ui.field} htmlFor={`${id}-p`}>
            Their price
            <MoneyInput id={`${id}-p`} value={price} onChange={setPrice} />
          </label>
          <div className={m.formActions}>
            <button type="submit" className={`${ui.btn} ${ui.btnSmall} ${m.tap}`} disabled={!ready}>Add quote</button>
            <button type="button" className={`${ui.ghostBtn} ${m.tap}`} onClick={() => { setAdding(false); focusSoon("add-quote"); }}>Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" className={`${ui.linkBtn} ${m.addLink}`} data-money-focus="add-quote" onClick={() => { setAdding(true); focusSoon("quote-supplier"); }}>
          <ShellIcon.plus size={14} />Add a quote
        </button>
      )}
    </section>
  );
}

function PerPersonWorking({ cost, heads }: { cost: Cost; heads: DinnerHeads }) {
  const { eur } = useMoneyView();
  if (!cost.perPerson) return null;
  const price = cost.perPerson;
  const soFar = perPersonSum(price, heads.adultsSoFar, heads.childrenSoFar);
  const atMost = perPersonSum(price, heads.adultsAtMost, heads.childrenAtMost);
  const sum = (adults: number, children: number): string => {
    const grown = `${adults} ${adults === 1 ? "adult" : "adults"} at ${eur(price.adult)}`;
    return children ? `${grown} and ${children} ${children === 1 ? "child" : "children"} at ${eur(price.child)}` : grown;
  };
  return (
    <section className={ui.panelSection}>
      <h3 className={ui.panelLabel}>How this is worked out</h3>
      <dl className={m.working}>
        <div>
          <dt>So far: {sum(heads.adultsSoFar, heads.childrenSoFar)}</dt>
          <dd>{eur(soFar)}</dd>
        </div>
        <div>
          <dt>If everyone who hasn’t replied says yes: {sum(heads.adultsAtMost, heads.childrenAtMost)}</dt>
          <dd>{eur(atMost)}</dd>
        </div>
      </dl>
      <p className={m.quiet}>
        The two of you are counted among the adults.{" "}
        {cost.amount === atMost ? "Your budget counts the higher figure, so a full room still fits. " : null}
        It follows your guest list as replies come in.
      </p>
    </section>
  );
}

function PaymentDates({
  cost, today, onChange, onMarkPaid, onNotPaid,
}: { cost: Cost; today: string; onChange: ChangeCost; onMarkPaid: (paymentId: string) => boolean; onNotPaid: (paymentId: string) => void }) {
  const { eur, partnerName } = useMoneyView();
  const id = useId();
  /** The payment marked as paid in this panel just now, so only its tick draws in. */
  const [justPaid, setJustPaid] = useState<string | null>(null);
  const unscheduled = Math.max(0, cost.amount - scheduledOf(cost));
  const [adding, setAdding] = useState(false);
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState("");
  const value = amount === "" ? unscheduled : parseAmount(amount);
  const ready = value > 0 && /^\d{4}-\d{2}-\d{2}$/.test(due);

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    const label = value >= unscheduled ? (cost.payments.length ? "Last payment" : "Payment") : cost.payments.length ? "Part payment" : "Deposit";
    const payments = [...cost.payments, { id: newMoneyId("wp"), label, amount: value, due, paid: null, recordedBy: null }]
      .sort((a, b) => a.due.localeCompare(b.due));
    // The first date on a cost is said as what it is; later ones say what is due and when.
    const to = cost.supplier ?? cost.name;
    if (cost.payments.length) onChange({ ...cost, payments }, `${eur(value)} to ${to} due ${dayWords(due, today)}`, "add-date");
    else onChange({ ...cost, payments }, `First payment ${dayWords(due, today)}: ${eur(value)} to ${to}`, "add-date");
    setAmount(""); setDue(""); setAdding(false);
    focusSoon("add-date", "panel-heading");
  };

  return (
    <section className={ui.panelSection}>
      <h3 className={ui.panelLabel}>Payment dates</h3>
      {cost.payments.length ? (
        <ul className={m.dates}>
          {cost.payments.map((p) => {
            // Two payments of the same kind and amount are told apart by their dates.
            const twin = cost.payments.some((x) => x.id !== p.id && x.amount === p.amount && x.label === p.label);
            const what = `${eur(p.amount)} ${p.label.toLowerCase()}${twin ? ` on ${dayWords(p.due, today)}` : ""}`;
            const late = !p.paid && p.due < today;
            const rel = p.paid ? null : relativeDay(today, p.due);
            return (
              <li key={p.id} className={m.date} data-paid={p.paid ? "true" : undefined}>
                <div className={m.dateText}>
                  <p className={m.dateLabel}>{p.label}</p>
                  <p className={m.dateWhen}>
                    {p.paid
                      ? <>Paid {dayWords(p.paid, today)}{p.recordedBy ? `, recorded by ${partnerName(p.recordedBy)}` : ""}</>
                      : <span className={late ? m.late : undefined}>Due {dayWords(p.due, today)}{rel ? `, ${rel}` : ""}</span>}
                  </p>
                  {p.paid ? (
                    <button type="button" className={`${ui.linkBtn} ${m.notPaid} ${m.tapInline}`} data-money-focus={`unpay:${p.id}`} onClick={() => onNotPaid(p.id)} aria-label={`Mark ${what} as not paid`}>
                      Mark as not paid
                    </button>
                  ) : null}
                </div>
                <span className={m.dateAmount}>{eur(p.amount)}</span>
                {p.paid
                  ? <span className={m.dateDone}><PaidTick draw={justPaid === p.id} /><span className={ui.srOnly}>Paid</span></span>
                  : (
                    <button
                      type="button"
                      className={`${ui.btn} ${ui.btnSmall} ${m.tap}`}
                      data-money-focus={`date:${p.id}`}
                      onClick={() => {
                        if (!onMarkPaid(p.id)) return;
                        setJustPaid(p.id);
                        // This button goes; focus moves to the next payment still owed, or back to the heading.
                        const next = cost.payments.find((x) => !x.paid && x.id !== p.id);
                        focusSoon(...(next ? [`date:${next.id}`] : []), "add-date", "panel-heading");
                      }}
                      aria-label={`Mark ${what} as paid`}
                    >
                      Mark as paid
                    </button>
                  )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={m.quiet}>No payment dates yet. Add the dates your deposit and last payment are due and they show up under Payments.</p>
      )}
      {cost.payments.some((p) => !p.paid) ? <p className={`${m.quiet} ${m.paidAbout}`}>Tap once you have paid them. This records it; it does not send money.</p> : null}
      {unscheduled > 0 && cost.payments.length ? <p className={m.quiet}>{eur(unscheduled)} of the agreed price has no date yet.</p> : null}
      {unscheduled > 0 ? (
        adding ? (
          <form className={m.inlineForm} onSubmit={add}>
            <label className={ui.field} htmlFor={`${id}-a`}>
              Amount
              <MoneyInput id={`${id}-a`} value={amount} onChange={setAmount} placeholder={plainAmount(unscheduled)} focusKey="date-amount" />
            </label>
            <label className={ui.field} htmlFor={`${id}-d`}>
              Due on
              <input id={`${id}-d`} type="date" className={`${ui.input} ${m.tapField}`} value={due} min={today} onChange={(event) => setDue(event.target.value)} />
            </label>
            <div className={m.formActions}>
              <button type="submit" className={`${ui.btn} ${ui.btnSmall} ${m.tap}`} disabled={!ready}>Add date</button>
              <button type="button" className={`${ui.ghostBtn} ${m.tap}`} onClick={() => { setAdding(false); focusSoon("add-date"); }}>Cancel</button>
            </div>
          </form>
        ) : (
          <button type="button" className={`${ui.linkBtn} ${m.addLink}`} data-money-focus="add-date" onClick={() => { setAdding(true); focusSoon("date-amount"); }}>
            <ShellIcon.plus size={14} />Add a payment date
          </button>
        )
      ) : null}
    </section>
  );
}

function LookingAfter({ cost, onChange }: { cost: Cost; onChange: ChangeCost }) {
  const { PARTNER_IDS, partnerName } = useMoneyView();
  return (
    <div className={`${ui.segmented} ${m.people}`} role="group" aria-label="Who’s handling this">
      {PARTNER_IDS.map((partner) => (
        <button
          key={partner}
          type="button"
          className={m.tap}
          aria-pressed={cost.lookingAfter === partner}
          data-money-focus={`after:${partner}`}
          onClick={() => { if (cost.lookingAfter !== partner) onChange({ ...cost, lookingAfter: partner }, `${partnerName(partner)} is handling ${cost.name.toLowerCase()}`, `after:${cost.lookingAfter ?? partner}`); }}
        >
          <PartnerAvatar partner={partner} />{partnerName(partner)}
        </button>
      ))}
    </div>
  );
}

/** Everything about one cost on one scrolling page: the supplier page. */
export function CostDetail({
  cost, coveredBy, today, viewer, heads, onChange, onMarkPaid, onNotPaid,
}: {
  cost: Cost;
  /** Whoever has said they will pay for this cost, if anyone has. */
  coveredBy: Source | null;
  today: string;
  viewer: PartnerId;
  /** Dinner heads from the guest list, the couple included. */
  heads: DinnerHeads;
  onChange: ChangeCost;
  /** True when the payment was recorded; false when the press was ignored. */
  onMarkPaid: (paymentId: string) => boolean;
  onNotPaid: (paymentId: string) => void;
}) {
  const { eur } = useMoneyView();
  const outbound = useOutboundLink();
  const paid = Math.min(paidOf(cost), cost.amount);
  const left = cost.amount - paid;
  const booked = cost.state === "booked";
  const covering = coveredBy ? (
    <p className={m.covering}>
      {nameIs(coveredBy.name)} covering this.{" "}
      {booked ? `${againstOffer(eur, cost.amount, coveredBy.promised, "it")}.` : `They have offered ${eur(coveredBy.promised)}.`}
    </p>
  ) : null;

  return (
    <div className={m.detail}>
      {booked ? (
        <div className={m.hero}>
          <p className={m.heroLabel}>Agreed price</p>
          <p className={m.heroAmount}>{eur(cost.amount)}</p>
          <div className={m.meter} aria-hidden="true"><i style={{ width: `${cost.amount ? (paid / cost.amount) * 100 : 0}%` }} /></div>
          <p className={m.heroSub}>
            {isPaid(cost)
              ? <span className={m.paidMark}><PaidTick />Paid in full</span>
              : <>{eur(paid)} paid<span className={m.dot} aria-hidden="true">·</span>{eur(left)} left to pay</>}
          </p>
        </div>
      ) : cost.perPerson ? (
        <div className={m.hero}>
          <p className={m.heroLabel}>Counted in your budget</p>
          <p className={m.heroAmount}><em>about</em> {eur(cost.amount)}</p>
          <p className={m.heroSub}>Priced per person{cost.supplier ? ` by ${cost.supplier}` : ""}.</p>
        </div>
      ) : (
        <EstimateAmount key={`${cost.id}:${cost.amount}`} cost={cost} onChange={onChange} />
      )}

      {covering}
      <PerPersonWorking cost={cost} heads={heads} />
      {cost.state === "estimate" && !cost.perPerson ? <Quotes cost={cost} viewer={viewer} coveredBy={coveredBy} onChange={onChange} /> : null}
      {booked ? <PaymentDates cost={cost} today={today} onChange={onChange} onMarkPaid={onMarkPaid} onNotPaid={onNotPaid} /> : null}

      {cost.state !== "set_aside" ? (
        <section className={ui.panelSection}>
          <h3 className={ui.panelLabel}>{booked ? "Supplier" : "Who and when"}</h3>
          <dl className={m.facts}>
            {booked && cost.supplier ? <div><dt>Supplier</dt><dd>{cost.supplier}</dd></div> : null}
            {cost.phone ? <div><dt>Phone</dt><dd><a className={m.tel} href={`tel:${cost.phone.replace(/\s/g, "")}`} onClick={outbound}>{cost.phone}</a></dd></div> : null}
            {cost.email ? <div><dt>Email</dt><dd className={m.wrap}>{cost.email}</dd></div> : null}
            {cost.hours ? <div><dt>Booked hours</dt><dd>{cost.hours}</dd></div> : null}
            <div><dt>Who’s handling this</dt><dd><LookingAfter cost={cost} onChange={onChange} /></dd></div>
          </dl>
        </section>
      ) : null}

      <NoteField key={`${cost.id}:${cost.note ?? ""}`} cost={cost} onChange={onChange} />
    </div>
  );
}
