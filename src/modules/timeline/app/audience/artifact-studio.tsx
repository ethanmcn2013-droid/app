"use client";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { TimelinePhonePreview } from "@/modules/timeline/components/artifact/timeline-phone-preview";
import m4 from "@/modules/timeline/components/m4/m4.module.css";
import cardStyles from "@/modules/timeline/components/m4/m4-date-card.module.css";
import type { M4Photo } from "@/modules/timeline/components/m4/m4-photo-model";
import { effectivePublicationState, publicationStateLabel } from "@/modules/timeline/lib/format";
import { PAGE_NOTES, pageAt, pageDay, type PageMoment, type PageNote } from "@/modules/timeline/lib/page-notes";
import type { presentViewerCount } from "@/modules/timeline/lib/viewer-count";
import { PageDetailsForm, type PageNotes } from "./page-details-form";
import styles from "./artifact-studio.module.css";

const MOMENTS: readonly { key: PageMoment; label: string }[] = [
  { key: "now", label: "Now" },
  { key: "day", label: "On the day" },
  { key: "after", label: "Afterwards" },
];

/** Where each note is drawn on the page. */
const DRAWN: Readonly<Record<PageNote, string>> = { onDayNote: m4.dayNote, venueNote: m4.sideSmall, afterNote: m4.noteText };

/**
 * Page details: the few words that belong to the shared page and not to one
 * date, beside the page itself at a phone's width. Writing a note turns the
 * page to the day that note shows, so what it is for needs no explaining.
 */
export function TimelineArtifactStudio({
  publication,
  publicationId,
  workspaceSlug,
  timeline,
  photos,
  planHref,
  shareHref,
  followerCount,
  settingsAvailable,
  link,
}: {
  publication: { state: string; activeShareCount: number; milestoneCount: number; views: ReturnType<typeof presentViewerCount> };
  publicationId: string;
  workspaceSlug: string;
  timeline: AudienceTimelineDto;
  photos: Readonly<Record<string, M4Photo>>;
  /** The plan this page was made from. */
  planHref: string;
  /** The same plan, with Share open. */
  shareHref: string;
  followerCount?: number;
  settingsAvailable: boolean;
  link: Readonly<{ endsOn: string | null; timezone: string }> | null;
}) {
  const saved = useMemo(
    () => Object.fromEntries(PAGE_NOTES.map((key) => [key, timeline.presentation?.[key] ?? ""])) as PageNotes,
    [timeline.presentation],
  );
  const [notes, setNotes] = useState(saved);
  const [moment, setMoment] = useState<PageMoment>("now");
  const [writing, setWriting] = useState<PageNote | null>(null);
  const phoneRef = useRef<HTMLElement>(null);
  const typed = useDeferredValue(notes);
  const day = useMemo(() => pageDay(timeline), [timeline]);
  const shown = useMemo(() => {
    const said = Object.fromEntries(PAGE_NOTES.map((key) => [key, typed[key].trim() || undefined]));
    return pageAt({ ...timeline, presentation: { ...timeline.presentation, ...said } }, moment);
  }, [timeline, typed, moment]);
  // The words being written stay in sight in the phone, which scrolls by itself and never moves this screen.
  useEffect(() => {
    if (!writing) return;
    const drawn = [...(phoneRef.current?.querySelectorAll<HTMLElement>(`.${DRAWN[writing]}`) ?? [])].find((element) => element.offsetParent);
    const screen = drawn?.closest<HTMLElement>("[data-phone-screen]");
    if (!drawn || !screen) return;
    const note = drawn.getBoundingClientRect();
    const view = screen.getBoundingClientRect();
    if (note.top >= view.top + 24 && note.bottom <= view.bottom - 24) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    screen.scrollTo({ top: screen.scrollTop + note.top - view.top - (view.height - note.height) / 2, behavior: still ? "instant" : "smooth" });
  }, [writing, shown]);
  const hint = !day
    ? Object.fromEntries(PAGE_NOTES.map((key) => [key, "Shows once the page has a date."]))
    : !day.named
      ? Object.fromEntries(PAGE_NOTES.map((key) => [key, "Shows once guests can see the big day."]))
      : day.place ? {} : { venueNote: `Add a place to ${day.title} and this shows under it.` };
  // Already floor/coarsen the aggregate on the server; do not serialize raw view counts.
  const views = publication.views;
  const live = publication.state === "published" && publication.activeShareCount > 0;
  const facts = [
    `${publication.milestoneCount} ${publication.milestoneCount === 1 ? "date" : "dates"} on the page`,
    ...(followerCount ? [`${followerCount} ${followerCount === 1 ? "person follows" : "people follow"} by email`] : []),
    ...(views.state === "shown" ? [`${views.countLabel} views`] : []),
  ];

  return (
    <div data-timeline-module className={`${m4.m4Sheet} ${styles.studio}`}>
      <div className={styles.topline}>
        <Link className={styles.back} href={planHref}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
          </svg>
          Back to the timeline
        </Link>
        <div className={styles.toplineRight}>
          <span className={styles.status} data-live={live ? "true" : undefined}>
            {publicationStateLabel(effectivePublicationState(publication))}
          </span>
          <Link className={styles.manage} href={shareHref}>Manage sharing</Link>
        </div>
      </div>

      <div className={styles.columns}>
        <div className={styles.words}>
          <h1 className={styles.heading}>Page details</h1>
          <p className={styles.lead}>All of this is optional. Times, places and photos are on each date.</p>
          <p className={styles.facts}>{facts.join(" · ")}</p>
          {settingsAvailable ? (
            <PageDetailsForm
              workspaceSlug={workspaceSlug}
              publicationId={publicationId}
              notes={notes}
              saved={saved}
              onNotes={setNotes}
              onWrite={(note, when) => { setWriting(note); setMoment(when); }}
              hint={hint}
              socialDetails={timeline.presentation?.socialDetails === true}
              link={link}
            />
          ) : null}
        </div>

        <section ref={phoneRef} id="guest-phone-preview" className={styles.phone} aria-label="What guests see">
          {day ? (
            <fieldset className={`${cardStyles.who} ${styles.moments}`}>
              <legend className={m4.sr}>Show the page</legend>
              {MOMENTS.map(({ key, label }) => (
                <label key={key}>
                  <input type="radio" name="page-moment" className={m4.sr} checked={moment === key} onChange={() => { setWriting(null); setMoment(key); }} />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
          ) : null}
          <TimelinePhonePreview timeline={shown} photos={photos} label="What guests see" />
        </section>
      </div>
    </div>
  );
}
