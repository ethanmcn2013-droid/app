"use client";

/**
 * The plan's default view: Master 4's "couple's view" of the plan as it
 * stands, with Preview as a guest in place (the app shell stays), Edit
 * timeline into the editor, and Share through the existing share sheet,
 * because sharing here publishes a real link.
 */

import { useState, type ReactNode } from "react";
import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { M4Timeline } from "@/modules/timeline/components/m4/m4-timeline";
import type { M4Options } from "@/modules/timeline/components/m4/m4-model";
import { ShareSheet } from "./v3/share-sheet";
import type { SharePublicationSummary } from "./v3/share-state";
import styles from "@/modules/timeline/components/m4/m4.module.css";

export type M4OwnerViewProps = Readonly<{
  dto: AudienceTimelineDto;
  options: M4Options;
  viewSwitch: ReactNode;
  editHref: string | null;
  startInPreview: boolean;
  previewNote: string;
  share: Readonly<{
    workspaceSlug: string;
    planName: string;
    todayIso: string;
    publication: SharePublicationSummary | null;
    manageHref: string;
    previewHref: string;
    canManage: boolean;
    canPublish: boolean;
  }>;
}>;

function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <path d="M12 3v12" /><path d="M7.5 7.5L12 3l4.5 4.5" /><path d="M8 11H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 18 11h-2" />
    </svg>
  );
}

export function M4OwnerView({ dto, options, viewSwitch, editHref, startInPreview, previewNote, share }: M4OwnerViewProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <M4Timeline
        dto={dto}
        options={options}
        viewSwitch={viewSwitch}
        editHref={editHref}
        startInPreview={startInPreview}
        previewNote={previewNote}
        shareControl={
          <button type="button" className={styles.btnOutline} onClick={() => setOpen(true)} aria-haspopup="dialog">
            <ShareIcon />
            <span>Share<span className={styles.long}> this timeline</span></span>
          </button>
        }
      />
      <ShareSheet open={open} onClose={() => setOpen(false)} {...share} />
    </>
  );
}
