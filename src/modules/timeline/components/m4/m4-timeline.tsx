"use client";

/**
 * Signal Timeline · Master 4, the page.
 *
 * One component for the owner's view and the guest's view of the same plan
 * (Master 4's "The couple's view · try Preview as a guest"). Laptop widths get
 * the stage: hero and panel, the rail, then the band the date calls for.
 * Narrow content areas and phones get Master 4's single column.
 *
 * A wedding has a view of its own (`../glide/glide-view`). Every other plan
 * is drawn here. Both take the same props and read the same model, state
 * (`use-m4-page`) and parts (`m4-parts`).
 *
 * All words and counts come from `buildM4Model`; this file is layout and the
 * phone folds.
 */

import { useId, useRef, useState, type ReactNode } from "react";
import { GlideView } from "../glide/glide-view";
import { m4VariantOf, phoneRows, type M4Model } from "./m4-model";
import { AddButton, AllDates, Ask, Band, BigNumber, CalendarMenu, EyeIcon, GoIcon, GuestColumn, OwnerColumn, Panel, PencilIcon, PinIcon, Progress, type M4TimelineProps } from "./m4-parts";
import { Print, Prints } from "./m4-photo";
import { PhotoViewer } from "./m4-photo-viewer";
import { M4Rail, MarkDot, PrivateMark, RowButton, arrivalKey, openerOf, sayKey, type OpenDate } from "./m4-rail";
import { useM4Page } from "./use-m4-page";
import { useCountIn } from "./use-count-in";
export { M4Brand, type M4TimelineProps } from "./m4-parts";
import styles from "./m4.module.css";
import photoStyles from "./m4-photo.module.css";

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
      <p>{model.viewer === "owner" ? <span>Guests see only the dates you choose. Your tasks and notes stay private.</span> : null}</p>
      <p>{updated ? <><span>{updated}</span><span aria-hidden="true">·</span></> : null}{mark}</p>
    </footer>
  );
}

function StackList({ model, arrival, keyed, fresh, dates }: { model: M4Model; arrival?: boolean; keyed?: boolean; fresh?: readonly string[]; dates?: OpenDate }) {
  const [showDone, setShowDone] = useState(false);
  const [showMore, setShowMore] = useState(false);
  // A date just added is never left behind a fold.
  const added = fresh?.length ? model.marks.find((mark) => fresh.includes(sayKey(mark))) : undefined;
  if (added && !(showDone && showMore) && !phoneRows(model, showDone, showMore).some((row) => row.kind === "row" && row.mark.id === added.id)) {
    if (added.state === "done" || added.state === "passed") setShowDone(true);
    else setShowMore(true);
  }
  const rows = phoneRows(model, showDone, showMore);
  const toggleRef = useRef<HTMLButtonElement>(null);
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
            <li key={r.kind === "row" ? (keyed ? arrivalKey(model.marks, r.mark.index) : r.mark.id) : `${r.kind}-${i}`} className={`${styles.vrow} ${r.kind !== "row" ? "" : arrival && r.mark.isFinal ? styles.vrowIn : fresh?.includes(sayKey(r.mark)) ? styles.vrowAdd : ""} ${r.kind === "row" && r.mark.photo && r.mark.daysUntil >= 0 ? photoStyles.withPrint : ""}`}>
              {dates && r.kind === "row" && openerOf(dates, r.mark.photo) ? <RowButton id={r.mark.id} sr={r.mark.sr} dates={dates} photo={r.mark.photo} /> : null}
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
                    <button ref={toggleRef} type="button" className={`${styles.vtoggle} ${styles.link}`} aria-expanded={showDone} aria-controls={listId} onClick={() => setShowDone(!showDone)}>
                      {showDone ? "Hide" : "Show"}<span className={styles.sr}> {r.what}</span>
                    </button>
                    {/* Behind the fold, but not out of sight: these are the memories. */}
                    {showDone ? null : <Prints marks={r.marks} label="Photos" onOpen={dates?.open} onRest={() => { setShowDone(true); toggleRef.current?.focus({ preventScroll: true }); }} />}
                  </span>
                ) : r.kind === "more" ? (
                  <span className={styles.vgroup}>
                    <button type="button" className={`${styles.vtoggle} ${styles.link}`} aria-expanded={false} aria-controls={listId} onClick={() => setShowMore(true)}>{r.text}</button>
                  </span>
                ) : (
                  <>
                    {openerOf(dates, r.mark.photo) ? null : <span className={styles.sr}>{r.mark.sr}</span>}
                    <span aria-hidden="true" className={styles.vtitleLine}>
                      <span className={styles.vtitle} style={{ fontWeight: r.mark.isNext || r.mark.isFinal || (r.mark.forYou && !done) ? 600 : 400, color: done && !r.mark.isFinal && !r.mark.photo ? "var(--m4-ink-2)" : "var(--m4-ink)" }}>{r.mark.title}</span>
                      {r.mark.isNext ? <span className={styles.tagNext}>{r.mark.state === "today" ? "Today" : "Next"}</span> : null}
                      {r.mark.forYou && !done ? <span className={styles.tagFy}>{model.fyWord}</span> : null}
                      {dates?.privateIds.has(r.mark.id) ? <PrivateMark /> : null}
                    </span>
                    {r.sub ? <span aria-hidden="true" className={styles.vsub} style={r.mark.forYou && !done ? { color: "var(--m4-ink)" } : undefined}>{r.sub}</span> : null}
                    {r.mark.photo && r.mark.daysUntil < 0 ? <Print id={r.mark.id} photo={r.mark.photo} className={photoStyles.memory} /> : null}
                  </>
                )}
              </span>
              {r.kind === "row" && r.mark.photo && r.mark.daysUntil >= 0 ? <Print id={r.mark.id} photo={r.mark.photo} className={photoStyles.rowPrint} /> : null}
              {dates && !dates.photosOnly && r.kind === "row" && !(r.mark.photo && r.mark.daysUntil >= 0) ? (
                <GoIcon className={styles.vgo} />
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Stack({ model, announce, icsHref, follow, footerHref, privatePreview, action, suggestions, arrival, keyed, fresh, dates, onAddDate, off, onSeeAll }: { model: M4Model; announce: (msg: string) => void; icsHref?: string | null; follow?: ReactNode; footerHref?: string | null; privatePreview?: boolean; action?: ReactNode; suggestions?: ReactNode; arrival?: boolean; keyed?: boolean; fresh?: readonly string[]; dates?: OpenDate; onAddDate?: (() => void) | null; off?: M4TimelineProps["offTheLine"]; onSeeAll: () => void }) {
  const owner = model.viewer === "owner";
  const showPlanFirst = model.lastDays && !model.after;
  return (
    <div className={styles.stack}>
      <Hero model={model} stack action={action} arrival={arrival} />
      {onAddDate ? <AddButton className={`${styles.btnBlock} ${styles.addBlock}`} onAdd={onAddDate} /> : null}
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
      <StackList model={model} arrival={arrival} keyed={keyed} fresh={fresh} dates={dates} />
      {!model.after && !model.lastDays && model.counts.total > 0 ? (
        model.panel.showProgress ? (
          <section className={styles.card} aria-label="Add the date to your calendar">
            <Progress model={model} />
            {model.panel.showCal && model.calendar ? <div style={{ marginTop: 20 }}><CalendarMenu model={model} block announce={announce} icsHref={icsHref} /></div> : null}
          </section>
        ) : model.panel.showCal && model.calendar ? (
          // How far along the plan is belongs to its owner, so a guest has only the button.
          <section aria-label="Add the date to your calendar"><CalendarMenu model={model} block announce={announce} icsHref={icsHref} /></section>
        ) : null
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
      {!owner && model.after && !model.renew ? null : <div className={styles.stackSectionRule}>{owner ? <OwnerColumn model={model} off={off} onSeeAll={onSeeAll} /> : <GuestColumn model={model} announce={announce} stack follow={follow} privatePreview={privatePreview} />}</div>}
      <Footer model={model} stack href={footerHref} />
    </div>
  );
}

/**
 * The plan's page. A wedding is drawn as photos along a line you can glide
 * through (`glide/`); a launch, a school year and everything else as below.
 */
export function M4Timeline(props: M4TimelineProps) {
  return m4VariantOf(props.dto) === "wedding" ? <GlideView {...props} /> : <M4Page {...props} />;
}

function M4Page(props: M4TimelineProps) {
  const { viewSwitch, editHref, shareControl, renderFollow, icsHref, footerHref, previewNote, onEdit, privatePreview, dateCard } = props;
  const { ownerProp, preview, allOpen, setAllOpen, live, previewButtonRef, backButtonRef, viewer, shown, model, announce, isOwner, first, action, more, arrive, keyed, freshKeys, photoId, setPhotoId, photos, dates, addDate, off, seeAll, startPreview, endPreview } = useM4Page(props);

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
          {addDate ? <span data-m4-stage="" className={styles.addHead}><span data-m4-mark="add"><AddButton className="" onAdd={addDate} /></span></span> : null}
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
      <div key={first ? "ask" : "count"} className={styles.stage} data-m4-stage="">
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
          <M4Rail model={model} today={shown.today} arrival={arrive} keyed={keyed} lone={isOwner && keyed} fresh={freshKeys} dates={dates} />
        )}
        <div className={styles.bottom}>
          {/* Beside the owner's column, so offering dates never pushes it down the page. */}
          <div className={styles.side}>
            {more}
            <Band model={model} onSeeAll={seeAll} dates={dates} />
          </div>
          <div className={styles.side}>{isOwner ? <OwnerColumn model={model} off={off} onSeeAll={seeAll} /> : <GuestColumn model={model} announce={announce} follow={privatePreview ? undefined : renderFollow?.("stage")} privatePreview={privatePreview} dates={dates} />}</div>
        </div>
        <Footer model={model} href={footerHref} />
      </div>

      {/* On a phone the question stands alone: there is nothing to list, and nothing to be pushed away. */}
      {first ? null : <Stack model={model} announce={announce} icsHref={icsHref} follow={isOwner || privatePreview ? undefined : renderFollow?.("stack")} footerHref={footerHref} privatePreview={privatePreview} action={action} suggestions={more} arrival={arrive} keyed={keyed} fresh={freshKeys} dates={dates} onAddDate={addDate} off={off} onSeeAll={seeAll} />}

      {allOpen ? <AllDates model={model} dates={dates} off={off} onClose={() => { setAllOpen(false); }} /> : null}
      {isOwner ? dateCard : null}
      {photos.some((photo) => photo.id === photoId) ? <PhotoViewer photos={photos} openId={photoId!} onMove={setPhotoId} onClose={() => setPhotoId(null)} /> : null}
    </div>
  );
}
