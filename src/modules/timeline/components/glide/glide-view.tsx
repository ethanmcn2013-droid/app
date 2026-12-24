"use client";

/**
 * The wedding's page, for the couple and for their guests: the names and the
 * count, the line of photos you glide through, the day and its details, and
 * what this reader can do. Same props and same model as today's page
 * (`m4-timeline`), which every other plan keeps.
 */

import { useMemo, useRef, useState } from "react";
import { SIGNAL_INDIGO, suiteMarkMetrics } from "@/lib/brand/suite-mark";
import { AddButton, AllDates, Ask, Band, BigNumber, CalendarMenu, EyeIcon, GuestColumn, OwnerColumn, PencilIcon, PinIcon, Progress, type M4TimelineProps } from "../m4/m4-parts";
import type { M4Model } from "../m4/m4-model";
import { PrivateMark, sayKey, type OpenDate } from "../m4/m4-rail";
import { useCountIn } from "../m4/use-count-in";
import { useM4Page } from "../m4/use-m4-page";
import m4 from "../m4/m4.module.css";
import { GlideDown } from "./glide-down";
import { blocksOf } from "./glide-layout";
import { GlideLarge } from "./glide-large";
import { GlideLine, Pressed, Tags, type GlideHome } from "./glide-line";
import { useCountRun } from "./use-count-run";
import { hasBand, heroOf, keptOf, tellings, yearOf } from "./glide-words";
import styles from "./glide.module.css";

/** The dates to come that ask or tell something. */
function Coming({ model, told, dates }: { model: M4Model; told: ReturnType<typeof tellings>; dates?: OpenDate }) {
  return (
    <section aria-labelledby="glide-coming">
      <h2 id="glide-coming" className={m4.label}>Coming up</h2>
      <ul className={styles.told}>
        {told.map(({ mark, remind }) => (
          <li key={mark.id}>
            <Pressed mark={mark} dates={dates} className={styles.toldIn}>
              <span className={styles.toldWhen}>{mark.dateShort} {yearOf(mark)}</span>
              <span>
                <b>{dates?.privateIds.has(mark.id) ? <PrivateMark /> : null}{mark.title}</b> <Tags mark={mark} model={model} />
                {mark.note ? <span className={styles.toldNote}>{mark.note}</span> : null}
                {remind ? <span className={styles.toldMind}>{remind}</span> : null}
              </span>
            </Pressed>
            {/* The date's own sentence ends with its note. The reminder is said here. */}
            {remind ? <span className={m4.sr}>{remind}.</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlayIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className={m4.icon}><path d="M7 5.2v13.6L18.6 12z" fill="currentColor" /></svg>;
}

function Hero({ model, arrival }: { model: M4Model; arrival: boolean }) {
  const hero = heroOf(model);
  const number = !hero.isWord && /^\d+$/.test(hero.big) ? Number(hero.big) : null;
  const landing = useCountIn(number, arrival);
  const running = useCountRun(number, hero.unit2);
  const shown = running ?? landing;
  // Another meaning altogether: the new words come in as the old ones go.
  const meaning = `${hero.isWord ? hero.big : ""}|${hero.unit2}`;
  const [met, setMet] = useState({ meaning, turns: 0 });
  if (met.meaning !== meaning) setMet({ meaning, turns: met.turns + 1 });
  const { length } = model.title;
  const size = length <= 15 ? "" : length <= 21 ? styles.name2 : length <= 30 ? styles.name3 : styles.name4;
  return (
    <div className={styles.hero}>
      <div className={styles.whose}>
        <p className={styles.eyebrow}>{model.eyebrow}</p>
        <h1 className={`${styles.title} ${size}`}>{model.title}</h1>
      </div>
      {/* A guest with nothing to count to yet is told so once, in the panel. */}
      {model.empty && model.viewer === "guest" ? null : <div className={styles.countBox}>
        <p className={styles.count} tabIndex={-1} data-m4-count="">
          <span className={m4.sr}>{hero.sr}</span>
          <span key={`n${met.turns}`} aria-hidden="true" className={`${styles.big} ${hero.isWord ? styles.bigWord : ""} ${met.turns > 0 ? styles.turned : ""}`}><BigNumber text={hero.big} shown={shown} /></span>
          <span key={`u${met.turns}`} aria-hidden="true" className={`${styles.unit} ${met.turns > 0 ? styles.turned : ""}`}><span>{hero.unit1}</span><span>{hero.unit2}</span></span>
        </p>
        {/* On a phone the day itself is a long way down. */}
        {model.daysSince === null && !model.empty ? (
          <p className={styles.heroDay}>
            {model.panel.own ? <span>{model.panel.own}</span> : null}
            <span>{model.hero.heroDate}</span>
            {model.heroPlace && model.panel.place ? <span>{model.panel.mapsHref ? <a className={m4.link} href={model.panel.mapsHref} target="_blank" rel="noopener noreferrer">{model.panel.place}</a> : model.panel.place}</span> : null}
          </p>
        ) : null}
      </div>}
    </div>
  );
}

/** Before there is a date: one violet panel where the photos will be, with the one thing this reader can do in it. */
function Start({ title, asked, children }: { title: string; /** The question above leads, so this only shows what comes. */ asked?: boolean; children: React.ReactNode }) {
  return (
    <section className={styles.start} data-asked={asked ? "" : undefined} aria-labelledby="glide-start">
      <svg className={styles.startRing} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.4" fill="none" stroke="currentColor" strokeWidth="2.4" /><circle cx="12" cy="12" r="4.6" fill="currentColor" /></svg>
      <div className={styles.startIn}>
        <h2 id="glide-start">{title}</h2>
        {children}
      </div>
    </section>
  );
}

const LOGO = suiteMarkMetrics(16);
/** The logo's ring and dot, at the size of a line of words. */
function Logo() {
  return <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r={LOGO.ring} fill="none" stroke={SIGNAL_INDIGO} strokeWidth={LOGO.stroke} /><circle cx="8" cy="8" r={LOGO.dot} fill={SIGNAL_INDIGO} /></svg>;
}

/** An attribute that is there or not. */
const flag = (on: boolean) => (on ? "" : undefined);

export function GlideView(props: M4TimelineProps) {
  const { viewSwitch, editHref, shareControl, renderFollow, icsHref, footerHref, previewNote, onEdit, privatePreview, dateCard } = props;
  const { ownerProp, preview, allOpen, setAllOpen, live, previewButtonRef, backButtonRef, viewer, shown, model, announce, isOwner, first, action, more, arrive, freshKeys, dates, addDate, off, seeAll, startPreview, endPreview } = useM4Page(props);
  const { marks, panel } = model;
  // An archived plan opens every date and changes none.
  const edits = Boolean(props.onAddDate);
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set());
  const nowKept = keptOf(kept, marks, (mark) => Boolean(freshKeys?.includes(sayKey(mark))));
  if (nowKept !== kept) setKept(nowKept);
  const blocks = useMemo(() => blocksOf(marks), [marks]);
  const told = useMemo(() => tellings(model), [model]);
  // `See all` has its own place here.
  const band = useMemo<M4Model>(() => ({ ...model, many: false }), [model]);
  const grouped = model.many || blocks.some((block) => block.rows.some((row) => "more" in row));
  const phone = useMemo<M4Model>(() => ({ ...model, many: grouped }), [grouped, model]);

  // The large view, for everyone: the photo that was pressed, and from there all of them.
  const [large, setLarge] = useState<{ id: string; k: number; play?: boolean } | null>(null);
  const dated = useMemo(() => marks.filter((mark) => mark.photos.length > 0), [marks]);
  const openPhoto = (id: string, k = 0) => setLarge({ id, k });
  const lineHome = useRef<GlideHome>(null);
  const downHome = useRef<GlideHome>(null);
  const home: GlideHome = (id, k, reveal) => { lineHome.current?.(id, k, reveal); downHome.current?.(id, k, reveal); };
  const playAll = () => {
    const [{ id }] = dated;
    home(id, 0, false);
    setLarge({ id, k: 0, play: true });
  };
  const canEdit = isOwner && dates && !dates.photosOnly;

  const final = marks[model.finalIndex];
  // What the couple call the day, or the last date's own name where it is not the wedding.
  const named = panel.own ?? (final && !/^The wedding day/.test(panel.label) ? final.title : null);
  /** Where it was. The model lets go of the place once the day has been. */
  const placed = final?.place ?? shown.presentation?.place ?? null;
  const directions = panel.mapsHref && (panel.showDirSolid || panel.showDirOutline)
    ? <a className={`${panel.showDirSolid ? m4.btnSolid : m4.btnOutline}`} href={panel.mapsHref} target="_blank" rel="noopener noreferrer"><PinIcon />{panel.showDirSolid ? "Get directions" : "Directions"}</a> : null;
  const showCal = panel.showCal && model.calendar;
  const progress = isOwner && panel.showProgress;
  /** The wedding has been. What is left to say is thank you, never how much of the plan was done. */
  const ended = model.after && model.bigDay && !model.during;
  // Their own note stays. The one the model writes itself is the date again, or for the couple a count.
  const banded = hasBand(model) && !(model.after && !model.during && !shown.presentation?.afterNote && (ended || isOwner));
  const left = Boolean(more) || banded || told.length > 0 || progress || grouped;
  const guestSide = !isOwner && !(model.after && !model.renew) && !(model.lastDays && !model.gettingThere);
  const side = isOwner ? <OwnerColumn model={model} off={off} onSeeAll={seeAll} />
    : guestSide ? <GuestColumn model={model} announce={announce} follow={privatePreview ? undefined : renderFollow?.("stage")} privatePreview={privatePreview} prints={false} /> : null;
  // With no date yet a guest's one thing to do is in the panel, so it is not beside it as well.
  const beside = model.empty && !isOwner ? null : side;
  const lineProps = { model, dates: isOwner ? dates : undefined, onPhoto: openPhoto, onSeeAll: seeAll, fresh: freshKeys, edits, kept: nowKept };

  return (
    <div className={`${m4.m4} ${styles.glide}`} data-m4="" data-viewer={viewer} data-glide="">
      <div className={m4.sr} role="status" aria-live="polite">{live}</div>
      <header className={m4.header} data-shared={ownerProp ? undefined : ""}>
        <div className={m4.headerLeft}>{viewSwitch}</div>
        <div className={m4.headerRight}>
          {ownerProp && preview ? <button ref={backButtonRef} type="button" className={m4.btnGhost} onClick={endPreview}>Back to your view</button> : null}
          {ownerProp && !preview ? (
            <button ref={previewButtonRef} type="button" className={m4.btnGhost} onClick={startPreview}><EyeIcon /><span>Preview<span className={`${m4.long} ${styles.long}`}> as a guest</span></span></button>
          ) : null}
          {isOwner && onEdit ? <button type="button" onClick={onEdit} className={m4.btnOutline}><PencilIcon /><span>Edit<span className={m4.long}> timeline</span></span></button>
            : isOwner && editHref ? <a href={editHref} className={m4.btnOutline}><PencilIcon /><span>Edit<span className={m4.long}> timeline</span></span></a> : null}
          {addDate ? <span data-m4-stage="" className={m4.addHead}><span data-m4-mark="add"><AddButton className="" onAdd={addDate} /></span></span> : null}
          {dated.length > 1 ? <button type="button" className={`${m4.btnOutline} ${styles.play} ${ended ? styles.phoneOnly : ""}`} aria-haspopup="dialog" onClick={playAll}><PlayIcon /><span>Play all</span></button> : null}
          {shareControl}
        </div>
      </header>
      {ownerProp && preview ? <div className={m4.previewBar} role="note"><span>{previewNote ?? "This is what guests see. Nothing here can be changed by them."}</span></div> : null}

      {first ? <Ask model={model} announce={announce}>{first}</Ask> : <Hero model={model} arrival={arrive} />}

      {marks.length > 0 ? (
        <>
          <div className={styles.wide} data-m4-stage=""><GlideLine {...lineProps} arrive={arrive} home={lineHome} /></div>
          <GlideDown
            {...lineProps}
            home={downHome}
            model={phone}
            offer={more}
            lead={model.lastDays && !model.after ? (
              <section className={styles.lead} aria-label="On the day">
                <Band model={band} onSeeAll={seeAll} />
                {model.gettingThere ? <GuestColumn model={model} announce={announce} prints={false} /> : null}
                <div className={styles.leadActions}>{directions}{showCal ? <CalendarMenu model={model} block announce={announce} icsHref={icsHref} /> : null}</div>
              </section>
            ) : null}
            calendar={showCal && !model.lastDays ? <CalendarMenu model={model} announce={announce} icsHref={icsHref} /> : null}
          />
          {final && ended ? (
            <section className={styles.ending} aria-labelledby="glide-ending">
              <h2 id="glide-ending">{isOwner ? `Married on ${final.dateLong}` : "Thank you for being part of it"}</h2>
              <p>
                {named ? <span>{named}</span> : null}
                {isOwner ? null : <strong>{final.dateLong}</strong>}
                {placed ? <span>{placed}</span> : null}
              </p>
              {dated.length > 1 ? <button type="button" className={m4.btnSolid} aria-haspopup="dialog" onClick={playAll}><PlayIcon /><span>Play it from the start</span></button> : null}
            </section>
          ) : final ? (
            <section className={`${styles.facts} ${(final.photos.length === 0 && !model.after) || model.lastDays ? styles.wideOnly : ""}`} aria-label={named ?? "The wedding day"}>
              <p>
                {named ? <span>{named}</span> : null}
                <strong>{final.dateLong}</strong>
                {panel.time ? <span>{panel.time}</span> : null}
                {panel.place ? <span>{panel.mapsHref ? <a className={m4.link} href={panel.mapsHref} target="_blank" rel="noopener noreferrer">{panel.place}</a> : panel.place}</span> : null}
              </p>
              {directions}
              {showCal ? <CalendarMenu model={model} quiet announce={announce} icsHref={icsHref} /> : null}
            </section>
          ) : null}
        </>
      ) : isOwner ? (
        <Start title={panel.own ?? "The wedding day"} asked={Boolean(first)}>
          <p>{first ? "It goes here, with the dates before it and their photos." : action ? "Not sure yet is fine. Say when, and the countdown starts." : "Your dates and their photos go here."}</p>
          {action || addDate ? <div className={styles.startAct}>{action ?? <AddButton className="" onAdd={addDate!} />}</div> : null}
        </Start>
      ) : (
        <Start title={panel.own ?? "We’re getting married"}>
          <p>Dates will appear here soon.</p>
          <div className={styles.startFollow}>{side}</div>
        </Start>
      )}

      {addDate && (marks.length > 0 || action) ? <AddButton className={styles.addDown} onAdd={addDate} /> : null}
      <div className={styles.under} data-solo={flag(!(left && beside))} data-none={flag(!(left || beside))}>
        {left ? (
          <div className={styles.part}>
            {more ? <div className={marks.length > 0 ? styles.wideOnly : undefined}>{more}</div> : null}
            {told.length > 0 ? <Coming model={model} told={told} dates={isOwner ? dates : undefined} /> : null}
            {banded ? <div className={model.lastDays && !model.after ? styles.wideOnly : undefined}><Band model={band} onSeeAll={seeAll} dates={dates} /></div> : null}
            {progress ? <div className={styles.progress}><Progress model={model} /></div> : null}
            {grouped ? <button type="button" className={`${m4.textButton} ${m4.link} ${styles.seeAll} ${styles.wideOnly}`} aria-haspopup="dialog" onClick={seeAll}>See all {marks.length} {model.noun.many}</button> : null}
          </div>
        ) : null}
        {beside ? <div className={`${styles.part} ${model.gettingThere && !isOwner ? styles.wideOnly : ""}`}>{beside}</div> : null}
      </div>

      <footer className={styles.footer}>
        <p>{shown.giftedBy ? <span>A gift from <strong>{shown.giftedBy}</strong></span> : null}{isOwner ? <span>Guests see only the dates you choose. Your tasks and notes stay private.</span> : null}</p>
        <p>
          {model.updated ? <span>{model.updated}</span> : null}
          {footerHref ? <a href={footerHref} target="_blank" rel="noopener noreferrer" className={styles.mark}><Logo />Signal Studio</a> : <span className={styles.mark}><Logo />Signal Studio</span>}
        </p>
      </footer>

      {allOpen ? <AllDates model={model} dates={isOwner ? dates : dated.length > 0 ? { open: (id) => openPhoto(id), openId: large?.id ?? null, privateIds: new Set(), photosOnly: true } : undefined} off={off} onClose={() => { setAllOpen(false); }} /> : null}
      {isOwner ? dateCard : null}
      {large && dated.some((mark) => mark.id === large.id) ? (
        <GlideLarge model={model} edits={edits} start={large} privateIds={isOwner ? dates?.privateIds : undefined} home={home} onClose={() => setLarge(null)} onEdit={canEdit ? (id, k) => { home(id, k, true); setLarge(null); dates.open(id); } : undefined} />
      ) : null}
    </div>
  );
}
