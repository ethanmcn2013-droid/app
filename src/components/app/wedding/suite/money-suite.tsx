"use client";
import { useRouter } from "next/navigation";
import { diffMoney, newMoneyId, type MoneyState } from "@/lib/wedding/money-sync";
import { syncMoneyAction } from "@/server/actions/wedding-guests";
import { useMoneyView, useWedding } from "./wedding-context";
import { currencyWords } from "@/lib/money";
import { useWeddingUrl } from "@/components/app/use-wedding-url";
import { SETTINGS_APP_PATH, SETTINGS_CURRENCY_ANCHOR } from "@/lib/product-urls";
import Link from "next/link";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { ShellIcon } from "@/components/shell/shell-icons";
import type { Household } from "@/lib/wedding/guests";
import { MONEY_SAMPLE, type Cost } from "@/lib/wedding/suite-demo";
import { possessive } from "@/lib/wedding/couple";
import { AddCostForm, CostDetail, MoneyInput, type NewCost, type Starter } from "./money-detail";
import {
  PaidTick, budgetGroups, SET_ASIDE_ABOUT, SET_ASIDE_LABEL, coveringSource, dayWords, dinnerHeads, focusInView, focusSoon, headlineIsAbout, headsWords, inHand, isPaid, nameIs, nextPayment, owedList,
  paidMeaning, paidOf, parseAmount, paymentLabel, plainAmount, revertCost, totals, withLiveDinner,
  type DinnerHeads, type MoneyData, type Source, type Totals,
} from "./money-model";
import { MoneyStatement } from "./money-statement";
import { PaymentsTab, WhoTab } from "./money-tabs";
import { SidePanel, SuiteHead, SuitePage, SuiteTabs, TabPanel, clearConfirmation, showProblem, useUndo, type SuiteTab } from "./suite-ui";
import ui from "./suite.module.css";
import m from "./money.module.css";

/**
 * Money (design pass, 14 Dec 2026). Two questions: can we afford this, and
 * what do we owe next. A working prototype on the sample wedding: every
 * change lands in local state with Undo and nothing is sent anywhere.
 */

export type MoneySuiteProps = Readonly<{ projectName: string; weddingDate: string | null; today: string; households: readonly Household[]; /** The wedding's saved money; absent on the sample. */ initial?: MoneyState; /** A cost to open on arrival, from a Calendar payment. */ openCost?: string | null }>;

type TabId = "budget" | "payments" | "who";
const TABS: readonly SuiteTab<TabId>[] = [
  { id: "budget", label: "Budget" },
  { id: "payments", label: "Payments" },
  { id: "who", label: "Who’s paying" },
];

/** The sample, said in this round's words, with the one gift that is for one thing tied to its cost. */
const SAMPLE: MoneyData = {
  budget: MONEY_SAMPLE.budget,
  costs: MONEY_SAMPLE.costs.map((c) => ({
    ...c,
    name: c.state === "set_aside" && c.name === "Set aside for surprises" ? SET_ASIDE_LABEL : c.name,
    payments: c.payments.map((p) => ({ ...p, label: paymentLabel(p.label) })),
  })),
  sources: MONEY_SAMPLE.sources.map((s) => ({ ...s, coversCost: s.id === "finn-parents" ? "music" : null })),
};

/** "Mara and Finn", once, where the tool first speaks to them. */

/** Three things nearly every couple pays for, each one tap from a filled-in form. */
const STARTERS: readonly Starter[] = [
  { name: "Venue", category: "Venue and food" },
  { name: "Food and drink", category: "Venue and food" },
  { name: "Music", category: "Photos and music" },
];
const BLANK: MoneyData = { budget: null, costs: [], sources: [] };
/** The parts of the bar, named before there is anything in them. */
const PREVIEW_PARTS = [
  { key: "paid", label: "Paid" },
  { key: "booked", label: "Booked, left to pay" },
  { key: "estimates", label: "Estimates" },
  { key: "aside", label: SET_ASIDE_LABEL },
  { key: "under", label: "Under budget" },
] as const;

// ── The ring: five parts that always add up to the budget ───────────────

function budgetParts(t: Totals) {
  return [
    { key: "paid", label: "Paid", brief: null, amount: t.paid },
    { key: "booked", label: "Booked, left to pay", brief: "Booked", amount: t.bookedLeft },
    { key: "estimates", label: "Estimates", brief: null, amount: t.estimates },
    { key: "aside", label: SET_ASIDE_LABEL, brief: null, amount: t.aside },
    { key: "under", label: "Under budget", brief: null, amount: t.under },
  ].filter((part) => part.amount > 0);
}

const RING = { size: 192, r: 80, stroke: 18, gap: 4 } as const;

/**
 * The header's top right: where the budget has gone, as one ring, with what is paid in its middle.
 * Each part is an arc of the same circle, in the order money moves (paid, booked, estimates, held back,
 * under), from twelve o'clock. An overrun is a red arc on a thin outer ring. Marking a payment as paid
 * grows the green into the indigo, as the bar did. The key is under the tabs, on the Budget tab.
 */
function BudgetRing({ t }: { t: Totals }) {
  const { eur } = useMoneyView();
  const hatch = useId().replace(/:/g, "");
  const parts = budgetParts(t);
  const whole = parts.reduce((sum, part) => sum + part.amount, 0);
  if (!whole) return null;
  const c = 2 * Math.PI * RING.r;
  const gap = parts.length > 1 ? RING.gap : 0;
  const arcs = parts.map((part, i) => {
    const before = parts.slice(0, i).reduce((sum, p) => sum + p.amount, 0);
    const len = (part.amount / whole) * c;
    return { key: part.key, dash: `${Math.max(1.5, len - gap)} ${c}`, offset: -(before / whole) * c };
  });
  const paidShare = Math.round((t.paid / whole) * 100);
  const outer = RING.r + RING.stroke / 2 + 6;
  const overLen = t.over ? Math.min(1, t.over / t.planned) * 2 * Math.PI * outer : 0;
  const spoken = `${t.budget === null ? `${eur(t.planned)} planned` : `Budget of ${eur(t.budget)}`}, ${paidShare}% paid: ${[
    ...parts.map((part) => `${part.label} ${eur(part.amount)}`),
    ...(t.over ? [`Over budget ${eur(t.over)}`] : []),
  ].join("; ")}`;
  const mid = RING.size / 2;
  return (
    <div className={m.ring} role="img" aria-label={spoken} data-budget-ring>
      <svg viewBox={`0 0 ${RING.size} ${RING.size}`} aria-hidden="true">
        <defs>
          <pattern id={`est-${hatch}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" className={m.ringEstBack} />
            <rect width="3" height="8" className={m.ringEstLine} />
          </pattern>
          <pattern id={`under-${hatch}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="2" height="6" className={m.ringUnderLine} />
          </pattern>
        </defs>
        <g transform={`rotate(-90 ${mid} ${mid})`}>
          <circle cx={mid} cy={mid} r={RING.r} className={m.ringTrack} strokeWidth={RING.stroke} />
          {arcs.map((arc) => (
            <circle
              key={arc.key}
              data-part={arc.key}
              cx={mid}
              cy={mid}
              r={RING.r}
              strokeWidth={RING.stroke}
              strokeDasharray={arc.dash}
              strokeDashoffset={arc.offset}
              style={arc.key === "estimates" ? { stroke: `url(#est-${hatch})` } : arc.key === "under" ? { stroke: `url(#under-${hatch})` } : undefined}
            />
          ))}
          {overLen ? <circle data-part="over" cx={mid} cy={mid} r={outer} strokeWidth={4} strokeDasharray={`${overLen} ${2 * Math.PI * outer}`} /> : null}
        </g>
      </svg>
      <span className={m.ringMid} aria-hidden="true">
        <b>{paidShare}%</b>
        <span>paid</span>
      </span>
    </div>
  );
}

/** The Budget tab's key to the ring: every part named with its amount, in one line under the tabs. */
function BudgetKey({ t, onChangeAside }: { t: Totals; onChangeAside: (() => void) | null }) {
  const { eur } = useMoneyView();
  const parts = budgetParts(t);
  return (
    <div className={m.barWrap} data-budget-key>
      {/* Every part of the ring is named with its amount: one line on a laptop, a small grid on a phone. */}
      <ul className={m.legend} data-legend>
        {parts.map((part) => (
          <li key={part.key} data-part={part.key}>
            <i data-part={part.key} aria-hidden="true" />
            {part.brief ? <><span className={m.legendLong}>{part.label}</span><span className={m.legendBrief}>{part.brief}</span></> : <span>{part.label}</span>}
            <b>{eur(part.amount)}</b>
          </li>
        ))}
        {t.over ? <li data-part="over"><i data-part="over" aria-hidden="true" /><span>Over budget</span><b>{eur(t.over)}</b></li> : null}
      </ul>
      {/* The one part of the ring that needs a word of explanation gets it here, where it is first named. */}
      {t.aside > 0 ? (
        <p className={m.asideAbout} data-aside-about>
          <i data-part="aside" aria-hidden="true" />
          <span>
            <span className={ui.srOnly}>{SET_ASIDE_LABEL}: </span>
            A buffer for things nobody quoted for.{" "}
            {onChangeAside
              ? <><button type="button" className={`${ui.linkBtn} ${m.asideChange} ${m.tapInline}`} data-money-focus="aside-change" onClick={onChangeAside} aria-label={`Change it: ${SET_ASIDE_LABEL.toLowerCase()}, ${eur(t.aside)}`}>Change it</button> any time.</>
              : "Change it any time."}
          </span>
        </p>
      ) : null}
    </div>
  );
}

// ── Budget tab: every cost in one hairline list ─────────────────────────

function Standing({ cost, today, heads, coveredBy }: { cost: Cost; today: string; heads: DinnerHeads; coveredBy: Source | null }) {
  const { eur } = useMoneyView();
  const covering = coveredBy ? <span className={m.standCover}>{nameIs(coveredBy.name)} covering this</span> : null;
  // A line already named "Held back for surprises" does not need telling twice.
  if (cost.state === "set_aside") {
    return (
      <>
        {cost.name.trim().toLowerCase() === SET_ASIDE_LABEL.toLowerCase() ? null : <span className={m.standLine}>{SET_ASIDE_LABEL}</span>}
        <span className={m.standAbout}>{SET_ASIDE_ABOUT}</span>
      </>
    );
  }
  if (cost.state === "estimate" && cost.perPerson) {
    return (
      <>
        <span className={m.standLine}>Estimate</span>
        <span className={m.standPaid}>{headsWords(heads.adultsAtMost, heads.childrenAtMost)} if everyone says yes</span>
      </>
    );
  }
  if (cost.state === "estimate") {
    const quotes = cost.quotes.length;
    return (
      <>
        <span className={m.standLine}>
          Estimate
          {quotes ? <><span className={m.dot} aria-hidden="true">·</span>{quotes === 1 ? "1 quote so far" : `${quotes} quotes to compare`}</> : null}
        </span>
        {covering}
      </>
    );
  }
  if (isPaid(cost)) return <><span className={`${m.standLine} ${m.paidMark}`}><PaidTick />Paid</span>{covering}</>;
  const next = nextPayment(cost);
  const paid = Math.min(paidOf(cost), cost.amount);
  return (
    <>
      <span className={m.standLine}>
        Booked<span className={m.dot} aria-hidden="true">·</span>
        {next
          ? <>next {eur(next.amount)} on <span className={next.due < today ? m.late : undefined}>{dayWords(next.due, today)}</span></>
          : "no payment dates yet"}
      </span>
      {cost.payments.length ? (
        <span className={`${m.standPaid} ${m.standMeter}`}>
          <span className={m.meter} aria-hidden="true"><i style={{ width: `${cost.amount ? (paid / cost.amount) * 100 : 0}%` }} /></span>
          <span>{eur(paid)}<span className={m.standOf}> of {eur(cost.amount)}</span> paid</span>
        </span>
      ) : null}
      {covering}
    </>
  );
}

function costSub(cost: Cost): string | null {
  if (cost.state === "booked") return cost.supplier;
  if (cost.perPerson) return "Priced per person";
  return null;
}

function BudgetTab({
  data, t, today, heads, open, onOpen, onAdd, rowRefs,
}: {
  data: MoneyData;
  heads: DinnerHeads;
  t: Totals;
  today: string;
  open: string | null;
  onOpen: (costId: string) => void;
  onAdd: () => void;
  rowRefs: React.RefObject<Record<string, HTMLButtonElement | null>>;
}) {
  const { eur } = useMoneyView();
  if (!data.costs.length) {
    return (
      <div className={m.empty}>
        <p className={m.emptyTitle}>No costs yet</p>
        <p className={m.quiet}>Add the first thing you know about. A name and a rough amount is enough.</p>
        <button type="button" className={`${ui.btn} ${m.tap}`} onClick={onAdd}><ShellIcon.plus />Add a cost</button>
      </div>
    );
  }
  const biggest = data.costs.filter((c) => c.state === "estimate").sort((a, b) => b.amount - a.amount).slice(0, 2);
  const aside = data.costs.find((c) => c.state === "set_aside") ?? null;
  return (
    <div className={m.budget}>
      <BudgetKey t={t} onChangeAside={aside ? () => onOpen(aside.id) : null} />
      {t.over ? (
        <p className={`${ui.note} ${m.overNote}`}>
          <span>
            <strong>{eur(t.over)} over budget.</strong>{" "}
            {biggest.length
              ? <>The largest estimates are the places to look: {biggest.map((c, i) => <span key={c.id}>{i ? " and " : ""}{c.name}, about {eur(c.amount)}</span>)}.</>
              : "Every cost is booked, so it is the budget itself that would need to move."}
          </span>
        </p>
      ) : null}
      {budgetGroups(data.costs).map(({ name: category, costs: rows }) => {
        return (
          <section key={category} aria-label={category}>
            <div className={m.group}>
              <h3 className={`${ui.groupLabel} ${m.groupName}`}>{category}</h3>
              <span className={m.groupTotal}>{eur(rows.reduce((total, c) => total + c.amount, 0))}</span>
            </div>
            <ul className={ui.list}>
              {rows.map((cost) => {
                const sub = costSub(cost);
                return (
                  <li key={cost.id}>
                    <button
                      ref={(node) => { rowRefs.current[cost.id] = node; }}
                      type="button"
                      className={`${ui.row} ${m.cost}`}
                      data-money-focus={`row:${cost.id}`}
                      aria-current={open === cost.id ? "true" : undefined}
                      onClick={() => onOpen(cost.id)}
                    >
                      <span className={m.costName}>
                        <span className={ui.rowTitle}>{cost.name}</span>
                        {sub ? <span className={ui.rowSub}>{sub}</span> : null}
                      </span>
                      <span className={m.costStand}><Standing cost={cost} today={today} heads={heads} coveredBy={coveringSource(data, cost.id)} /></span>
                      <span className={`${ui.amount} ${m.costAmount}`}>{cost.state === "estimate" ? <em>about </em> : null}{eur(cost.amount)}</span>
                      <span className={m.costChevron}><ShellIcon.chevronRight /></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ── The budget itself, changed in place ─────────────────────────────────

function BudgetEditor({ budget, onSave, onCancel }: { budget: number | null; onSave: (next: number) => void; onCancel: () => void }) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(budget === null ? "" : plainAmount(budget));
  useEffect(() => { ref.current?.select(); }, []);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = parseAmount(text);
    if (next > 0) onSave(next);
  };
  return (
    <form className={m.budgetEditor} onSubmit={submit} onKeyDown={(event: KeyboardEvent) => { if (event.key === "Escape") onCancel(); }}>
      <label className={ui.field} htmlFor={id}>
        Your budget
        <MoneyInput id={id} value={text} onChange={setText} placeholder="20,000" inputRef={ref} />
      </label>
      <button type="submit" className={`${ui.btnPrimary} ${m.tap}`} disabled={parseAmount(text) <= 0}>Save</button>
      <button type="button" className={`${ui.ghostBtn} ${m.tap}`} onClick={onCancel}>Cancel</button>
    </form>
  );
}

// ── First visit: one question, then one button ──────────────────────────

function FirstVisit({
  step, budget, onTotal, onBack, onAdd, foot,
}: {
  /** The way back to the sample, kept inside the column so it lines up with the question. */
  foot: ReactNode;
  step: "total" | "cost";
  budget: number | null;
  onTotal: (total: number | null) => void;
  onBack: () => void;
  onAdd: (cost: NewCost) => void;
}) {
  const { eur, firstLine } = useMoneyView();
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(budget === null ? "" : plainAmount(budget));
  /** The add form, open: blank, or started from one of the three usual costs. */
  const [adding, setAdding] = useState<null | "blank" | Starter>(null);
  useEffect(() => { if (step === "total") ref.current?.focus({ preventScroll: true }); }, [step]);

  if (step === "total") {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      const total = parseAmount(text);
      if (total > 0) onTotal(total);
    };
    return (
      <form className={ui.first} onSubmit={submit}>
        <p className={ui.firstEyebrow}>{firstLine}</p>
        <h1 className={ui.firstTitle}><label htmlFor={id}>Roughly how much can you spend in all?</label></h1>
        <p className={ui.firstBody} id={`${id}-later`}>A round number is fine. You can change it later, or add costs first.</p>
        {/* The field and its button share a line, as in Guests; the button fills with colour once there is a number. */}
        <div className={m.firstAsk}>
          <MoneyInput id={id} value={text} onChange={setText} placeholder="e.g. 20,000" size="first" inputRef={ref} describedBy={`${id}-later`} />
          <button type="submit" className={`${ui.btnPrimary} ${m.firstGo}`} disabled={parseAmount(text) <= 0}>Continue</button>
        </div>
        <CurrencyLine className={m.currencyAsk} />
        <button type="button" className={`${ui.ghostBtn} ${m.tap} ${m.firstSkip}`} onClick={() => onTotal(null)}>Not sure yet</button>
        {/* A quiet look at what the answer turns into: the bar, empty, with its parts named. */}
        <div className={m.firstPreview}>
          <p className={m.firstPreviewLabel}>What you’ll see once costs go in</p>
          <span className={m.firstPreviewBar} aria-hidden="true" />
          <ul className={m.firstPreviewKey}>
            {PREVIEW_PARTS.map((part) => <li key={part.key}><i data-part={part.key} aria-hidden="true" />{part.label}</li>)}
          </ul>
        </div>
        {foot}
      </form>
    );
  }

  return (
    <div className={ui.first}>
      <h1 className={ui.firstTitle}>{budget === null ? "No total yet, and that’s fine." : `A budget of ${eur(budget)}.`}</h1>
      <p className={ui.firstBody}>
        {budget === null ? "You can add one whenever you have a number in mind. " : null}
Next, add what you expect to pay for, one cost at a time. A rough amount is enough, and each stays an estimate until you book.{" "}
        <button type="button" className={`${ui.linkBtn} ${m.inlineLink} ${m.tapInline}`} onClick={onBack}>{budget === null ? "Add a total" : "Change the total"}</button>
      </p>
      {adding
        ? (
          <div className={m.firstForm}>
            <AddCostForm
              key={adding === "blank" ? "blank" : adding.name}
              first
              starter={adding === "blank" ? undefined : adding}
              onAdd={onAdd}
              onCancel={() => { const back = adding === "blank" ? "first-add" : `starter:${adding.name}`; setAdding(null); focusSoon(back, "first-add"); }}
            />
          </div>
        )
        : (
          <div className={m.firstStart}>
            <div className={m.starters} role="group" aria-labelledby={`${id}-starters`}>
              <p id={`${id}-starters`} className={m.startersLabel}>Most couples start with one of these</p>
              {STARTERS.map((starter) => (
                <button key={starter.name} type="button" className={`${ui.btn} ${m.tap}`} data-money-focus={`starter:${starter.name}`} onClick={() => setAdding(starter)}>
                  <ShellIcon.plus size={14} />{starter.name}
                </button>
              ))}
            </div>
            <div className={ui.firstActions}>
              <button type="button" className={`${ui.ghostBtn} ${m.tap}`} data-money-focus="first-add" onClick={() => setAdding("blank")}>Add something else</button>
            </div>
          </div>
        )}
      {foot}
    </div>
  );
}

// ── The page ────────────────────────────────────────────────────────────

/** Which currency this wedding is in, with the way to the one place it is chosen. The sample has no Settings to open. */
function CurrencyLine({ className }: { className: string }) {
  const { projectId, settings: { currency } } = useWedding();
  const to = useWeddingUrl();
  if (!projectId) return null;
  const other = currency === "EUR" ? "GBP" : currency === "GBP" ? "EUR" : null;
  return (
    <p className={`${m.currency} ${className}`} data-currency={currency}>
      Amounts are in {currencyWords(currency)}.{" "}
      <Link className={`${ui.linkBtn} ${m.quietLink}`} href={to(`${SETTINGS_APP_PATH}#${SETTINGS_CURRENCY_ANCHOR}`)}>
        {other ? `Switch to ${currencyWords(other)}` : "Change this"} in Settings
      </Link>
    </p>
  );
}

export function MoneySuite({ projectName, weddingDate, today, households, initial, openCost = null }: MoneySuiteProps) {
  const { eur, partnerName } = useMoneyView();
  const { sample, projectId } = useWedding();
  const router = useRouter();
  const [stored, setDataRaw] = useState<MoneyData>(() => (sample ? SAMPLE : initial ?? BLANK));
  const storedRef = useRef(stored);
  /** Every change goes through here: shown at once, then saved as a diff. Undo is a change like any other. */
  const setData = (update: MoneyData | ((current: MoneyData) => MoneyData)) => {
    const before = storedRef.current;
    const next = typeof update === "function" ? update(before) : update;
    storedRef.current = next;
    setDataRaw(next);
    if (sample || !projectId) return;
    const ops = diffMoney(before, next);
    if (!ops.length) return;
    void syncMoneyAction(projectId, ops).then((result) => {
      if (!result.ok) { showProblem(result.message); router.refresh(); }
    }, () => { showProblem("That didn’t save. Check your connection and try again."); router.refresh(); });
  };
  /** Dinner is priced from the guest list, the couple included, so every total below already has it. */
  const heads = useMemo(() => dinnerHeads(households), [households]);
  const data = useMemo(() => withLiveDinner(stored, heads), [stored, heads]);
  // A real wedding with no budget and no costs starts on the first visit.
  const [first, setFirst] = useState<null | "total" | "cost">(() => (!sample && !stored.costs.length && stored.budget === null ? "total" : null));
  const [onSample, setOnSample] = useState(sample);
  const [tab, setTab] = useState<TabId>("budget");
  /** A cost id, or "new" while adding one. */
  const [open, setOpen] = useState<string | null>(() => (openCost && stored.costs.some((c) => c.id === openCost) ? openCost : null));
  const [editingBudget, setEditingBudget] = useState(false);
  /** A payment the other partner recorded on their own phone, which this page has not caught up with. */
  const [elsewhere, setElsewhere] = useState<string | null>(null);
  const [onePage, setOnePage] = useState(false);
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  /** Whatever opened the panel, so closing it can hand focus back. */
  const opener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLSpanElement>(null);
  const done = useUndo();

  const { SAMPLE_VIEWER: viewer, OTHER } = useWedding();
  const other = OTHER[viewer] ?? viewer;
  const t = totals(data);
  const owed = owedList(data.costs);
  const selected = open && open !== "new" ? data.costs.find((c) => c.id === open) ?? null : null;
  const panelOpen = open === "new" || selected !== null;
  const selectedId = selected?.id ?? null;

  // A cost panel opens with focus on its heading, also when one cost replaces another in the open panel.
  // The add form is the exception: its first field is where the typing starts.
  useEffect(() => {
    if (open === "new") { focusSoon("cost-name"); return; }
    const node = heading.current;
    if (selectedId && node) (node.closest<HTMLElement>("h2[tabindex]") ?? node).focus({ preventScroll: true });
  }, [open, selectedId]);

  const openPanel = (id: string) => {
    // The add form starts with a clear foot of the screen: an older confirmation never sits over it.
    if (id === "new") clearConfirmation();
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(id);
  };

  /** Every change saves at once and can be undone. Undo reverses that one change, whatever came after it. */
  /** `back` lists where focus goes after Undo: the control that came back, then the nearest thing still on the page. */
  const apply = (next: MoneyData, message: string, undo: (current: MoneyData) => MoneyData, back: readonly string[]) => {
    setData(next);
    done(message, () => { setData(undo); focusSoon(...back, "add-cost"); });
  };
  const changeCost = (next: Cost, message: string, back?: string) => {
    const before = stored.costs.find((c) => c.id === next.id);
    if (!before) return;
    const revert = revertCost(before, next);
    apply(
      { ...stored, costs: stored.costs.map((c) => (c.id === next.id ? next : c)) },
      message,
      (d) => ({ ...d, costs: d.costs.map((c) => (c.id === next.id ? revert(c) : c)) }),
      [...(back ? [back] : []), "panel-heading", `row:${next.id}`],
    );
  };

  /** Who's paying: a name and what they promised. It arrives later, by Mark as arrived. */
  const addSource = (name: string, promised: number) => {
    const id = newMoneyId("ws");
    apply({ ...stored, sources: [...stored.sources, { id, name, promised, arrived: 0, arrives: null, covers: null, coversCost: null }] }, `${name} added`, (d) => ({ ...d, sources: d.sources.filter((s) => s.id !== id) }), ["add-source"]);
  };

  const addCost = (entry: NewCost) => {
    const id = newMoneyId("wc");
    const cost: Cost = {
      id, name: entry.name, category: entry.category, state: entry.category === "Just in case" ? "set_aside" : "estimate", amount: entry.amount,
      supplier: null, phone: null, email: null, lookingAfter: viewer, hours: null, note: null, payments: [], quotes: [], perPerson: null,
    };
    apply({ ...stored, costs: [...stored.costs, cost] }, `${entry.name} added`, (d) => ({ ...d, costs: d.costs.filter((c) => c.id !== id) }), []);
    setFirst(null);
    setTab("budget");
    // Closing the new cost's panel should land on its row, not on the button that started it.
    opener.current = null;
    setOpen(id);
  };

  const recordPaid = (costId: string, paymentId: string, paid: string | null, by: typeof viewer | null) => (d: MoneyData): MoneyData => ({
    ...d,
    costs: d.costs.map((c) => (c.id !== costId ? c : { ...c, payments: c.payments.map((p) => (p.id !== paymentId ? p : { ...p, paid, recordedBy: by })) })),
  });

  /** Reversing a payment, by any route, says so at the foot of the screen, so the line there is never about something else. */
  const unpaidAgain = (amount: number, to: string, undo?: () => void) => done(`${eur(amount)} to ${to} is unpaid again.`, undo);

  /** Returns false when nothing was recorded, which is only when it is already paid. A second press is never timed out. */
  const markPaid = (costId: string, paymentId: string): boolean => {
    const cost = data.costs.find((c) => c.id === costId);
    const payment = cost?.payments.find((p) => p.id === paymentId);
    if (!cost || !payment || payment.paid) return false;
    // The duplicate guard: if the other partner recorded this today, say so and keep their record.
    const already = elsewhere === paymentId;
    const next = recordPaid(costId, paymentId, today, already ? other : viewer)(stored);
    const to = cost.supplier ?? cost.name;
    if (already) {
      setData(next);
      setElsewhere(null);
      done(`${partnerName(other)} recorded ${eur(payment.amount)} to ${to} today`, undefined, "It is already in your list, so nothing was recorded twice.");
    } else {
      // The confirmation says what the payment means: the supplier is settled, or what comes next.
      setData(next);
      // One Undo per change, and it is always in the same place: the line at the foot. The row only says Paid.
      done(`${eur(payment.amount)} to ${to} paid.`, () => {
        setData(recordPaid(costId, paymentId, null, null));
        unpaidAgain(payment.amount, to);
        focusSoon(`date:${paymentId}`, `pay:${paymentId}`, `row:${costId}`, "add-cost");
      }, paidMeaning(eur, next, costId, today));
    }
    return true;
  };
  /** "Mark as not paid", on any paid line, however long ago it was paid. Undo puts the record back as it was. */
  const unmarkPaid = (costId: string, paymentId: string) => {
    const cost = data.costs.find((c) => c.id === costId);
    const payment = cost?.payments.find((p) => p.id === paymentId);
    if (!cost || !payment || !payment.paid) return;
    const { paid, recordedBy } = payment;
    setData(recordPaid(costId, paymentId, null, null));
    unpaidAgain(payment.amount, cost.supplier ?? cost.name, () => {
      setData(recordPaid(costId, paymentId, paid, recordedBy));
      focusSoon(`unpay:${paymentId}`, `payname:${paymentId}`, `row:${costId}`, "add-cost");
    });
    focusSoon(`date:${paymentId}`, `pay:${paymentId}`, `payname:${paymentId}`, `row:${costId}`, "add-cost");
  };

  const closePanel = () => {
    const id = open;
    const from = opener.current;
    opener.current = null;
    setOpen(null);
    requestAnimationFrame(() => {
      const target = (from?.isConnected ? from : null) ?? (id ? rowRefs.current[id] : null) ?? document.getElementById(`money-tab-${tab}`);
      target?.focus();
    });
  };

  // Switching between the sample and the first visit starts clean: an Undo for the other one is never left at the foot.
  const startFirstVisit = () => {
    clearConfirmation();
    setData(BLANK); setOnSample(false); setFirst("total"); setOpen(null); setTab("budget"); setEditingBudget(false); setElsewhere(null);
  };
  const backToSample = () => {
    clearConfirmation();
    setData(SAMPLE); setOnSample(true); setFirst(null); setOpen(null); setTab("budget"); setEditingBudget(false); setElsewhere(null);
    focusSoon("switch");
  };

  /** For review: the next payment the other partner looks after, so the duplicate guard can be tried. */
  const guardCandidate = onSample ? owed.find((d) => d.cost.lookingAfter === other) ?? null : null;
  const guardPending = elsewhere ? owed.find((d) => d.payment.id === elsewhere) ?? null : null;

  const stateSwitch = !sample ? null : (
    <p className={`${ui.stateSwitch} ${m.switches}`} data-state-switch="">
      <button type="button" className={`${ui.linkBtn} ${m.tap}`} data-money-focus="switch" onClick={onSample ? startFirstVisit : backToSample}>
        {onSample ? "See the first visit" : "Back to the sample"}
      </button>
      {guardCandidate && !elsewhere ? (
        <button type="button" className={`${ui.linkBtn} ${m.tap}`} onClick={() => { setElsewhere(guardCandidate.payment.id); setTab("payments"); setOpen(null); focusSoon(`pay:${guardCandidate.payment.id}`, "switch"); }}>
          See a payment {partnerName(other)} already recorded
        </button>
      ) : null}
    </p>
  );

  if (first) {
    return (
      <SuitePage>
        <FirstVisit
          key={first}
          step={first}
          budget={data.budget}
          onTotal={(total) => { setData({ ...stored, budget: total }); setFirst("cost"); focusSoon(`starter:${STARTERS[0]!.name}`, "first-add"); }}
          onBack={() => setFirst("total")}
          onAdd={addCost}
          foot={stateSwitch}
        />
      </SuitePage>
    );
  }

  // ── The headline and what it is out of ──
  const next = owed[0] ?? null;
  /** The next payment is a way in: it opens Payments on that row, ready to mark as paid. */
  const showNext = () => {
    if (!next) return;
    setOpen(null);
    setTab("payments");
    focusInView(`pay:${next.payment.id}`);
  };
  const nextLine: ReactNode = next ? (
    <button type="button" className={next.payment.due < today ? `${ui.linkBtn} ${m.nextBtn} ${m.late}` : `${ui.linkBtn} ${m.nextBtn}`} onClick={showNext}>
      {next.payment.due < today
        ? <>Overdue: {eur(next.payment.amount)} to {next.cost.supplier ?? next.cost.name}, due {dayWords(next.payment.due, today)}</>
        : <>Next: {eur(next.payment.amount)} to {next.cost.supplier ?? next.cost.name} on {dayWords(next.payment.due, today)}</>}
    </button>
  ) : null;
  const budgetButton = (label: string, spoken: string, quiet = false) => (
    <button type="button" className={quiet ? `${ui.linkBtn} ${m.budgetBtn} ${m.quietLink}` : `${ui.linkBtn} ${m.budgetBtn}`} data-money-focus="budget" onClick={() => setEditingBudget(true)} aria-label={spoken}>{label}</button>
  );
  const closeBudget = () => { setEditingBudget(false); focusSoon("budget"); };
  /** Money that has come in, shown against what falls due. Undo takes back only this arrival. */
  const markArrived = (sourceId: string) => {
    const source = stored.sources.find((s) => s.id === sourceId);
    if (!source || source.promised <= source.arrived) return;
    const rest = source.promised - source.arrived;
    apply(
      { ...stored, sources: stored.sources.map((s) => (s.id === sourceId ? { ...s, arrived: s.promised } : s)) },
      `${possessive(source.name)} ${eur(rest)} is in the account`,
      (d) => ({ ...d, sources: d.sources.map((s) => (s.id === sourceId ? { ...s, arrived: Math.max(0, s.arrived - rest) } : s)) }),
      [`arrive:${sourceId}`, "in-hand"],
    );
    focusSoon("in-hand");
  };
  const hand = t.planned > 0 ? inHand(eur, data, today) : null;
  const addFromHead = () => { setTab("budget"); openPanel("new"); };
  /** Is the money there: a few words when it is, the whole sentence in the colour of a warning when it is not. */
  const handLine: ReactNode = hand
    ? (
      <span className={hand.covered ? undefined : m.basisWarn} data-in-hand="head">
        {hand.line === hand.brief ? hand.line : <><span className={m.basisFull}>{hand.line}</span><span className={m.basisBrief}>{hand.brief}</span></>}
      </span>
    )
    : null;

  // The family's header: a two-tone headline, then one line of at most three short parts.
  let headline: ReactNode;
  let basis: ReactNode[];
  if (t.planned === 0) {
    headline = t.budget === null ? "Nothing planned yet" : <>No costs yet <em>in a {eur(t.budget)} budget</em></>;
    basis = [t.budget === null ? budgetButton("Add a budget", "Add a budget") : budgetButton("Change the budget", "Change the budget")];
  } else if (t.budget === null) {
    headline = <>{eur(t.planned)} planned <em>so far</em></>;
    basis = [<>{budgetButton("Add a budget", "Add a budget")} to see if it all fits</>, handLine, nextLine];
  } else {
    headline = t.over === 0 && t.under === 0
      ? <>Exactly on <em>a {eur(t.budget)} budget</em></>
      : <>{headlineIsAbout(t) ? "About " : null}{eur(t.over || t.under)} {t.over ? "over" : "under"} <em>a {eur(t.budget)} budget</em></>;
    basis = [
      <>{eur(t.planned)} planned {budgetButton("Change", `Change the budget, ${eur(t.budget)}`, true)}</>,
      handLine,
      nextLine,
    ];
  }

  return (
    <SuitePage>
      <SuiteHead
        title="Money"
        projectName={projectName}
        weddingDate={weddingDate}
        today={today}
        headline={headline}
        basis={basis.filter((part) => part !== null && part !== undefined)}
        sample={onSample}
        actions={t.planned > 0 ? <div className={m.headSide}><BudgetRing t={t} /></div> : undefined}
      />

      {editingBudget ? (
        <BudgetEditor
          budget={data.budget}
          onCancel={closeBudget}
          onSave={(value) => { closeBudget(); const before = stored.budget; if (value !== before) apply({ ...stored, budget: value }, `Budget is now ${eur(value)}`, (d) => ({ ...d, budget: before }), ["budget"]); }}
        />
      ) : null}

      {/* The tabs and the one thing to add share a line, as a list's toolbar does. */}
      <div className={m.tabsRow}>
        <SuiteTabs tabs={TABS} value={tab} onChange={setTab} label="Money" idBase="money" />
        <button type="button" className={`${ui.btnPrimary} ${m.tap} ${m.tabsAdd}`} data-money-focus="add-cost" onClick={addFromHead} aria-label="Add a cost">
          <ShellIcon.plus /><span className={m.tabsAddWord}>Add a cost</span>
        </button>
      </div>

      <div className={ui.split} data-open={panelOpen ? "true" : "false"}>
        <TabPanel idBase="money" tab={tab}>
          {tab === "budget" ? (
            <BudgetTab data={data} t={t} today={today} heads={heads} open={open} onOpen={openPanel} onAdd={() => openPanel("new")} rowRefs={rowRefs} />
          ) : tab === "payments" ? (
            <PaymentsTab
              data={data}
              today={today}
              onMarkPaid={markPaid}
              onNotPaid={unmarkPaid}
              onOpen={openPanel}
              review={guardPending ? (
                <p className={`${ui.note} ${m.reviewNote}`}>
                  <span>
                    <strong>For review.</strong> {partnerName(other)} has just recorded {eur(guardPending.payment.amount)} to {guardPending.cost.supplier ?? guardPending.cost.name} on
                    another phone, and this page has not caught up. Tap Mark as paid on that row to see what {partnerName(viewer)} is told.
                  </span>
                </p>
              ) : null}
            />
          ) : (
            <WhoTab data={data} today={today} onArrived={markArrived} onOnePage={() => setOnePage(true)} onAdd={addSource} />
          )}
        </TabPanel>

        {open === "new" ? (
          <SidePanel title="Add a cost" sub="A name and a rough amount is enough." onClose={closePanel}>
            <AddCostForm onAdd={addCost} onCancel={closePanel} />
          </SidePanel>
        ) : selected ? (
          <SidePanel
            title={<span ref={heading} tabIndex={-1} className={m.panelHeading} data-money-focus="panel-heading">{selected.name}</span>}
            sub={
              selected.state === "booked"
                ? `${isPaid(selected) ? "Paid in full" : "Booked"}${selected.supplier ? ` · ${selected.supplier}` : ""}`
                : selected.state === "estimate" ? "Estimate" : SET_ASIDE_LABEL
            }
            onClose={closePanel}
          >
            <CostDetail cost={selected} coveredBy={coveringSource(data, selected.id)} today={today} viewer={viewer} heads={heads} onChange={changeCost} onMarkPaid={(paymentId) => markPaid(selected.id, paymentId)} onNotPaid={(paymentId) => unmarkPaid(selected.id, paymentId)} />
          </SidePanel>
        ) : null}
      </div>

      <CurrencyLine className={m.currencyFoot} />
      {stateSwitch}

      <MoneyStatement open={onePage} onClose={() => setOnePage(false)} data={data} today={today} weddingDate={weddingDate} />
    </SuitePage>
  );
}
