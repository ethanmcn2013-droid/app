"use client";

import { useActionState } from "react";
import { setShareLinkEndAction, type AudienceActionState } from "@/modules/timeline/server/actions/audience-timeline";
import { ActionNotice, fieldClass, quietButton } from "./share-controls";
import styles from "./artifact-studio.module.css";

const INITIAL: AudienceActionState = { status: "idle" };

/** The last day the shared link works. Optional, and the link itself never changes. */
export function LinkEndForm({ workspaceSlug, publicationId, endsOn, timezone }: {
  workspaceSlug: string;
  publicationId: string;
  endsOn: string | null;
  timezone: string;
}) {
  const [state, action, pending] = useActionState(setShareLinkEndAction, INITIAL);
  return (
    <details id="timeline-link-end" className={styles.linkEnd}>
      <summary>Link end date</summary>
      <p>The link works until you turn off sharing. To stop it sooner, choose the last day it should work. Leave it empty for no end date.</p>
      <form action={action}>
        <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
        <input type="hidden" name="publicationId" value={publicationId} />
        <label>
          Last day the link works
          <input key={endsOn ?? ""} type="date" name="endsOn" defaultValue={endsOn ?? ""} className={fieldClass} aria-describedby="timeline-link-end-zone" />
        </label>
        <p id="timeline-link-end-zone">It stops at the end of that day in {timezone}.</p>
        <button type="submit" disabled={pending} className={quietButton}>{pending ? "Saving…" : "Save end date"}</button>
        <ActionNotice state={state} />
      </form>
    </details>
  );
}
