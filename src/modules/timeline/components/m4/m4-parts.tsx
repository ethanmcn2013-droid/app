"use client";

/**
 * What every view of the plan is made of: the calendar menu, All dates, the
 * question, the band for the date, the owner's and the guest's column, and
 * the header's controls. Today's page (`m4-timeline`) and the wedding's
 * (`glide/`) both draw from here, so neither can lose a thing the other has.
 */

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { fDMY, parseDay, type M4Model, type M4Options } from "./m4-model";
import { CARD_COPY, type OffTheLine } from "./m4-date-card-model";
import { Print, Prints } from "./m4-photo";
import { PrivateMark, RowButton, openerOf, type OpenDate } from "./m4-rail";
import styles from "./m4.module.css";
import photoStyles from "./m4-photo.module.css";

export type M4TimelineProps = Readonly<{
  dto: AudienceTimelineDto;
  options: M4Options;
  /** Left of the header: the view switch. */
  viewSwitch?: ReactNode;
  /** Owner only: where Edit timeline goes. */
  editHref?: string | null;
  /**
   * The Share control. The owner's publishes, so it owns its own sheet; the
   * shared page's shares the link guests already hold. Shown in both views,
   * so Preview and the shared page carry the same header.
   */
  shareControl?: ReactNode;
  /**
   * The real Follow along signup (the shared page). Without it, the guest
   * column shows a preview form that explains guests sign up on the shared page.
   * Called once per layout, since the stage and the phone column both render.
   */
  renderFollow?: (layout: "stage" | "stack") => ReactNode;
  /** A same-origin calendar file for Apple or Outlook, when the page has one. */
  icsHref?: string | null;
  /** Where "Made with Signal Studio" goes (the shared page); plain text otherwise. */
  footerHref?: string | null;
  /** Start in the guest preview (the `?view=guest` address). */
  startInPreview?: boolean;
  /** What the guest preview shows: the frozen shared page, or the plan as it stands. */
  previewNote?: string;
  /** Owner only: Edit opens settings on this page instead of following a link. */
  onEdit?: (() => void) | null;
  /**
   * A private preview of the plan as it stands (never published): no calendar,
   * no follow signup, no share. Guests reach those on the shared page only.
   */
  privatePreview?: boolean;
  /**
   * Owner only, before the day is said: the question, which leads the page in
   * place of the count. Drawn once, for every width.
   */
  firstDate?: ReactNode;
  /** Owner only: a control beside the count ("Set the day"). */
  heroAction?: ReactNode;
  /** Owner only: a few dates to add, under the rail. */
  suggestions?: ReactNode;
  /** Owner only: the day was just said here, so the count, line and mark arrive. True only while that plays. */
  arrival?: boolean;
  /** The day was said on this page: marks keep one key from the drawn date to the saved one. Not motion. */
  saidHere?: boolean;
  /** Owner only: dates added a moment ago (`date|title`), which pop in once. */
  fresh?: readonly string[];
  /** Owner only: every date opens, from its mark or its row. Left out, the page only reads. */
  onOpenDate?: ((id: string) => void) | null;
  /** The date whose card is open. */
  openDateId?: string | null;
  /** Owner only: dates guests cannot see, marked with a lock. */
  privateIds?: ReadonlySet<string>;
  /** Owner only: "Add a date". Takes the place of Edit. */
  onAddDate?: (() => void) | null;
  /** The open card or "Add a date", drawn over the page. */
  dateCard?: ReactNode;
  /** Owner only: dates with no day, and removed ones with the way back, at the end of All dates. */
  offTheLine?: Readonly<{ undated: readonly OffTheLine[]; removed: readonly OffTheLine[]; onPutBack: ((id: string) => void) | null }>;
  /** What "Preview as a guest" draws: only the dates guests can see. Left out, it draws `dto`. */
  guestDto?: AudienceTimelineDto;
}>;

export function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true" className={styles.icon}>
      <path d="M12 5.5v13" /><path d="M5.5 12h13" />
    </svg>
  );
}
export function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17" /><path d="M8 3v4" /><path d="M16 3v4" />
    </svg>
  );
}
export function PinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" /><circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}
export function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3z" /><path d="M14 7l3 3" />
    </svg>
  );
}
export function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}
/** A row that opens. */
export function GoIcon({ className }: { className: string }) {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}><path d="M9 6l6 6-6 6" /></svg>;
}
function Chevron() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ marginLeft: 2, opacity: 0.7 }}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/** Add to my calendar: Google, a calendar file, or copy. Menu keys per Master 4. */
export function CalendarMenu({ model, block, quiet, announce, icsHref: fileHref }: { model: M4Model; block?: boolean; /** Beside words that lead. */ quiet?: boolean; announce: (msg: string) => void; icsHref?: string | null }) {
  const cal = model.calendar!;
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const noteId = useId();
  const icsHref = useMemo(() => cal.subscribeHref ?? fileHref ?? `data:text/calendar;charset=utf-8,${encodeURIComponent(cal.icsText)}`, [cal.subscribeHref, fileHref, cal.icsText]);

  const items = () => Array.from(wrapRef.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? []);
  const focusItem = (index: number) => requestAnimationFrame(() => items()[index]?.focus());
  const close = (refocus: boolean) => { setOpen(false); if (refocus) buttonRef.current?.focus(); };
  const done = (label: string, msg: string) => {
    setOpen(false);
    setFlash(label);
    announce(msg);
    buttonRef.current?.focus();
    window.setTimeout(() => setFlash(null), 4000);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => { if (!wrapRef.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function onKey(event: React.KeyboardEvent) {
    const list = items();
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setOpen(true); focusItem(event.key === "ArrowUp" ? 2 : 0); }
      return;
    }
    if (event.key === "Escape") { event.preventDefault(); close(true); return; }
    if (event.key === "Tab") { close(false); return; }
    const at = list.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown") { event.preventDefault(); list[(at + 1) % list.length]?.focus(); }
    else if (event.key === "ArrowUp") { event.preventDefault(); list[at <= 0 ? list.length - 1 : at - 1]?.focus(); }
    else if (event.key === "Home") { event.preventDefault(); list[0]?.focus(); }
    else if (event.key === "End") { event.preventDefault(); list[list.length - 1]?.focus(); }
  }

  const copy = () => {
    const ok = () => done(cal.flash.copy, cal.flash.copySay);
    try {
      if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(cal.copyText).then(ok, () => announce(`Couldn’t copy. ${cal.copyText}`));
    } catch {
      announce(`Couldn’t copy. ${cal.copyText}`);
    }
  };

  return (
    <div ref={wrapRef} className={styles.menuWrap} onKeyDown={onKey} style={block ? { width: "100%" } : undefined}>
      <button
        ref={buttonRef}
        type="button"
        className={`${quiet ? styles.btnOutline : styles.btnSolid} ${block ? styles.btnBlock : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => { if (open) close(false); else { setOpen(true); focusItem(0); } }}
      >
        <CalendarIcon />
        {flash ?? cal.label}
        {flash ? null : <Chevron />}
      </button>
      {open ? (
        <div className={styles.menu} style={block ? { position: "static", width: "100%", marginTop: 8 } : undefined}>
          <div id={menuId} role="menu" aria-label={`Add ${cal.eventTitle} to a calendar`} aria-describedby={noteId}>
            <a role="menuitem" tabIndex={-1} className={styles.menuItem} href={cal.googleHref} target="_blank" rel="noopener noreferrer"
              onClick={() => done(cal.flash.google, cal.flash.googleSay)}>
              <span>{cal.items[0].label}</span><span>{cal.items[0].sub}</span>
            </a>
            <a role="menuitem" tabIndex={-1} className={styles.menuItem} href={icsHref} download={cal.subscribe ? undefined : cal.icsFile}
              onClick={() => done(cal.flash.ics, cal.flash.icsSay)}>
              <span>{cal.items[1].label}</span><span>{cal.items[1].sub}</span>
            </a>
            <button role="menuitem" tabIndex={-1} type="button" className={styles.menuItem} onClick={copy}>
              <span>{cal.items[2].label}</span><span>{cal.items[2].sub}</span>
            </button>
          </div>
          <p id={noteId} className={styles.menuNote}>{cal.note}</p>
        </div>
      ) : null}
    </div>
  );
}

/** See all N dates: a modal list in date order. Focus starts on Close; Escape closes. */
export function AllDates({ model, dates, off, onClose }: { model: M4Model; dates?: OpenDate; off?: M4TimelineProps["offTheLine"]; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // The keyboard goes back to what opened the list, unless a date's card has taken it.
  const openerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    openerRef.current ??= document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      requestAnimationFrame(() => {
        const at = document.activeElement;
        if ((at && at !== document.body) || document.querySelector("[data-m4-card], [data-timeline-sheet]")) return;
        const opener = openerRef.current;
        // "Removed dates" goes once the last of them is put back; the count is always there.
        const back = opener?.isConnected && opener.offsetParent !== null ? opener : document.querySelector<HTMLElement>("[data-m4-count]");
        back?.focus({ preventScroll: true });
      });
    };
  }, []);
  const rowsPerCol = Math.ceil(model.marks.length / 2);
  const heading = model.marks.length > 0 ? `All ${model.marks.length} ${model.marks.length === 1 ? model.noun.one : model.noun.many}` : "All dates";
  // Opening a date closes the list: one thing at a time, and the card belongs to the line.
  // A photo stands over the list instead, and gives the keyboard back to it.
  const opening = dates && (dates.photosOnly ? dates : { ...dates, open: (id: string) => { onClose(); dates.open(id); } });
  const shots = model.marks.some((m) => m.photo);

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    if (e.key !== "Tab") return;
    if (!dates) { e.preventDefault(); (document.activeElement === closeRef.current ? listRef.current : closeRef.current)?.focus(); return; }
    const stops = [...(boxRef.current?.querySelectorAll<HTMLElement>("button, ol[tabindex]") ?? [])];
    if (document.activeElement !== (e.shiftKey ? stops[0] : stops.at(-1))) return;
    e.preventDefault();
    (e.shiftKey ? stops.at(-1) : stops[0])?.focus();
  };

  const list = (
    <ol ref={listRef} tabIndex={dates && !dates.photosOnly ? undefined : 0} aria-label={`${heading}, in order`} className={`${styles.allList} ${shots ? photoStyles.allShots : ""}`} style={{ gridTemplateRows: `repeat(${rowsPerCol}, 52px)` }}>
      {model.marks.map((m) => {
        const status = m.state === "done" ? model.doneWord : m.state === "passed" ? (m.forYou ? "Deadline passed" : "Passed") : m.isNext ? (m.state === "today" ? "Today" : "Next") : m.isFinal ? "Final" : m.forYou ? model.fyWord : m.key ? "Key date" : "";
        const settled = m.state === "done" || m.state === "passed";
        return (
          <li key={m.id} className={styles.allRow}>
            {opening && openerOf(opening, m.photo) ? <RowButton id={m.id} sr={m.sr} dates={opening} photo={m.photo} /> : <span className={styles.sr}>{status ? `${status}: ` : ""}{m.title}, {m.dateLong}.</span>}
            <span aria-hidden="true" className={styles.allDate}>{m.dateLong.split(" ").slice(0, 1).join("").slice(0, 3)} {m.dateShort}</span>
            <span aria-hidden="true" className={styles.allTitle} style={{ fontWeight: m.isNext || m.isFinal || (m.forYou && !settled) || (m.key && !settled) ? 600 : 400, color: settled ? "var(--m4-ink-2)" : "var(--m4-ink)" }}>{m.title}{dates?.privateIds.has(m.id) ? <PrivateMark /> : null}</span>
            <span aria-hidden="true" className={styles.allStatus} style={{ color: settled ? "var(--m4-ink-3)" : m.isNext ? "var(--m4-accent)" : "var(--m4-ink)" }}>{status}</span>
            {m.photo ? <Print id={m.id} photo={m.photo} className={photoStyles.allShot} /> : null}
          </li>
        );
      })}
    </ol>
  );

  return (
    <>
      <div className={styles.scrim} aria-hidden="true" onPointerDown={onClose} />
      <div ref={boxRef} role="dialog" aria-modal="true" aria-labelledby="m4-all-h" className={styles.dialog} onKeyDown={onKeyDown}>
        <div className={styles.dialogHead}>
          <h2 id="m4-all-h">{heading}</h2>
          <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6L6 18" /></svg>
          </button>
        </div>
        {dates && opening ? (
          <div className={styles.allScroll}>
            {model.marks.length > 0 ? list : null}
            {off && off.undated.length > 0 ? (
              <section className={styles.offLine} aria-labelledby="m4-undated-h">
                <h3 id="m4-undated-h" className={styles.label}>{CARD_COPY.undatedHeading}</h3>
                <ul>
                  {off.undated.map((date) => (
                    <li key={date.id} className={styles.offRow}>
                      <RowButton id={date.id} sr={`${date.title}, no day yet.`} dates={opening} />
                      <span aria-hidden="true">{date.title}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {off && off.removed.length > 0 ? (
              <section className={styles.offLine} aria-labelledby="m4-removed-h">
                <h3 id="m4-removed-h" className={styles.label}>{CARD_COPY.removedHeading}</h3>
                <ul>
                  {off.removed.map((date) => (
                    <li key={date.id} className={styles.offRow}>
                      <span>{date.title}{date.date ? <small>{fDMY(parseDay(date.date))}</small> : null}</span>
                      {off.onPutBack ? (
                        <button type="button" className={`${styles.btnOutline} ${styles.putBack}`} aria-label={`${CARD_COPY.putBack}: ${date.title}`} onClick={() => { off.onPutBack?.(date.id); closeRef.current?.focus(); }}>{CARD_COPY.putBack}</button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        ) : list}
      </div>
    </>
  );
}

/** The count as drawn: counting into place on arrival, without moving the words beside it. */
export function BigNumber({ text, shown }: { text: string; shown: number | null }) {
  if (shown === null || String(shown) === text) return <>{text}</>;
  return (
    <span className={styles.countIn}>
      <span className={styles.countInGhost}>{text}</span>
      <span className={styles.countInLive}>{shown}</span>
    </span>
  );
}

/**
 * Before the day is said: the plan's name steps back and the question leads.
 * One copy for every width, so there is one field, one label and one focus.
 * On a laptop it fills the same space as the count, so the line stays put.
 */
export function Ask({ model, announce, children }: { model: M4Model; announce: (msg: string) => void; children: ReactNode }) {
  return (
    <div className={`${styles.top} ${styles.ask}`}>
      <div className={styles.hero}>
        <p className={styles.label}>{model.eyebrow}</p>
        <h1 className={`${styles.askName} ${model.title.length > 22 ? styles.askNameLong : ""}`}>{model.title}</h1>
        {children}
      </div>
      <div className={styles.askPanel}><Panel model={model} announce={announce} /></div>
    </div>
  );
}

export function Panel({ model, announce, icsHref }: { model: M4Model; announce: (msg: string) => void; icsHref?: string | null }) {
  const p = model.panel;
  const hid = useId();
  return (
    <section aria-labelledby={hid} className={styles.panel}>
      <h2 id={hid} className={styles.label}>{p.label}</h2>
      <p className={styles.panelDate}>{p.date}</p>
      {p.time ? <p className={styles.panelTime}>{p.time}</p> : null}
      {p.place ? (
        <p className={`${styles.panelPlace} ${p.time ? "" : styles.panelPlaceSolo}`}>
          {p.mapsHref ? <a className={styles.link} href={p.mapsHref} target="_blank" rel="noopener noreferrer">{p.place}</a> : p.place}
        </p>
      ) : null}
      <div className={styles.panelFoot}>
        {p.showProgress ? <Progress model={model} /> : null}
        <div className={styles.actions}>
          {p.showCal && model.calendar ? <CalendarMenu model={model} announce={announce} icsHref={icsHref} /> : null}
          {p.showDirSolid && p.mapsHref ? <a className={styles.btnSolid} href={p.mapsHref} target="_blank" rel="noopener noreferrer"><PinIcon />Get directions</a> : null}
          {p.showDirOutline && p.mapsHref ? <a className={`${styles.btnOutline} ${styles.btnTall}`} href={p.mapsHref} target="_blank" rel="noopener noreferrer"><PinIcon />Directions</a> : null}
        </div>
      </div>
    </section>
  );
}

export function Progress({ model }: { model: M4Model }) {
  return (
    <div>
      <p aria-hidden="true" className={styles.progressText}>{model.progress.text}</p>
      <div role="progressbar" aria-label={model.progress.label} aria-valuemin={0} aria-valuemax={model.counts.total} aria-valuenow={model.counts.done} aria-valuetext={model.progress.text} className={styles.bar}>
        <span className={styles.barFill} style={{ width: `${model.progress.percent}%` }} />
      </div>
    </div>
  );
}

export function Band({ model, onSeeAll, dates }: { model: M4Model; onSeeAll: () => void; dates?: OpenDate }) {
  const b = model.band;
  const hid = useId();
  const shots = b.kind === "rows" && b.rows.some((r) => r.photo);
  if (b.kind === "none") return <div />;
  if (b.kind === "rows" || b.kind === "doneLine") {
    return (
      <section aria-labelledby={hid}>
        <div className={styles.bandHead}>
          <h2 id={hid} className={styles.label}>{b.heading}</h2>
          <div style={{ display: "flex", alignItems: "center", gap: 16, minWidth: 0 }}>
            {b.meta ? <p className={styles.meta}>{b.meta}</p> : null}
            {model.many && !model.after ? (
              <button type="button" className={`${styles.textButton} ${styles.link}`} onClick={onSeeAll} aria-haspopup="dialog">See all {model.marks.length} {model.noun.many}</button>
            ) : null}
          </div>
        </div>
        {b.kind === "rows" ? (
          <ul className={styles.rows}>
            {b.rows.map((r) => (
              <li key={r.id} className={styles.row}>
                {dates && openerOf(dates, r.photo) ? <RowButton id={r.id} sr={r.sr} dates={dates} photo={r.photo} /> : <span className={styles.sr}>{r.sr}</span>}
                <span aria-hidden="true" className={styles.rowNum}><span>{r.num}</span><span>{r.unit}</span></span>
                <span aria-hidden="true" style={{ minWidth: 0 }}>
                  <span className={styles.rowTitleLine}>
                    <span className={`${styles.rowTitle} ${r.isNext || r.forYou ? styles.rowStrong : ""}`}>{r.title}</span>
                    {r.isNext ? <span className={styles.tagNext}>Next</span> : null}
                    {r.forYou ? <span className={styles.tagFy}>{model.fyWord}</span> : null}
                    {dates?.privateIds.has(r.id) ? <PrivateMark /> : null}
                  </span>
                  {r.detail || r.note ? (
                    <span className={styles.rowNote} style={r.forYou ? { color: "var(--m4-ink)" } : undefined}>{[r.detail, r.note].filter(Boolean).join(" · ")}</span>
                  ) : null}
                </span>
                <span aria-hidden="true" className={`${styles.rowDate} ${shots ? photoStyles.rowEnd : ""}`}>
                  {r.date}
                  {shots ? <span className={photoStyles.rowShot}>{r.photo ? <Print id={r.id} photo={r.photo} /> : null}</span> : null}
                  {dates && !dates.photosOnly ? <GoIcon className={styles.go} /> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.bandLine}>{b.line}</p>
        )}
      </section>
    );
  }
  if (b.kind === "plan") {
    return (
      <section aria-labelledby={hid}>
        <h2 id={hid} className={styles.label}>{b.heading}</h2>
        {b.plan.length ? (
          <ul className={styles.plan}>
            {b.plan.map((item) => (
              <li key={item.time}><span className={styles.sr}>{item.time}: {item.what}.</span><span aria-hidden="true" className={styles.planTime}>{item.time}</span><span aria-hidden="true" className={styles.planWhat}>{item.what}</span></li>
            ))}
          </ul>
        ) : null}
        {b.dayNote ? <p className={styles.dayNote}>{b.dayNote}</p> : !b.plan.length ? <p className={styles.bandLine}>{model.viewer === "owner" ? "Open the date on the line to add the start time." : "Details for the day will appear here."}</p> : null}
      </section>
    );
  }
  return (
    <section aria-labelledby={hid}>
      <h2 id={hid} className={styles.label}>{b.heading}</h2>
      <p className={styles.noteText}>{b.text}</p>
    </section>
  );
}

export function OwnerColumn({ model, off, onSeeAll }: { model: M4Model; off?: M4TimelineProps["offTheLine"]; onSeeAll?: () => void }) {
  const o = model.owner;
  const hid = useId();
  return (
    <section aria-labelledby={hid}>
      <h2 id={hid} className={styles.label}>{o.heading}</h2>
      <p className={styles.ownerCount}>
        {o.followers !== null ? <span>{o.followers}</span> : null}
        <span>{o.followersText}</span>
      </p>
      <p className={styles.ownerLine1}>{o.line1}</p>
      {o.line2 ? <p className={styles.ownerLine2}>{o.line2}</p> : null}
      {o.notes.length ? <ul className={styles.ownerNotes}>{o.notes.map((n) => <li key={n}>{n}</li>)}</ul> : null}
      {off && onSeeAll && off.undated.length + off.removed.length > 0 ? (
        <button type="button" className={`${styles.textButton} ${styles.link} ${styles.ownerOff}`} onClick={onSeeAll} aria-haspopup="dialog">
          {off.undated.length === 0 ? CARD_COPY.removedHeading : off.removed.length === 0 ? "Dates with no day yet" : "Dates not on the line"}
        </button>
      ) : null}
    </section>
  );
}

/** Next year's timeline, once this one has ended (Master 4's renew state). */
export function Renew({ model, stack }: { model: M4Model; stack?: boolean }) {
  const r = model.renew;
  if (!r) return null;
  return (
    <section aria-labelledby="m4-renew-h" className={stack ? styles.stackSectionRule : styles.renew}>
      <h2 id="m4-renew-h" className={styles.label}>Next year</h2>
      <p className={stack ? styles.renewTitleStack : styles.renewTitle}><a className={styles.link} href={r.href} target="_blank" rel="noopener noreferrer">{r.title}</a></p>
      <p className={styles.sideSmall}>{r.note}</p>
    </section>
  );
}

export function GuestColumn({ model, announce, stack, follow, privatePreview, dates, prints = true }: { dates?: OpenDate; model: M4Model; announce: (msg: string) => void; stack?: boolean; /** Looking back at the photos. Off where the page already shows them. */ prints?: boolean; follow?: ReactNode; privatePreview?: boolean }) {
  const emailId = useId();
  if (model.gettingThere) {
    const g = model.gettingThere;
    return (
      <section aria-labelledby={`${emailId}-h`}>
        <h2 id={`${emailId}-h`} className={styles.label}>Getting there</h2>
        <p className={`${styles.sideText} ${styles.sideStrong}`}>{model.panel.mapsHref ? <a className={styles.link} href={model.panel.mapsHref} target="_blank" rel="noopener noreferrer">{g.placeName}</a> : g.placeName}</p>
        {g.addressLine ? <p className={styles.sideQuiet}>{g.addressLine}</p> : null}
        {g.travelNote ? <p className={styles.sideSmall}>{g.travelNote}</p> : null}
      </section>
    );
  }
  if (model.after) {
    return (
      <>
        {/* On a phone the list above already holds them. */}
        {prints && !stack && model.marks.some((m) => m.photo) ? (
          <section aria-labelledby={`${emailId}-h`}>
            <h2 id={`${emailId}-h`} className={styles.label}>Looking back</h2>
            <Prints marks={model.marks} label="Photos" onOpen={dates?.open} />
          </section>
        ) : null}
        <Renew model={model} stack={stack} />
      </>
    );
  }
  if (model.lastDays) return <div />;
  if (privatePreview) {
    return (
      <section aria-labelledby={`${emailId}-h`}>
        <h2 id={`${emailId}-h`} className={styles.label}>Email updates</h2>
        <p className={styles.sideText}>Once you share this timeline, {model.variant === "wedding" ? "guests" : model.variant === "school" ? "parents" : "people"} can sign up for email updates on the shared page. This preview has no signup.</p>
      </section>
    );
  }
  return (
    <section aria-labelledby={`${emailId}-h`}>
      <h2 id={`${emailId}-h`} className={styles.label}>{model.follow.heading}</h2>
      <p className={styles.pitch}>{model.follow.pitch}</p>
      {follow ? (
        <>
          {follow}
          {model.follow.nextEmail ? <p className={styles.sideSmall}>{model.follow.nextEmail}</p> : null}
        </>
      ) : <>
      <label htmlFor={emailId} className={styles.fieldLabel}>Email address</label>
      <form
        className={styles.field}
        style={stack ? { height: 52 } : undefined}
        onSubmit={(e) => { e.preventDefault(); announce("This is a preview. Guests sign up here on the shared page."); }}
      >
        <input id={emailId} type="email" autoComplete="off" placeholder="you@example.com" aria-describedby={`${emailId}-help`} style={stack ? { fontSize: 16 } : undefined} />
        <button type="submit" className={styles.fieldBtn}>Email me updates</button>
      </form>
      <p id={`${emailId}-help`} className={styles.help}>Emails come from Signal. Unsubscribe in one click. <a className={styles.link} href="https://signalstudio.ie/privacy" target="_blank" rel="noopener noreferrer">Privacy</a></p>
      {model.follow.nextEmail ? <p className={styles.sideSmall}>{model.follow.nextEmail}</p> : null}
      </>}
    </section>
  );
}

/** One for each layout; only the one on screen can be reached. */
export function AddButton({ className, onAdd }: { className: string; onAdd: () => void }) {
  return (
    <button type="button" className={`${styles.btnOutline} ${className}`} onClick={onAdd} aria-haspopup="dialog" data-m4-opens="add">
      <PlusIcon /><span>{CARD_COPY.add}</span>
    </button>
  );
}

