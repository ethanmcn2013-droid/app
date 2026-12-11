"use client";

import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { M4Brand, M4Timeline } from "@/modules/timeline/components/m4/m4-timeline";
import type { M4Options } from "@/modules/timeline/components/m4/m4-model";
import styles from "./timeline-phone-preview.module.css";

export type TimelinePhonePreviewProps = Readonly<{
  timeline: AudienceTimelineDto;
  className?: string;
  label?: string;
}>;

const GUEST: M4Options = { viewer: "guest" };

/**
 * An owner-only phone preview. It renders Master 4's guest view itself, the
 * same component `/s/[token]` renders, at a 390px phone width, so it takes the
 * single-column layout. Never a screenshot or a second implementation.
 * Tracking belongs to the shared route, so mounting this cannot add a view.
 */
export function TimelinePhonePreview({
  timeline,
  className,
  label = "Phone preview",
}: TimelinePhonePreviewProps) {
  return (
    <section
      className={[styles.preview, className].filter(Boolean).join(" ")}
      aria-label={`${label} of ${timeline.label}`}
      data-timeline-phone-preview
    >
      <header className={styles.previewHeader}>
        <span>{label}</span>
        <span>Guest view</span>
      </header>
      <div className={styles.device}>
        <div className={styles.screen}>
          <M4Timeline dto={timeline} options={GUEST} viewSwitch={<M4Brand />} />
        </div>
      </div>
      <p className={styles.previewNote}>
        The same page your guests open, at a phone’s width. Previewing it never adds a view.
      </p>
    </section>
  );
}
