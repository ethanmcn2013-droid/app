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
import type { OpenDate } from "../m4/m4-rail";
import { useCountIn } from "../m4/use-count-in";
import { useM4Page } from "../m4/use-m4-page";
import m4 from "../m4/m4.module.css";
import { GlideDown } from "./glide-down";
import { blocksOf } from "./glide-layout";
import { GlideLarge } from "./glide-large";
import { GlideLine, Pressed, Tags, type GlideHome } from "./glide-line";
import { useCountRun } from "./use-count-run";
import { hasBand, heroOf, tellings, yearOf } from "./glide-words";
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
                <b>{mark.title}</b> <Tags mark={mark} model={model} />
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

function Hero({ model, action, arrival }: { model: M4Model; action?: React.ReactNode; arrival: boolean }) {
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
      <div className={styles.countBox}>
        <p className={styles.count} tabIndex={-1} data-m4-count="">
          <span className={m4.sr}>{hero.sr}</span>
          <span key={`n${met.turns}`} aria-hidden="true" className={`${styles.big} ${hero.isWord ? styles.bigWord : ""} ${met.turns > 0 ? styles.turned : ""}`}><BigNumber text={hero.big} shown={shown} /></span>
          <span key={`u${met.turns}`} aria-hidden="true" className={`${styles.unit} ${met.turns > 0 ? styles.turned : ""}`}><span>{hero.unit1}</span><span>{hero.unit2}</span></span>
        </p>
        {action}
        {/* On a phone the day itself is a long way down. */}
        {model.daysSince === null && !model.empty ? (
          <p className={styles.heroDay}>
            {model.panel.own ? <span>{model.panel.own}</span> : null}
            <span>{model.hero.heroDate}</span>
            {model.heroPlace && model.panel.place ? <span>{model.panel.mapsHref ? <a className={m4.link} href={model.panel.mapsHref} target="_blank" rel="noopener noreferrer">{model.panel.place}</a> : model.panel.place}</span> : null}
          </p>
        ) : null}
      </div>
    </div>
  );
}

const LOGO = suiteMarkMetrics(16);
/** The logo's ring and dot, at the size of a line of words. */
function Logo() {
  return <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r={LOGO.ring} fill="none" stroke={SIGNAL_INDIGO} strokeWidth={LOGO.stroke} /><circle cx="8" cy="8" r={LOGO.dot} fill={SIGNAL_INDIGO} /></svg>;
}

export function GlideView(props: M4TimelineProps) {
  const { viewSwitch, editHref, shareControl, renderFollow, icsHref, footerHref, previewNote, onEdit, privatePreview, dateCard } = props;
  const { ownerProp, preview, allOpen, setAllOpen, live, previewButtonRef, backButtonRef, viewer, shown, model, announce, isOwner, first, action, more, arrive, freshKeys, dates, addDate, off, seeAll, startPreview, endPreview } = useM4Page(props);
  const { marks, panel } = model;
  const blocks = useMemo(() => blocksOf(marks), [marks]);
  const told = useMemo(() => tellings(model), [model]);
  // `See all` has its own place here.
  const band = useMemo<M4Model>(() => ({ ...model, many: false }), [model]);
  const grouped = model.many || blocks.some((block) => block.rows.some((row) => "more" in row));
  const phone = useMemo<M4Model>(() => ({ ...model, many: grouped }), [grouped, model]);

  // The large view, for everyone: the photo that was pressed, and from there all of them.
  const [large, setLarge] = useState<{ id: string; k: number; play?: boolean } | null>(null);
  const dated = useMemo(() => marks.filter((mark) => mark.photos.length > 0), [marks]);
  const shots = dated.reduce((sum, mark) => sum + mark.photos.length, 0);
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
  const directions = panel.mapsHref && (panel.showDirSolid || panel.showDirOutline)
    ? <a className={`${panel.showDirSolid ? m4.btnSolid : m4.btnOutline}`} href={panel.mapsHref} target="_blank" rel="noopener noreferrer"><PinIcon />{panel.showDirSolid ? "Get directions" : "Directions"}</a> : null;
  const showCal = panel.showCal && model.calendar;
  const progress = isOwner && panel.showProgress;
  const banded = hasBand(model);
  const left = Boolean(more) || banded || told.length > 0 || progress || grouped;
  const guestSide = !isOwner && !(model.after && !model.renew) && !(model.lastDays && !model.gettingThere) && !model.empty;
  const side = isOwner ? <OwnerColumn model={model} off={off} onSeeAll={seeAll} />
    : guestSide ? <GuestColumn model={model} announce={announce} follow={privatePreview ? undefined : renderFollow?.("stage")} privatePreview={privatePreview} prints={false} /> : null;
  const lineProps = { model, dates: isOwner ? dates : undefined, onPhoto: openPhoto, onSeeAll: seeAll, fresh: freshKeys };

  return (
    <div className={`${m4.m4} ${styles.glide}`} data-m4="" data-viewer={viewer} data-glide="">
      <div className={m4.sr} role="status" aria-live="polite">{live}</div>
      <header className={m4.header}>
        <div className={m4.headerLeft}>{viewSwitch}</div>
        <div className={m4.headerRight}>
          {ownerProp && preview ? <button ref={backButtonRef} type="button" className={m4.btnGhost} onClick={endPreview}>Back to your view</button> : null}
          {ownerProp && !preview ? (
            <button ref={previewButtonRef} type="button" className={m4.btnGhost} onClick={startPreview}><EyeIcon /><span>Preview<span className={`${m4.long} ${styles.long}`}> as a guest</span></span></button>
          ) : null}
          {isOwner && onEdit ? <button type="button" onClick={onEdit} className={m4.btnOutline}><PencilIcon /><span>Edit<span className={m4.long}> timeline</span></span></button>
            : isOwner && editHref ? <a href={editHref} className={m4.btnOutline}><PencilIcon /><span>Edit<span className={m4.long}> timeline</span></span></a> : null}
          {addDate ? <span data-m4-stage="" className={m4.addHead}><span data-m4-mark="add"><AddButton className="" onAdd={addDate} /></span></span> : null}
          {shots > 1 ? <button type="button" className={`${m4.btnOutline} ${styles.play}`} aria-haspopup="dialog" onClick={playAll}><PlayIcon /><span>Play all</span></button> : null}
          {shareControl}
        </div>
      </header>
      {ownerProp && preview ? <div className={m4.previewBar} role="note"><span>{previewNote ?? "This is what guests see. Nothing here can be changed by them."}</span></div> : null}

      {first ? <Ask model={model} announce={announce}>{first}</Ask> : <Hero model={model} action={action} arrival={arrive} />}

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
          {final ? (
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
        <div className={styles.waiting} aria-hidden="true"><i /><span><b>The wedding day</b>When is it?</span></div>
      ) : <p className={styles.soon}>Dates will appear here soon.</p>}

      {addDate && marks.length > 0 ? <AddButton className={styles.addDown} onAdd={addDate} /> : null}
      <div className={styles.under} data-solo={left && side ? undefined : ""}>
        {left ? (
          <div className={styles.part}>
            {more ? <div className={marks.length > 0 ? styles.wideOnly : undefined}>{more}</div> : null}
            {told.length > 0 ? <Coming model={model} told={told} dates={isOwner ? dates : undefined} /> : null}
            {banded ? <div className={model.lastDays && !model.after ? styles.wideOnly : undefined}><Band model={band} onSeeAll={seeAll} dates={dates} /></div> : null}
            {progress ? <div className={styles.progress}><Progress model={model} /></div> : null}
            {grouped ? <button type="button" className={`${m4.textButton} ${m4.link} ${styles.seeAll}`} aria-haspopup="dialog" onClick={seeAll}>See all {marks.length} {model.noun.many}</button> : null}
          </div>
        ) : null}
        {side ? <div className={`${styles.part} ${model.gettingThere && !isOwner ? styles.wideOnly : ""}`}>{side}</div> : null}
      </div>

      <footer className={styles.footer}>
        <p>{shown.giftedBy ? <span>A gift from <strong>{shown.giftedBy}</strong></span> : null}{isOwner ? <span>Guests see only the dates you choose. Your tasks and notes stay private.</span> : null}</p>
        <p>
          {model.updated ? <span>{model.updated}</span> : null}
          {footerHref ? <a href={footerHref} target="_blank" rel="noopener noreferrer" className={styles.mark}><Logo />Signal Studio</a> : <span className={styles.mark}><Logo />Signal Studio</span>}
        </p>
      </footer>

      {allOpen ? <AllDates model={model} dates={isOwner ? dates : shots > 0 ? { open: (id) => openPhoto(id), openId: large?.id ?? null, privateIds: new Set(), photosOnly: true } : undefined} off={off} onClose={() => { setAllOpen(false); }} /> : null}
      {isOwner ? dateCard : null}
      {large && dated.some((mark) => mark.id === large.id) ? (
        <GlideLarge model={model} start={large} privateIds={isOwner ? dates?.privateIds : undefined} home={home} onClose={() => setLarge(null)} onEdit={canEdit ? (id, k) => { home(id, k, true); setLarge(null); dates.open(id); } : undefined} />
      ) : null}
    </div>
  );
}
