"use client";

import { useMemo } from "react";
import Link from "next/link";
import { M4Brand, M4Timeline } from "@/modules/timeline/components/m4/m4-timeline";
import type { M4Options } from "@/modules/timeline/components/m4/m4-model";
import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import styles from "./current-project-preview.module.css";

/**
 * The plan as it stands, in Master 4's guest view, before anything is
 * published. `privatePreview` keeps it inert: no calendar, no follow signup,
 * no share, and no view counting (that lives only on the shared route).
 * The page's one h1 is the timeline's own name, inside M4Timeline.
 */
export function CurrentProjectPreviewView({ timeline, backHref, noBigDay = false, canEdit = false }: { timeline: AudienceTimelineDto; /** The plan has never said which date is its big day. */ noBigDay?: boolean; backHref: string; canEdit?: boolean }) {
  const options = useMemo<M4Options>(() => ({ viewer: "guest", noBigDay }), [noBigDay]);
  const edit = () => {
    const details = document.getElementById("timeline-presentation-settings");
    if (!(details instanceof HTMLDetailsElement)) return;
    details.open = true;
    details.scrollIntoView({ block: "start" });
    details.querySelector<HTMLElement>('select, input:not([type="hidden"]), textarea')?.focus();
  };
  return <section data-timeline-module className={styles.page} aria-label="Current private Timeline preview">
    <div className={styles.header} role="note">
      <div><p className={styles.title}>Private preview</p><p>The current plan, as guests would see it. This preview does not publish or change any shared page.</p></div>
      <div className={styles.actions}>
        {canEdit ? <button type="button" onClick={edit}>Edit page details</button> : null}
        <Link href={backHref}>Back to timeline</Link>
      </div>
    </div>
    <M4Timeline dto={timeline} options={options} viewSwitch={<M4Brand />} privatePreview />
  </section>;
}
