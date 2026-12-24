"use client";

import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { Lockup } from "@/components/brand/lockup";
import { M4Timeline } from "@/modules/timeline/components/m4/m4-timeline";
import type { M4Options } from "@/modules/timeline/components/m4/m4-model";
import type { M4Photo } from "@/modules/timeline/components/m4/m4-photo-model";
import { useMemo } from "react";
import styles from "./timeline-phone-preview.module.css";

export type TimelinePhonePreviewProps = Readonly<{
  timeline: AudienceTimelineDto;
  /** The pictures, by the ids the page uses. */
  photos?: Readonly<Record<string, M4Photo>>;
  className?: string;
  label?: string;
}>;

/**
 * An owner-only phone preview. It renders Master 4's guest view itself, the
 * same component `/s/[token]` renders, at a 390px phone width, so it takes the
 * single-column layout. Never a screenshot or a second implementation.
 * Tracking belongs to the shared route, so mounting this cannot add a view.
 */
export function TimelinePhonePreview({
  timeline,
  photos,
  className,
  label = "Phone preview",
}: TimelinePhonePreviewProps) {
  const options = useMemo<M4Options>(() => ({ viewer: "guest", photos }), [photos]);
  return (
    <section
      className={[styles.preview, className].filter(Boolean).join(" ")}
      aria-label={`${label} of ${timeline.label}`}
      data-timeline-phone-preview
    >
      <div className={styles.device}>
        <div className={styles.screen} data-phone-screen="">
          <M4Timeline dto={timeline} options={options} viewSwitch={<Lockup />} />
        </div>
      </div>
      <p className={styles.previewNote}>
        The page your guests open. Looking at it here never counts as a view.
      </p>
    </section>
  );
}
