"use client";
import Link from "next/link";
import { useMemo } from "react";
import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { TimelinePhonePreview } from "@/modules/timeline/components/artifact/timeline-phone-preview";
import { M4Brand, M4Timeline } from "@/modules/timeline/components/m4/m4-timeline";
import type { M4Options } from "@/modules/timeline/components/m4/m4-model";
import { effectivePublicationState, publicationStateLabel } from "@/modules/timeline/lib/format";
import type { presentViewerCount } from "@/modules/timeline/lib/viewer-count";
import styles from "./artifact-studio.module.css";

/**
 * One published page, for its owner: the page itself in Master 4's owner view
 * (Preview as a guest, Edit, Guest updates), the facts about it, and the same
 * page at a phone's width. Only the owner's controls sit outside the page.
 * The page's h1 is the timeline's own name, inside M4Timeline.
 */
export function TimelineArtifactStudio({
  publication,
  timeline,
  planHref,
  shareHref,
  followerCount,
  settingsAvailable,
}: {
  publication: { state: string; activeShareCount: number; milestoneCount: number; views: ReturnType<typeof presentViewerCount> };
  timeline: AudienceTimelineDto;
  /** The plan this page was made from. */
  planHref: string;
  /** The same plan, with Share open. */
  shareHref: string;
  followerCount?: number;
  settingsAvailable: boolean;
}) {
  function openSettings() {
    const settings = document.getElementById("timeline-presentation-settings");
    if (!(settings instanceof HTMLDetailsElement)) return;
    settings.open = true;
    settings.scrollIntoView({ block: "start", behavior: "instant" });
    settings.querySelector<HTMLElement>("summary")?.focus();
  }
  const live = publication.state === "published" && publication.activeShareCount > 0;
  // Already floor/coarsen the aggregate on the server; do not serialize raw view counts.
  const views = publication.views;
  const options = useMemo<M4Options>(
    () => ({ viewer: "owner", shared: live, followers: live ? followerCount ?? null : null }),
    [live, followerCount],
  );

  return (
    <div data-timeline-module className={styles.studio}>
      <div className={styles.topline}>
        <Link className={styles.back} href={planHref}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
          </svg>
          Back to the timeline
        </Link>
        <div className={styles.toplineRight}>
          <dl className={styles.stats} aria-label="Shared page details">
            <div>
              <dt>Views</dt>
              {views.state === "shown" ? (
                <dd>{views.countLabel}{views.lastViewedLabel ? <span className={styles.statNote}> · last opened in {views.lastViewedLabel}</span> : null}</dd>
              ) : (
                <dd className={styles.statNote}>{views.note}</dd>
              )}
            </div>
            <div>
              <dt>Dates shared</dt>
              <dd>{publication.milestoneCount}</dd>
            </div>
          </dl>
          <span className={styles.status} data-live={live ? "true" : undefined}>
            {publicationStateLabel(effectivePublicationState(publication))}
          </span>
          <Link className={styles.manage} href={shareHref}>Manage sharing</Link>
        </div>
      </div>

      <div className={styles.canvas}>
        <M4Timeline
          dto={timeline}
          options={options}
          viewSwitch={<M4Brand />}
          onEdit={settingsAvailable ? openSettings : null}
          editHref={settingsAvailable ? null : planHref}
          previewNote="This is the shared page as guests see it. Nothing here can be changed by them."
        />
      </div>

      <section id="guest-phone-preview" className={styles.phoneSection} aria-labelledby="phone-preview-heading">
        <div className={styles.phoneCopy}>
          <h2 id="phone-preview-heading">On a phone</h2>
          <p>The guest view at a phone’s width, the way most guests open it. Scroll it and try the controls.</p>
          <p className={styles.phoneNote}>Previewing never adds a view.</p>
        </div>
        <TimelinePhonePreview timeline={timeline} label="Guest phone preview" />
      </section>
    </div>
  );
}
