"use client";

/**
 * Signal Timeline · Master 4, the page.
 *
 * One component for the owner's view and the guest's view of the same plan
 * (Master 4's "The couple's view · try Preview as a guest"). Laptop widths get
 * the stage: hero and panel, the rail, then the band the date calls for.
 * Narrow content areas and phones get Master 4's single column.
 *
 * All words and counts come from `buildM4Model`; this file is layout,
 * the calendar menu, the phone folds and the All dates dialog.
 */

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { buildM4Model, phoneRows, type M4Model, type M4Options } from "./m4-model";
import { M4Rail, MarkDot, arrivalKey, sayKey } from "./m4-rail";
import { useCountIn } from "./use-count-in";
import styles from "./m4.module.css";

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
  /** Where "Made with signal." goes (the shared page); plain text otherwise. */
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
}>;

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17" /><path d="M8 3v4" /><path d="M16 3v4" />
    </svg>
  );
}
function PinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" /><circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}
function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3z" /><path d="M14 7l3 3" />
    </svg>
  );
}
function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}
function Chevron() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ marginLeft: 2, opacity: 0.7 }}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/** Add to my calendar: Google, a calendar file, or copy. Menu keys per Master 4. */
function CalendarMenu({ model, block, announce, icsHref: fileHref }: { model: M4Model; block?: boolean; announce: (msg: string) => void; icsHref?: string | null }) {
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
        className={`${styles.btnSolid} ${block ? styles.btnBlock : ""}`}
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
function AllDates({ model, onClose }: { model: M4Model; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => { closeRef.current?.focus(); }, []);
  const rowsPerCol = Math.ceil(model.marks.length / 2);
  return (
    <>
      <div className={styles.scrim} aria-hidden="true" onPointerDown={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="m4-all-h"
        className={styles.dialog}
        onKeyDown={(e) => {
          if (e.key === "Escape") { e.preventDefault(); onClose(); }
          if (e.key === "Tab") { e.preventDefault(); (document.activeElement === closeRef.current ? listRef.current : closeRef.current)?.focus(); }
        }}
      >
        <div className={styles.dialogHead}>
          <h2 id="m4-all-h">All {model.marks.length} {model.noun.many}</h2>
          <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6L6 18" /></svg>
          </button>
        </div>
        <ol ref={listRef} tabIndex={0} aria-label={`All ${model.marks.length} ${model.noun.many}, in order`} className={styles.allList} style={{ gridTemplateRows: `repeat(${rowsPerCol}, 52px)` }}>
          {model.marks.map((m) => {
            const status = m.state === "done" ? model.doneWord : m.state === "passed" ? (m.forYou ? "Deadline passed" : "Passed") : m.isNext ? (m.state === "today" ? "Today" : "Next") : m.isFinal ? "Final" : m.forYou ? model.fyWord : m.key ? "Key date" : "";
            const settled = m.state === "done" || m.state === "passed";
            return (
              <li key={m.id} className={styles.allRow}>
                <span className={styles.sr}>{status ? `${status}: ` : ""}{m.title}, {m.dateLong}.</span>
                <span aria-hidden="true" className={styles.allDate}>{m.dateLong.split(" ").slice(0, 1).join("").slice(0, 3)} {m.dateShort}</span>
                <span aria-hidden="true" className={styles.allTitle} style={{ fontWeight: m.isNext || m.isFinal || (m.forYou && !settled) || (m.key && !settled) ? 600 : 400, color: settled ? "var(--m4-ink-2)" : "var(--m4-ink)" }}>{m.title}</span>
                <span aria-hidden="true" className={styles.allStatus} style={{ color: settled ? "var(--m4-ink-3)" : m.isNext ? "var(--m4-accent)" : "var(--m4-ink)" }}>{status}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}

/** The count as drawn: counting into place on arrival, without moving the words beside it. */
function BigNumber({ text, shown }: { text: string; shown: number | null }) {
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
function Ask({ model, announce, children }: { model: M4Model; announce: (msg: string) => void; children: ReactNode }) {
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

function Hero({ model, stack, action, arrival }: { model: M4Model; stack?: boolean; action?: ReactNode; arrival?: boolean }) {
  const h = model.hero;
  const shown = useCountIn(!h.isWord && /^\d+$/.test(h.big) ? Number(h.big) : null, Boolean(arrival));
  if (stack) {
    return (
      <div className={styles.stackHero}>
        <p className={styles.label}>{model.eyebrow}</p>
        <h1 className={`${styles.h1Stack} ${model.title.length > 22 ? styles.h1StackLong : ""}`}>{model.title}</h1>
        <p className={styles.countStack} tabIndex={-1} data-m4-count="">
          <span className={styles.sr}>{h.sr}</span>
          <span aria-hidden="true" className={`${styles.bigStack} ${h.isWord ? styles.bigStackWord : ""}`}><BigNumber text={h.big} shown={shown} /></span>
          <span aria-hidden="true" className={styles.unitsStack}><span>{h.unit1}</span><span>{h.unit2}</span></span>
          {action}
        </p>
        <p className={styles.heroDate}>{h.heroDate}</p>
        {model.heroPlace && model.panel.place ? (
          <p className={styles.heroPlace}>{model.panel.mapsHref ? <a className={styles.link} href={model.panel.mapsHref} target="_blank" rel="noopener noreferrer">{model.panel.place}</a> : model.panel.place}</p>
        ) : null}
      </div>
    );
  }
  // Names measured to fit: shrink from 64px, wrap at 40px, never clip.
  const len = model.title.length;
  const size = len <= 16 ? 64 : len <= 22 ? 56 : len <= 28 ? 48 : 40;
  const wrap = len > 28;
  return (
    <div className={styles.hero}>
      <p className={styles.label}>{model.eyebrow}</p>
      <h1 className={`${styles.h1} ${wrap ? styles.h1Wrap : ""}`} style={wrap ? undefined : { fontSize: size }}>{model.title}</h1>
      <p className={styles.count} tabIndex={-1} data-m4-count="">
        <span className={styles.sr}>{h.sr}</span>
        <span aria-hidden="true" className={`${styles.big} ${h.isWord ? styles.bigWord : ""}`}><BigNumber text={h.big} shown={shown} /></span>
        <span aria-hidden="true" className={styles.units}><span>{h.unit1}</span><span>{h.unit2}</span></span>
        {action}
      </p>
    </div>
  );
}

function Panel({ model, announce, icsHref }: { model: M4Model; announce: (msg: string) => void; icsHref?: string | null }) {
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

function Progress({ model }: { model: M4Model }) {
  return (
    <div>
      <p aria-hidden="true" className={styles.progressText}>{model.progress.text}</p>
      <div role="progressbar" aria-label={model.progress.label} aria-valuemin={0} aria-valuemax={model.counts.total} aria-valuenow={model.counts.done} aria-valuetext={model.progress.text} className={styles.bar}>
        <span className={styles.barFill} style={{ width: `${model.progress.percent}%` }} />
      </div>
    </div>
  );
}

function Band({ model, onSeeAll }: { model: M4Model; onSeeAll: () => void }) {
  const b = model.band;
  const hid = useId();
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
                <span className={styles.sr}>{r.sr}</span>
                <span aria-hidden="true" className={styles.rowNum}><span>{r.num}</span><span>{r.unit}</span></span>
                <span aria-hidden="true" style={{ minWidth: 0 }}>
                  <span className={styles.rowTitleLine}>
                    <span className={`${styles.rowTitle} ${r.isNext || r.forYou ? styles.rowStrong : ""}`}>{r.title}</span>
                    {r.isNext ? <span className={styles.tagNext}>Next</span> : null}
                    {r.forYou ? <span className={styles.tagFy}>{model.fyWord}</span> : null}
                  </span>
                  {r.detail || r.note ? (
                    <span className={styles.rowNote} style={r.forYou ? { color: "var(--m4-ink)" } : undefined}>{[r.detail, r.note].filter(Boolean).join(" · ")}</span>
                  ) : null}
                </span>
                <span aria-hidden="true" className={styles.rowDate}>{r.date}</span>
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
        {b.dayNote ? <p className={styles.dayNote}>{b.dayNote}</p> : !b.plan.length ? <p className={styles.bandLine}>{model.viewer === "owner" ? "Add the start time and a note for the day in Edit." : "Details for the day will appear here."}</p> : null}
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

function OwnerColumn({ model }: { model: M4Model }) {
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
    </section>
  );
}

/** Next year's timeline, once this one has ended (Master 4's renew state). */
function Renew({ model, stack }: { model: M4Model; stack?: boolean }) {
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

function GuestColumn({ model, announce, stack, follow, privatePreview }: { model: M4Model; announce: (msg: string) => void; stack?: boolean; follow?: ReactNode; privatePreview?: boolean }) {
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
        <section aria-labelledby={`${emailId}-h`}>
          <h2 id={`${emailId}-h`} className={styles.label}>{model.noun.many}</h2>
          <p className={styles.sideText}>{model.completeLine}</p>
        </section>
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

/** Master 4's header mark for the shared page: "timeline." */
export function M4Brand() {
  return <span className={styles.brand}>timeline<span>.</span></span>;
}

function Footer({ model, stack, href }: { model: M4Model; stack?: boolean; href?: string | null }) {
  const updated = model.updated && !(model.band.kind === "rows" || model.band.kind === "doneLine") ? model.updated : null;
  const inner = <>Made with <span className={styles.wordmark}>signal<span>.</span></span></>;
  const mark = href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "baseline", gap: 5 }}>{inner}</a>
  ) : (
    <span style={{ display: "inline-flex", alignItems: "baseline", gap: 5 }}>{inner}</span>
  );
  if (stack) return <footer className={styles.footerStack}><p style={{ margin: 0 }}>{mark}</p></footer>;
  return (
    <footer className={styles.footer}>
      <p>{model.viewer === "owner" ? <span>Guests see the dates on this page. Your tasks and notes stay private.</span> : null}</p>
      <p>{updated ? <><span>{updated}</span><span aria-hidden="true">·</span></> : null}{mark}</p>
    </footer>
  );
}

function StackList({ model, arrival, keyed, fresh }: { model: M4Model; arrival?: boolean; keyed?: boolean; fresh?: readonly string[] }) {
  const [showDone, setShowDone] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const rows = phoneRows(model, showDone, showMore);
  const listId = useId();
  const settledRow = (i: number) => {
    const r = rows[i];
    if (!r) return false;
    return r.kind === "done" || (r.kind === "row" && (r.mark.state === "done" || r.mark.state === "passed"));
  };
  return (
    <section aria-labelledby="m4-vl-h" style={{ marginTop: 36 }}>
      <div className={styles.vlistHead}>
        <h2 id="m4-vl-h" className={styles.label}>{model.listHeading}</h2>
        {model.updated ? <p className={styles.meta}>{model.updated}</p> : null}
      </div>
      {rows.length === 0 ? <p className={styles.bandLine}>{model.viewer === "owner" ? "Dates you add will appear here." : "Dates will appear here."}</p> : null}
      <ol id={listId} className={styles.vlist}>
        {rows.map((r, i) => {
          const done = settledRow(i);
          const nextDone = settledRow(i + 1);
          return (
            <li key={r.kind === "row" ? (keyed ? arrivalKey(model.marks, r.mark.index) : r.mark.id) : `${r.kind}-${i}`} className={`${styles.vrow} ${r.kind !== "row" ? "" : arrival && r.mark.isFinal ? styles.vrowIn : fresh?.includes(sayKey(r.mark)) ? styles.vrowAdd : ""}`}>
              <span aria-hidden="true" className={styles.vdate}>{r.kind === "row" ? r.mark.dateShort : ""}</span>
              <span aria-hidden="true" className={styles.vmark}>
                {i > 0 ? <span className={`${styles.vline} ${done ? styles.vlineDone : ""}`} style={{ top: 0, height: 22 }} /> : null}
                {i < rows.length - 1 ? <span className={`${styles.vline} ${nextDone ? styles.vlineDone : ""}`} style={{ top: 22, bottom: 0 }} /> : null}
                <span className={styles.vdot}>
                  {r.kind === "row" ? <MarkDot mark={r.mark} after={model.after} /> : r.kind === "done" ? <span className={styles.dotDone}><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span> : <span className={styles.dotMore} />}
                </span>
              </span>
              <span className={styles.vbody}>
                {r.kind === "done" ? (
                  <span className={styles.vgroup}>
                    <span>{r.text}</span>
                    <button type="button" className={`${styles.vtoggle} ${styles.link}`} aria-expanded={showDone} aria-controls={listId} onClick={() => setShowDone(!showDone)}>
                      {showDone ? "Hide" : "Show"}<span className={styles.sr}> the {r.count} already done</span>
                    </button>
                  </span>
                ) : r.kind === "more" ? (
                  <span className={styles.vgroup}>
                    <button type="button" className={`${styles.vtoggle} ${styles.link}`} aria-expanded={false} aria-controls={listId} onClick={() => setShowMore(true)}>{r.text}</button>
                  </span>
                ) : (
                  <>
                    <span className={styles.sr}>{r.mark.sr}</span>
                    <span aria-hidden="true" className={styles.vtitleLine}>
                      <span className={styles.vtitle} style={{ fontWeight: r.mark.isNext || r.mark.isFinal || (r.mark.forYou && !done) ? 600 : 400, color: done && !r.mark.isFinal ? "var(--m4-ink-2)" : "var(--m4-ink)" }}>{r.mark.title}</span>
                      {r.mark.isNext ? <span className={styles.tagNext}>{r.mark.state === "today" ? "Today" : "Next"}</span> : null}
                      {r.mark.forYou && !done ? <span className={styles.tagFy}>{model.fyWord}</span> : null}
                    </span>
                    {r.sub ? <span aria-hidden="true" className={styles.vsub} style={r.mark.forYou && !done ? { color: "var(--m4-ink)" } : undefined}>{r.sub}</span> : null}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Stack({ model, announce, icsHref, follow, footerHref, privatePreview, action, suggestions, arrival, keyed, fresh }: { model: M4Model; announce: (msg: string) => void; icsHref?: string | null; follow?: ReactNode; footerHref?: string | null; privatePreview?: boolean; action?: ReactNode; suggestions?: ReactNode; arrival?: boolean; keyed?: boolean; fresh?: readonly string[] }) {
  const owner = model.viewer === "owner";
  const showPlanFirst = model.lastDays && !model.after;
  return (
    <div className={styles.stack}>
      <Hero model={model} stack action={action} arrival={arrival} />
      {suggestions}
      {showPlanFirst ? (
        <section className={styles.card} aria-label="On the day">
          <Band model={model} onSeeAll={() => undefined} />
          {model.gettingThere ? (
            <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--m4-line)" }}>
              <p className={styles.sideStrong} style={{ margin: 0, fontSize: 16, lineHeight: "24px" }}>{model.gettingThere.placeName}</p>
              {model.gettingThere.addressLine ? <p className={styles.sideQuiet}>{model.gettingThere.addressLine}</p> : null}
              {model.gettingThere.travelNote ? <p className={styles.sideSmall}>{model.gettingThere.travelNote}</p> : null}
            </div>
          ) : null}
          {model.panel.showDirSolid && model.panel.mapsHref ? <a className={`${styles.btnSolid} ${styles.btnBlock}`} href={model.panel.mapsHref} target="_blank" rel="noopener noreferrer"><PinIcon />Get directions</a> : null}
          {model.panel.showCal && model.calendar ? <div style={{ marginTop: 20 }}><CalendarMenu model={model} block announce={announce} icsHref={icsHref} /></div> : null}
        </section>
      ) : null}
      <StackList model={model} arrival={arrival} keyed={keyed} fresh={fresh} />
      {!model.after && !model.lastDays && model.counts.total > 0 ? (
        <section className={styles.card} aria-label="Add the date to your calendar">
          <Progress model={model} />
          {model.panel.showCal && model.calendar ? <div style={{ marginTop: 20 }}><CalendarMenu model={model} block announce={announce} icsHref={icsHref} /></div> : null}
        </section>
      ) : null}
      {model.forYou.length > 0 && !model.after && !model.lastDays ? (
        <section aria-labelledby="m4-fy-h" className={styles.stackSection}>
          <h2 id="m4-fy-h" className={styles.label}>{model.fyWord}</h2>
          <ul style={{ margin: "12px 0 0", padding: 0, listStyle: "none" }}>
            {model.forYou.map((f) => (
              <li key={f.id} className={styles.fyRow}>
                <span className={styles.sr}>{f.sr}</span>
                <span aria-hidden="true" className={styles.fyNum}><span>{f.num}</span><span>{f.unit}</span></span>
                <span style={{ minWidth: 0 }}>
                  <span aria-hidden="true" style={{ display: "block", fontSize: 16, lineHeight: "22px", fontWeight: 600 }}>{f.title}</span>
                  <span aria-hidden="true" style={{ display: "block", marginTop: 2, fontSize: 14, lineHeight: "20px", color: "var(--m4-ink-3)" }}>{[f.dateLong, f.detail].filter(Boolean).join(" · ")}</span>
                  {f.note ? <span aria-hidden="true" style={{ display: "block", marginTop: 6, fontSize: 15, lineHeight: "22px" }}>{f.note}</span> : null}
                  {f.remind ? <span style={{ display: "block", marginTop: 8, fontSize: 14, lineHeight: "20px", color: "var(--m4-ink-2)" }}>{f.remind}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {model.openAfter && model.panel.showDirSolid && model.panel.mapsHref ? (
        <div style={{ marginTop: 24 }}><a className={`${styles.btnSolid} ${styles.btnBlock}`} href={model.panel.mapsHref} target="_blank" rel="noopener noreferrer"><PinIcon />Get directions</a></div>
      ) : null}
      {model.after && model.band.kind === "note" ? (
        <section className={styles.stackSection}><Band model={model} onSeeAll={() => undefined} /></section>
      ) : null}
      <div className={styles.stackSectionRule}>{owner ? <OwnerColumn model={model} /> : <GuestColumn model={model} announce={announce} stack follow={follow} privatePreview={privatePreview} />}</div>
      <Footer model={model} stack href={footerHref} />
    </div>
  );
}

export function M4Timeline({ dto, options, viewSwitch, editHref, shareControl, renderFollow, icsHref, footerHref, startInPreview, previewNote, onEdit, privatePreview, firstDate, heroAction, suggestions, arrival, saidHere, fresh }: M4TimelineProps) {
  const ownerProp = options.viewer === "owner";
  const [preview, setPreview] = useState(Boolean(startInPreview));
  const [allOpen, setAllOpen] = useState(false);
  const [live, setLive] = useState("");
  const previewButtonRef = useRef<HTMLButtonElement>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const viewer = ownerProp && !preview ? "owner" : "guest";
  const model = useMemo(() => {
    const built = buildM4Model(dto, { ...options, viewer });
    // A private preview adds nothing to anyone's calendar: it is not published.
    return privatePreview ? { ...built, calendar: null } : built;
  }, [dto, options, viewer, privatePreview]);
  const announce = (msg: string) => setLive((prev) => (prev === msg ? `${msg} ` : msg));
  const isOwner = viewer === "owner";
  // Owner only. Preview as a guest shows none of it, and nothing arrives for guests.
  const first = isOwner && model.empty ? firstDate : undefined;
  const action = isOwner && model.empty ? heroAction : undefined;
  const more = isOwner ? suggestions : undefined;
  const arrive = isOwner && Boolean(arrival);
  // Keys are not motion, so they hold through the guest preview and nothing remounts on the way back.
  const keyed = Boolean(saidHere);
  const freshKeys = isOwner ? fresh : undefined;

  const startPreview = () => {
    setPreview(true);
    announce("Previewing the page as a guest sees it.");
    requestAnimationFrame(() => backButtonRef.current?.focus());
  };
  const endPreview = () => {
    setPreview(false);
    announce("Back to your view.");
    requestAnimationFrame(() => previewButtonRef.current?.focus());
  };

  return (
    <div className={styles.m4} data-m4="" data-viewer={viewer}>
      <div className={styles.sr} role="status" aria-live="polite">{live}</div>
      <header className={styles.header}>
        <div className={styles.headerLeft}>{viewSwitch}</div>
        <div className={styles.headerRight}>
          {ownerProp && preview ? (
            <button ref={backButtonRef} type="button" className={styles.btnGhost} onClick={endPreview}>Back to your view</button>
          ) : null}
          {ownerProp && !preview ? (
            <button ref={previewButtonRef} type="button" className={styles.btnGhost} onClick={startPreview}>
              <EyeIcon /><span>Preview<span className={styles.long}> as a guest</span></span>
            </button>
          ) : null}
          {isOwner && onEdit ? (
            <button type="button" onClick={onEdit} className={styles.btnOutline}><PencilIcon /><span>Edit<span className={styles.long}> timeline</span></span></button>
          ) : isOwner && editHref ? (
            <a href={editHref} className={styles.btnOutline}><PencilIcon /><span>Edit<span className={styles.long}> timeline</span></span></a>
          ) : null}
          {shareControl}
        </div>
      </header>
      {ownerProp && preview ? (
        <div className={styles.previewBar} role="note">
          <span>{previewNote ?? "This is what guests see. Nothing here can be changed by them."}</span>
        </div>
      ) : null}

      {first ? <Ask model={model} announce={announce}>{first}</Ask> : null}
      {/* Keyed, so the count's page is new rather than the question's page moved. */}
      <div key={first ? "ask" : "count"} className={styles.stage}>
        {first ? null : (
          <div className={styles.top}>
            <Hero model={model} action={action} arrival={arrive} />
            <Panel model={model} announce={announce} icsHref={icsHref} />
          </div>
        )}
        {model.empty ? (
          // The owner sees the line itself, waiting for its day. Guest words are unchanged.
          isOwner ? <div className={styles.railBare} aria-hidden="true" /> : (
            <p className={styles.railEmpty} style={{ marginTop: 18 }}>Dates will appear here soon.</p>
          )
        ) : (
          <M4Rail model={model} today={dto.today} arrival={arrive} keyed={keyed} lone={isOwner && keyed} fresh={freshKeys} />
        )}
        <div className={styles.bottom}>
          {/* Beside the owner's column, so offering dates never pushes it down the page. */}
          <div className={styles.side}>
            {more}
            <Band model={model} onSeeAll={() => setAllOpen(true)} />
          </div>
          <div className={styles.side}>{isOwner ? <OwnerColumn model={model} /> : <GuestColumn model={model} announce={announce} follow={privatePreview ? undefined : renderFollow?.("stage")} privatePreview={privatePreview} />}</div>
        </div>
        <Footer model={model} href={footerHref} />
      </div>

      {/* On a phone the question stands alone: there is nothing to list, and nothing to be pushed away. */}
      {first ? null : <Stack model={model} announce={announce} icsHref={icsHref} follow={isOwner || privatePreview ? undefined : renderFollow?.("stack")} footerHref={footerHref} privatePreview={privatePreview} action={action} suggestions={more} arrival={arrive} keyed={keyed} fresh={freshKeys} />}

      {allOpen ? <AllDates model={model} onClose={() => { setAllOpen(false); }} /> : null}
    </div>
  );
}
