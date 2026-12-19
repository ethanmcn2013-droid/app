"use client";

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ShellIcon } from "@/components/shell/shell-icons";
import type { DinnerCount } from "@/lib/wedding/suite-demo";
import { useCoupleNames, useWedding } from "./wedding-context";
import {
  brokenLine, byNeed, coupleNames, guestCount, guestsOnly, hasKeepApart, isAllergy, isOneSide, listNames, mealCounts, mealLabel, nearlyEmpty, numberLabel, occupants,
  planFaults, seatMap, signDate, splitLine, tableInSentence, tableWhere,
  type BrokenPair, type Person, type Plan, type SplitPair,
} from "./seating-model";
import type { SeatRule } from "@/lib/wedding/seating";
import { downloadCaterer, downloadSign, downloadVenue } from "./seating-downloads";
import { focusSoon } from "./seating-parts";
import { PaperSprig, SuiteDialog, useCopy, useOutboundLink } from "./suite-ui";
import ui from "./suite.module.css";
import s from "./seating.module.css";

/**
 * Share the plan: the three copies first, then a short, quiet check under
 * "Before you send". Each copy opens as a preview and has a link to send. In
 * the real product each also downloads as a PDF; downloads are switched off in
 * the sample, so that button is there but off. Nothing in the check stops a
 * copy going out; only a plan that is wrong (someone seated twice, a table
 * with more people than places) is said as a warning. The dialog ends by
 * saying whether the plan is ready to send.
 *
 * The caterer and venue copies are read by other people, so they speak about
 * the couple by name, never as "the two of you".
 */

export type Copy = "caterer" | "venue" | "sign";
type SignStyle = "classic" | "modern" | "evening";
type SignSize = "A1" | "A2" | "A3";

const SIGN_STYLES: readonly { id: SignStyle; name: string; note: string }[] = [
  { id: "classic", name: "Classic", note: "Ivory, serif, centred" },
  { id: "modern", name: "Modern", note: "White, clean, numbered" },
  { id: "evening", name: "Evening", note: "Deep green and cream" },
];

const SIGN_SIZES: readonly { id: SignSize; mm: string }[] = [
  { id: "A1", mm: "841 × 594 mm" },
  { id: "A2", mm: "594 × 420 mm" },
  { id: "A3", mm: "420 × 297 mm" },
];

const COPIES: readonly { id: Copy; title: string; body: string; sub: string }[] = [
  { id: "caterer", title: "For the caterer", body: "Who sits where, with each person’s meal and dietary need.", sub: "A preview of the copy your caterer gets." },
  { id: "venue", title: "For the venue", body: "The layout, numbers at each table, high chairs and access needs.", sub: "A preview of the copy your venue gets." },
  { id: "sign", title: "For guests", body: "A table plan sign to print, in three styles.", sub: "A preview of the sign to print." },
];

/** A sample link for each copy. Anyone with it sees the latest plan. */
const LINKS: Readonly<Record<Copy, string>> = {
  caterer: "https://signalstudio.ie/plan/caterer-4m2x",
  venue: "https://signalstudio.ie/plan/venue-7f3k",
  sign: "https://signalstudio.ie/plan/guests-9q1t",
};
const EMAIL_WHAT: Readonly<Record<Copy, string>> = { caterer: "the caterer’s copy", venue: "the venue’s copy", sign: "the table plan sign" };

/** An email ready to send from the couple's own mail: a subject, one line and the link. No address is filled in. */
const emailHref = (which: Copy, couple: Couple): string =>
  `mailto:?subject=${encodeURIComponent(`Seating plan for ${couple[0]} and ${couple[1]}: ${EMAIL_WHAT[which]}`)}&body=${encodeURIComponent(
    `Here is our seating plan. This link always shows the latest version:\n\n${LINKS[which]}\n\n${couple[0]} and ${couple[1]}`,
  )}`;
const LINK_COPIED = "Link copied. Anyone with it sees the latest plan.";

type Couple = readonly [string, string];

/** "a", "a and b", "a, b, and c": the last part of three is a different kind of thing, so it gets its comma. */
const series = (parts: readonly string[]): string =>
  parts.length <= 2 ? parts.join(" and ") : `${parts.slice(0, -1).join(", ")}, and ${parts.at(-1)}`;

/**
 * The first sentence of the venue's copy: the same sum, in the same words, as the list Guests sends.
 * A coordinator plans for a number. Who has been invited so far is the couple's business, so everyone
 * who has not said yes yet (no reply, or no invitation) is one figure: those who may yet say yes.
 */
const dinnerBasis = (dinner: DinnerCount, couple: Couple): string =>
  `Up to ${dinner.places} for dinner: ${guestCount(dinner.coming)} confirmed, plus ${couple[0]} and ${couple[1]}${dinner.noReply ? `, and ${dinner.noReply} more who may yet say yes` : ""}.`;

/** What the check found, worked out once for the list and for the line the dialog ends on. */
function shareState(plan: Plan, people: Map<string, Person>, broken: readonly BrokenPair[], split: readonly SplitPair[], leaveOff: boolean) {
  const seats = seatMap(plan);
  const guests = guestsOnly(people);
  const comingLeft = guests.filter((p) => !p.waiting && !seats.has(p.id));
  const seatedWaiting = guests.filter((p) => p.waiting && seats.has(p.id));
  // A plus-one with no name matters once they would be printed on the sign.
  const unnamed = guests.filter((p) => p.unnamedPlusOne && (p.waiting ? seats.has(p.id) && !leaveOff : true));
  const left = [
    comingLeft.length ? `${guestCount(comingLeft.length)} who ${comingLeft.length === 1 ? "is coming still needs" : "are coming still need"} a place` : null,
    seatedWaiting.length ? `${seatedWaiting.length === 1 ? "1 seated guest still has" : `${seatedWaiting.length} seated guests still have`} to reply` : null,
    unnamed.length ? `${guestCount(unnamed.length)} ${unnamed.length === 1 ? "needs" : "need"} a name` : null,
    broken.length ? `${broken.length === 1 ? "1 pair" : `${broken.length} pairs`} you wanted kept apart share a table` : null,
    split.length ? `${split.length === 1 ? "1 pair" : `${split.length} pairs`} you wanted together are at different tables` : null,
  ].filter((part): part is string => part !== null);
  return { comingLeft, seatedWaiting, unnamed, end: left.length === 0 ? "This is ready to send." : `Before you send: ${listNames(left)}.`, ready: left.length === 0 };
}

const previewButton = (copy: Copy): HTMLElement | null => document.querySelector<HTMLElement>(`[data-copy-preview="${copy}"]`);
const backButton = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="dialog"] button[aria-label="Back"]');

/** done: nothing to do. note: worth knowing, and the couple's call. problem: the plan itself is wrong. */
type Tone = "done" | "note" | "problem";

/** One line of the check, with a small mark: a tick, a dot, or the warning sign for a true problem. */
function Check({ tone, title, children }: { tone: Tone; title: string; children?: ReactNode }) {
  return (
    <li className={s.check} data-tone={tone}>
      <span className={s.checkIcon}>
        {tone === "problem" ? <ShellIcon.alert size={16} /> : tone === "done" ? (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3L12.5 5" /></svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="8" cy="8" r="2.5" /></svg>
        )}
      </span>
      <div>
        <p className={s.checkTitle}>{title}</p>
        {children ? <p className={s.checkBody}>{children}</p> : null}
      </div>
    </li>
  );
}

export function ShareDialog({
  open, onClose, copy, onCopy: setCopy, plan, people, broken, split = [], rules, dinner, projectName, weddingDate, onOpenTable,
}: {
  split?: readonly SplitPair[];
  rules?: readonly SeatRule[];
  open: boolean;
  onClose: () => void;
  /** The copy being previewed, or null for the check. Held by the page, so the finished plan can open straight at the sign. */
  copy: Copy | null;
  onCopy: (next: Copy | null) => void;
  plan: Plan;
  people: Map<string, Person>;
  broken: readonly BrokenPair[];
  dinner: DinnerCount;
  projectName: string;
  weddingDate: string | null;
  /** Leaves the dialog and opens a table, for a check that points at one. */
  onOpenTable: (tableId: string) => void;
}) {
  // The guest sign leaves off anyone who has not replied, unless the couple choose otherwise.
  const [leaveOff, setLeaveOff] = useState(true);
  // The dialog takes focus again whenever its close handler changes, so this one never does.
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  const close = useCallback(() => { onCloseRef.current(); }, []);
  const current = COPIES.find((c) => c.id === copy);
  const copy1 = useCopy();
  const outbound = useOutboundLink();
  // The button that was pressed says so for a moment, as well as the confirmation at the foot of the screen.
  const [copied, setCopied] = useState<Copy | null>(null);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);
  const copyLink = (which: Copy) => {
    copy1(LINKS[which], LINK_COPIED);
    setCopied(which);
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(null), 2400);
  };
  const state = shareState(plan, people, broken, split, leaveOff);
  const { sample } = useWedding();
  const couple: Couple = useCoupleNames(projectName);
  const day = useWedding().DAY_SAMPLE;
  const when = [signDate(weddingDate), [day.venue, day.place].filter(Boolean).join(", ")].filter(Boolean).join(" · ");

  const download = (which: Copy) => {
    if (which === "caterer") downloadCaterer(plan, people, couple);
    else if (which === "venue") downloadVenue(plan, people, couple, dinnerBasis(dinner, couple));
    else downloadSign(plan, people, couple, when, leaveOff);
  };

  /** A preview is a second step in the same dialog: focus moves to Back, and comes home to the Preview button. */
  const openCopy = (next: Copy) => { setCopy(next); focusSoon(backButton); };

  // Escape on a preview steps back to the check; only from the check does it close the dialog.
  useEffect(() => {
    if (!open || copy === null) return;
    const from = copy;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setCopy(null);
      focusSoon(() => previewButton(from));
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, copy, setCopy]);

  return (
    <SuiteDialog
      open={open}
      onClose={close}
      title={current ? current.title : "Share the plan"}
      sub={current ? current.sub : undefined}
      onBack={copy ? () => { const from = copy; setCopy(null); focusSoon(() => previewButton(from)); } : undefined}
      width={copy === "sign" ? 1060 : 760}
      // One footer in all three tools: a quiet note on the left, then the lesser buttons, then the one main button.
      footer={copy === null ? (
        <>
          <p className={ui.dialogNote} data-share-end data-ready={state.ready} role="status">{state.end}</p>
          <button type="button" className={ui.btnPrimary} onClick={close}>Done</button>
        </>
      ) : (
        <>
          <p className={ui.dialogNote}>{copy === "sign" ? "Opens in your browser to print, or save as a PDF." : "A spreadsheet for Excel, Numbers or Google Sheets."}</p>
          {sample ? <a className={ui.btn} href={emailHref(copy, couple)} onClick={outbound}>Email it</a> : null}
          {sample ? <button type="button" className={`${ui.btn} ${s.linkBtn}`} onClick={() => copyLink(copy)}>{copied === copy ? "Link copied" : "Copy a link"}</button> : null}
          <button type="button" className={ui.btnPrimary} onClick={() => download(copy)}>Download</button>
        </>
      )}
    >
      {copy === null ? (
        <Overview plan={plan} people={people} broken={broken} split={split} rules={rules} sample={sample} onDownload={download} dinner={dinner} state={state} onOpen={openCopy} onOpenTable={onOpenTable} onLink={copyLink} copied={copied} couple={couple} leaveOff={leaveOff} onLeaveOff={setLeaveOff} />
      ) : null}
      {copy === "caterer" ? <CatererCopy plan={plan} people={people} dinner={dinner} couple={couple} when={when} /> : null}
      {copy === "venue" ? <VenueCopy plan={plan} people={people} dinner={dinner} couple={couple} when={when} /> : null}
      {copy === "sign" ? <SignCopy plan={plan} people={people} projectName={projectName} weddingDate={weddingDate} leaveOff={leaveOff} /> : null}
    </SuiteDialog>
  );
}

function Overview({
  plan, people, broken, split, rules, sample, onDownload, dinner, state, onOpen, onOpenTable, onLink, copied, couple, leaveOff, onLeaveOff,
}: {
  split: readonly SplitPair[];
  rules?: readonly SeatRule[];
  sample: boolean;
  onDownload: (copy: Copy) => void;
  couple: Couple;
  plan: Plan;
  people: Map<string, Person>;
  broken: readonly BrokenPair[];
  dinner: DinnerCount;
  state: ReturnType<typeof shareState>;
  onOpen: (copy: Copy) => void;
  onOpenTable: (tableId: string) => void;
  onLink: (copy: Copy) => void;
  copied: Copy | null;
  leaveOff: boolean;
  onLeaveOff: (next: boolean) => void;
}) {
  const noteId = useId();
  const outbound = useOutboundLink();
  const { comingLeft, seatedWaiting, unnamed } = state;
  const keepApart = hasKeepApart(people, rules);
  const coupleTable = plan.tables.find((table) => occupants(plan, table.id).some((id) => people.get(id)?.couple));
  const faults = planFaults(plan, people);
  const lonely = nearlyEmpty(plan, people);
  return (
    <>
      {/* The copies lead: this is what the dialog is for. The check follows, quietly. */}
      <h3 className={s.shareHeading} data-share-section="copies">Three copies</h3>
      <ul className={s.copies}>
        {COPIES.map((entry) => (
          <li key={entry.id} className={s.copyRow}>
            <span className={s.copyText}>
              <span className={s.copyTitle}>{entry.title}</span>
              <span className={s.copyBody}>{entry.body}</span>
            </span>
            {/* Four actions, one look: the same outlined button, in the same order on every row. Done is the one main button. */}
            <span className={s.copyActions}>
              <button type="button" className={`${ui.btn} ${ui.btnSmall}`} data-copy-preview={entry.id} aria-label={`Preview: ${entry.title.toLowerCase()}`} onClick={() => onOpen(entry.id)}>
                Preview
              </button>
              {sample ? (
                <button type="button" className={`${ui.btn} ${ui.btnSmall} ${s.linkBtn}`} aria-label={`Copy a link: ${entry.title.toLowerCase()}`} onClick={() => onLink(entry.id)}>
                  {copied === entry.id ? "Link copied" : "Copy a link"}
                </button>
              ) : null}
              {sample ? <a className={`${ui.btn} ${ui.btnSmall}`} href={emailHref(entry.id, couple)} onClick={outbound} aria-label={`Email it: ${entry.title.toLowerCase()}`}>Email it</a> : null}
              <button type="button" className={`${ui.btn} ${ui.btnSmall}`} data-download={entry.id} aria-label={`Download: ${entry.title.toLowerCase()}`} aria-describedby={noteId} onClick={() => onDownload(entry.id)}>Download</button>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" role="switch" aria-checked={leaveOff} className={s.signChoice} onClick={() => onLeaveOff(!leaveOff)}>
        <span>
          <span className={s.copyTitle}>Leave people who have not replied off the sign</span>
          <span className={`${s.copyBody} ${s.tabular}`}>
            {seatedWaiting.length === 0
              ? "Everyone seated has replied, so no one is left off."
              : `${guestCount(seatedWaiting.length)} with a place ${seatedWaiting.length === 1 ? "has" : "have"} not replied yet. ${leaveOff ? "They keep their places and are not printed." : "They will be printed on the sign."}`}
          </span>
        </span>
        <span className={s.switchTrack} aria-hidden="true"><i /></span>
      </button>
      <p className={s.shareNote}>Private notes and contact details are never included in a copy. <span id={noteId}>The caterer and venue copies download as spreadsheets; the sign opens to print or save as a PDF.</span></p>

      <h3 className={s.shareHeading} data-share-section="checks">Before you send</h3>
      <p className={`${s.shareLead} ${s.tabular}`}>
        {dinner.coming - comingLeft.length} of the {dinner.coming} guests coming to dinner have a place
        {coupleTable ? `, and the two of you are at ${tableInSentence(coupleTable)}` : ""}.
      </p>
      <ul className={s.checks}>
        {/* The plan itself is wrong: the only lines said as a warning. */}
        {faults.twice.map((person) => (
          <Check key={`twice-${person.id}`} tone="problem" title={`${person.full} is seated twice`}>Take them off one table before you send.</Check>
        ))}
        {faults.over.map(({ table, by }) => (
          <Check key={`over-${table.id}`} tone="problem" title={`${table.name} has ${by === 1 ? "1 person" : `${by} people`} more than its ${table.places} places`}>
            Add {by === 1 ? "a place" : "places"} or move someone.{" "}
            <button type="button" className={`${ui.linkBtn} ${s.checkLink}`} onClick={() => onOpenTable(table.id)}>Open {table.name}</button>
          </Check>
        ))}
        {comingLeft.length === 0 ? (
          <Check tone="done" title="Everyone who is coming has a place" />
        ) : (
          <Check tone="note" title={comingLeft.length === 1 ? "1 guest who is coming is still to seat" : `${comingLeft.length} guests who are coming are still to seat`}>
            {listNames(comingLeft.map((p) => p.full))}
          </Check>
        )}
        {seatedWaiting.length === 0 ? (
          <Check tone="done" title="Everyone seated has replied" />
        ) : (
          <Check tone="note" title={seatedWaiting.length === 1 ? "1 guest with a place has not replied yet" : `${seatedWaiting.length} guests with a place have not replied yet`}>
            {listNames(seatedWaiting.map((p) => p.full))}. Their places stay until they answer{leaveOff ? ", and they are left off the guest sign" : ""}.
          </Check>
        )}
        {unnamed.length === 0 ? (
          <Check tone="done" title="Every guest has a name" />
        ) : (
          <Check tone="note" title={unnamed.length === 1 ? "Before you print: 1 guest has no name yet" : `Before you print: ${unnamed.length} guests have no name yet`}>
            The sign will say “{listNames(unnamed.map((p) => p.full))}” until Guests has {unnamed.length === 1 ? "a name" : "their names"}.
          </Check>
        )}
        {!keepApart ? null : broken.length === 0 ? (
          <Check tone="done" title="No one you wanted kept apart shares a table" />
        ) : (
          broken.map((pair) => (
            <Check key={`${pair.a.id}-${pair.b.id}`} tone="note" title={brokenLine(pair)}>You asked to keep them apart. It is your call.</Check>
          ))
        )}
        {split.map((pair) => (
          <Check key={`split-${pair.a.id}-${pair.b.id}`} tone="note" title={splitLine(pair)}>You asked to seat them together. It is your call.</Check>
        ))}
        {/* A big table with one or two people at it: said by name, with the way to it. */}
        {lonely.map(({ table, persons }) => (
          <Check key={`lonely-${table.id}`} tone="note" title={`${listNames(persons.map((p) => p.first))} ${persons.length === 1 ? "is alone" : "are on their own"} at ${table.name}, a table for ${table.places}.`}>
            <button type="button" className={`${ui.linkBtn} ${s.checkLink}`} data-open-table={table.id} onClick={() => onOpenTable(table.id)}>Open {table.name}</button>
          </Check>
        ))}
      </ul>
    </>
  );
}

function tablePeople(plan: Plan, people: Map<string, Person>, tableId: string): Person[] {
  return occupants(plan, tableId).map((id) => people.get(id)).filter((p): p is Person => Boolean(p));
}

/** Who has a place, split the way every count in a copy is split: coming, the couple, and yet to reply. */
function seatedSplit(persons: readonly Person[]): { coming: Person[]; couple: Person[]; waiting: Person[] } {
  return {
    coming: persons.filter((p) => !p.couple && !p.waiting),
    couple: persons.filter((p) => p.couple),
    waiting: persons.filter((p) => !p.couple && p.waiting),
  };
}

const guestsComing = (n: number): string => (n === 1 ? "1 guest who is coming" : `${n} guests who are coming`);

/** The venue's second line: how many places are set at the tables so far, and who they are for. */
function placesSet(all: ReturnType<typeof seatedSplit>, us: string): string {
  const total = all.coming.length + all.couple.length + all.waiting.length;
  const parts = [
    all.coming.length ? guestsComing(all.coming.length) : null,
    all.couple.length ? us : null,
    all.waiting.length ? `${all.waiting.length} yet to reply` : null,
  ].filter((part): part is string => part !== null);
  return total === 0 ? "No places set yet." : `${total === 1 ? "1 place" : `${total} places`} set so far: ${series(parts)}.`;
}
const meals = (n: number): string => (n === 1 ? "1 meal" : `${n} meals`);
const ifYes = (n: number): string => `${n} more if they say yes`;

/** The head of a printed copy: who it is for, the couple, the day and the place. */
function PaperHead({ kind, couple, when }: { kind: string; couple: Couple; when: string }) {
  return (
    <header className={s.paperHead}>
      <p className={s.paperEyebrow}>{kind}</p>
      <h3 className={s.paperNames}>{couple[0]} <i>&amp;</i> {couple[1]}</h3>
      <span className={s.paperRule} aria-hidden="true" />
      <p className={s.paperWhen}>{when}</p>
    </header>
  );
}

/** Who gets which meal: a name, the meal and any dietary need, in the same columns in every section. */
function MealRows({ persons }: { persons: readonly Person[] }) {
  return (
    <table className={s.sheetPeople}>
      <thead><tr><th scope="col">Name</th><th scope="col">Meal</th><th scope="col">Dietary need</th></tr></thead>
      <tbody>
        {/* In the order they sit. Each of the couple has a line and a meal of their own. */}
        {persons.map((p) => (
          <tr key={p.id} data-waiting={p.waiting}>
            <th scope="row">{p.full}{p.waiting ? <span>if they say yes</span> : null}</th>
            <td>{p.couple ? "To choose" : mealLabel(p.meal)}</td>
            <td>{p.dietary ?? ""}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The caterer cooks for people, not for seats: every count on this copy is of
 * meals, taken from confirmed replies. Guests who are coming and have no table
 * yet are listed last, so the totals at the top are the totals of the page.
 */
function CatererCopy({ plan, people, dinner, couple, when }: { plan: Plan; people: Map<string, Person>; dinner: DinnerCount; couple: Couple; when: string }) {
  const seats = seatMap(plan);
  const everyone = [...people.values()];
  const guests = everyone.filter((p) => !p.couple && !p.waiting);
  const pair = everyone.filter((p) => p.couple);
  const confirmed = guests.length + pair.length;
  const toCome = everyone.filter((p) => !p.waiting && !seats.has(p.id));
  const us = `${couple[0]} and ${couple[1]}`;
  // Every dietary need on one list at the top, so the kitchen cannot miss one in a table's rows.
  // The same order as the list Guests sends the venue: allergies and coeliac first, then the rest, each by surname.
  const needs = everyone
    .filter((p) => p.dietary)
    .sort(byNeed)
    .map((person) => ({ person, table: plan.tables.find((t) => t.id === seats.get(person.id)) ?? null }));
  const allergies = needs.filter(({ person }) => isAllergy(person.dietary ?? "")).length;
  return (
    <article className={s.paper} data-dress="garden" aria-label="The caterer's copy">
      <PaperSprig corner="top" />
      <PaperSprig corner="foot" />
      <PaperHead kind="Seating plan · for the caterer" couple={couple} when={when} />
      <div className={s.sheet}>
        <p className={s.sheetSummary} data-caterer="summary">
          {meals(confirmed)} confirmed: {guestCount(guests.length)}{pair.length ? ` and ${us}` : ""}.
          {dinner.places > confirmed ? ` Up to ${dinner.places} if everyone says yes.` : ""}
        </p>
        {needs.length ? (
          <section className={s.sheetSection} data-caterer="needs">
            <h4 className={s.sheetLabel}>
              Dietary needs and allergies
              <em>{allergies ? `${allergies === 1 ? "1 allergy" : `${allergies} allergies`}, ${needs.length} in all` : guestCount(needs.length)}</em>
            </h4>
            <ul className={s.sheetNeeds}>
              {needs.map(({ person, table }) => (
                <li key={person.id} data-caterer="need" data-allergy={isAllergy(person.dietary ?? "")}>
                  <b>{person.full}</b>
                  <span>{person.dietary}{person.waiting ? " (if they say yes)" : ""}</span>
                  <span>{table ? tableWhere(table) : "Table to come"}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <section className={s.sheetSection}>
          <h4 className={s.sheetLabel}>Meals</h4>
          <table className={s.sheetFigures}>
            <tbody>
              {mealCounts(guests).map((m) => <tr key={m.meal}><th scope="row">{m.label}</th><td data-caterer="meal">{m.count}</td></tr>)}
              {pair.length ? <tr><th scope="row">{us}<span>still to choose</span></th><td data-caterer="meal">{pair.length}</td></tr> : null}
            </tbody>
            <tfoot><tr><th scope="row">In all</th><td data-caterer="meals">{confirmed}</td></tr></tfoot>
          </table>
        </section>
        {plan.tables.map((table) => {
          const persons = tablePeople(plan, people, table.id);
          const here = seatedSplit(persons);
          const count = here.coming.length + here.couple.length;
          return (
            <section key={table.id} className={s.sheetSection}>
              <h4 className={s.sheetLabel}>
                {table.name}{numberLabel(table) ? ` · ${numberLabel(table)}` : ""}
                <em data-caterer="at" data-count={count}>{persons.length === 0 ? "No one yet" : `${meals(count)}${here.waiting.length ? `, ${ifYes(here.waiting.length)}` : ""}`}</em>
              </h4>
              {persons.length ? <MealRows persons={persons} /> : null}
            </section>
          );
        })}
        {toCome.length ? (
          <section className={s.sheetSection}>
            <h4 className={s.sheetLabel}>Table to come<em data-caterer="at" data-count={toCome.length}>{meals(toCome.length)}</em></h4>
            <MealRows persons={toCome} />
          </section>
        ) : null}
      </div>
    </article>
  );
}

function VenueCopy({ plan, people, dinner, couple, when }: { plan: Plan; people: Map<string, Person>; dinner: DinnerCount; couple: Couple; when: string }) {
  const everyone = plan.tables.flatMap((table) => tablePeople(plan, people, table.id));
  const all = seatedSplit(everyone);
  const needs = plan.tables.flatMap((table) => tablePeople(plan, people, table.id).filter((p) => p.need).map((person) => ({ person, table })));
  const highChairs = needs.filter((n) => n.person.need === "High chair");
  const access = needs.filter((n) => n.person.need !== "High chair");
  const us = `${couple[0]} and ${couple[1]}`;
  const coupleTable = plan.tables.find((table) => tablePeople(plan, people, table.id).some((p) => p.couple));
  const placesTaken = all.coming.length + all.waiting.length + all.couple.length;
  return (
    <article className={s.paper} data-dress="garden" aria-label="The venue's copy">
      <PaperSprig corner="top" />
      <PaperSprig corner="foot" />
      <PaperHead kind="Seating plan · for the venue" couple={couple} when={when} />
      <div className={s.sheet}>
        <p className={s.sheetSummary}>{dinnerBasis(dinner, couple)}</p>
        <p className={s.sheetSummary} data-second>{placesSet(all, us)}</p>
        <section className={s.sheetSection}>
          <h4 className={s.sheetLabel}>The room<em>{plan.tables.length} {plan.tables.length === 1 ? "table" : "tables"}</em></h4>
          <div className={s.layout} role="img" aria-label={`The room layout: ${plan.tables.map((t) => `table ${t.number}, ${t.name}`).join("; ")}`}>
            {plan.tables.map((table) => (
              <span key={table.id} className={s.layoutTable} data-shape={table.shape} style={{ left: `${table.x * 100}%`, top: `${table.y * 100}%` }}>
                <b>{table.number}</b>
              </span>
            ))}
          </div>
          {coupleTable ? <p className={s.sheetQuiet}>{us} are at {tableInSentence(coupleTable)}.</p> : null}
        </section>
        <section className={s.sheetSection}>
          <h4 className={s.sheetLabel}>Tables</h4>
          <table className={s.sheetGrid}>
            <thead><tr><th scope="col"><span className={ui.srOnly}>Table</span></th><th scope="col">Shape</th><th scope="col" data-num>Room for</th><th scope="col" data-num>Places set</th></tr></thead>
            <tbody>
              {plan.tables.map((table) => {
                const here = seatedSplit(tablePeople(plan, people, table.id));
                const notes = [here.couple.length ? `with ${us}` : null, here.waiting.length ? `${here.waiting.length} yet to reply` : null].filter(Boolean).join(", ");
                return (
                  <tr key={table.id}>
                    <th scope="row">
                      <span className={s.sheetNo}>{table.number}</span>{table.name}
                      {notes ? <small>{notes}</small> : null}
                    </th>
                    <td>{table.shape === "long" ? (isOneSide(table) ? "Long, one side" : "Long") : "Round"}</td>
                    <td data-num>{table.places}</td>
                    <td data-num>{here.coming.length + here.waiting.length + here.couple.length}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">In all</th>
                <td />
                <td data-num>{plan.tables.reduce((sum, table) => sum + table.places, 0)}</td>
                <td data-num>{placesTaken}</td>
              </tr>
            </tfoot>
          </table>
        </section>
        <section className={s.sheetSection}>
          <h4 className={s.sheetLabel}>High chairs<em>{highChairs.length}</em></h4>
          {highChairs.length
            ? <ul className={s.sheetList}>{highChairs.map(({ person, table }) => <li key={person.id}><b>{person.full}</b><span>{table.name}, table {table.number}</span></li>)}</ul>
            : <p className={s.sheetQuiet}>None needed at the tables so far.</p>}
        </section>
        <section className={s.sheetSection}>
          <h4 className={s.sheetLabel}>Access needs<em>{access.length}</em></h4>
          {access.length
            ? <ul className={s.sheetList}>{access.map(({ person, table }) => <li key={person.id}><b>{person.full}</b><span>{person.need}. {table.name}, table {table.number}</span></li>)}</ul>
            : <p className={s.sheetQuiet}>None at the tables so far.</p>}
        </section>
      </div>
    </article>
  );
}

function SignCopy({
  plan, people, projectName, weddingDate, leaveOff,
}: { plan: Plan; people: Map<string, Person>; projectName: string; weddingDate: string | null; leaveOff: boolean }) {
  const [style, setStyle] = useState<SignStyle>("classic");
  const [size, setSize] = useState<SignSize>("A2");
  const seated = plan.tables.map((table) => ({ table, persons: tablePeople(plan, people, table.id) }));
  const leftOff = leaveOff ? seated.reduce((sum, entry) => sum + entry.persons.filter((p) => p.waiting).length, 0) : 0;
  // The couple are printed once, together and first at their table, not mid-list by first name.
  const tables = seated
    .map((entry) => ({
      table: entry.table,
      us: entry.persons.some((p) => p.couple),
      persons: entry.persons.filter((p) => !p.couple && !(leaveOff && p.waiting)),
    }))
    .filter((entry) => entry.persons.length > 0 || entry.us);
  const couple = useCoupleNames(projectName);
  const date = signDate(weddingDate);
  const columns = tables.length <= 4 ? Math.max(tables.length, 1) : tables.length <= 8 ? 4 : 5;
  // The type is set to fill the sheet: as large as the longest table and the longest name allow, within sensible limits.
  // Measured in hundredths of the sheet's width, the unit the sign's own sizes use.
  const lines = (entry: (typeof tables)[number]) => entry.persons.length + (entry.us ? 1 : 0);
  const bands = Array.from({ length: Math.ceil(tables.length / columns) }, (_, row) => Math.max(...tables.slice(row * columns, row * columns + columns).map(lines)));
  const longest = Math.max(12, ...tables.flatMap((entry) => entry.persons.map((p) => p.full.length)));
  const byHeight = (33 - 3 * (bands.length - 1)) / Math.max(1, bands.reduce((sum, n) => sum + 5.4 + 2.8 * n, 0));
  const byWidth = ((80 - 2.6 * (columns - 1)) / columns) / (longest * 0.9);
  const k = Math.round(Math.min(1.5, Math.max(0.6, Math.min(byHeight, byWidth))) * 100) / 100;
  const dimensions = SIGN_SIZES.find((entry) => entry.id === size)!.mm;
  return (
    <div className={s.signWrap}>
      <div className={s.signControls}>
        <div>
          <p className={s.signLabel} id="sign-style">Style</p>
          <div className={s.signStyles} role="group" aria-labelledby="sign-style">
            {SIGN_STYLES.map((option) => (
              <button key={option.id} type="button" className={s.signStyle} aria-pressed={style === option.id} onClick={() => setStyle(option.id)}>
                <span className={s.signSwatch} data-style={option.id} aria-hidden="true">Aa</span>
                <span>
                  <span className={s.signStyleName}>{option.name}</span>
                  <span className={s.signStyleNote}>{option.note}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className={s.signLabel} id="sign-size">Size</p>
          <div className={`${ui.segmented} ${s.signSizes}`} role="group" aria-labelledby="sign-size">
            {SIGN_SIZES.map((option) => (
              <button key={option.id} type="button" aria-pressed={size === option.id} onClick={() => setSize(option.id)}>{option.id}</button>
            ))}
          </div>
          <p className={s.signDims}>{dimensions}, landscape</p>
        </div>
        <p className={`${s.signHonest} ${s.tabular}`}>
          Names are in the order around each table. Anyone still to seat is left off
          {leftOff ? `, and so ${leftOff === 1 ? "is 1 person who has" : `are ${leftOff} people who have`} not replied yet` : ""}.
        </p>
      </div>
      <div className={`${s.signStage} thin-scroll`}>
        <div className={s.signEasel}>
          <article className={s.sign} data-style={style} style={{ "--k": k } as CSSProperties} aria-label={`Table plan sign, ${style} style, ${size}`}>
            <div className={s.signInner}>
              <header className={s.signTop}>
                <p className={s.signKicker}>Please find your seat</p>
                <h3 className={s.signNames}>{couple[0]} <span>&amp;</span> {couple[1]}</h3>
                {date ? <p className={s.signDate}>{date}</p> : null}
              </header>
              {tables.length === 0 ? (
                <p className={s.signEmpty}>No one is seated yet.</p>
              ) : (
                <div className={s.signTables} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
                  {tables.map(({ table, persons, us }) => (
                    <section key={table.id} className={s.signTable}>
                      <p className={s.signNum} aria-hidden="true">{String(table.number).padStart(2, "0")}</p>
                      <div className={s.signTableHead}>
                        <h4 className={s.signTableName}>{table.name}</h4>
                        {/* Guests look for a number on the table: it is always printed, under the table's own name. */}
                        {numberLabel(table) ? <p className={s.signNo}>{numberLabel(table)}</p> : null}
                      </div>
                      <ul>
                        {us ? <li>{couple[0]} &amp; {couple[1]}</li> : null}
                        {persons.map((person) => <li key={person.id}>{person.full}</li>)}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </article>
          <p className={s.signSize}>{size} · {dimensions}</p>
        </div>
      </div>
    </div>
  );
}
