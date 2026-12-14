"use client";

import { useActionState, useState } from "react";
import { connectSuiteWorkspaceAction, type AudienceActionState } from "@/modules/timeline/server/actions/audience-timeline";
import { ActionNotice, fieldClass, quietButton } from "@/modules/timeline/app/audience/share-controls";
import styles from "./connect-project-form.module.css";

const INITIAL: AudienceActionState = { status: "idle" };

/**
 * For an empty timeline that belongs to no project yet. Once connected, the
 * project's dates come in and its day can be set, so this is never shown again.
 */
export function ConnectProjectForm({ workspaceSlug }: { workspaceSlug: string }) {
  const [state, action, pending] = useActionState(connectSuiteWorkspaceAction, INITIAL);
  // Held here, because React empties a form once its action settles and a refused ID should stay to be corrected.
  const [id, setId] = useState("");
  return (
    <details className={styles.connect} open={state.status === "error" || undefined}>
      <summary>Connect this timeline to a project</summary>
      <form action={action}>
        <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
        <label>
          Project ID
          <input name="suiteWorkspaceId" value={id} onChange={(event) => setId(event.target.value)} required maxLength={120} autoComplete="off" className={fieldClass} />
        </label>
        <p>Paste the project’s ID from Tasks. Names can change, so only the ID links the two.</p>
        <button type="submit" disabled={pending} className={quietButton}>{pending ? "Connecting…" : "Connect"}</button>
        <ActionNotice state={state} />
      </form>
    </details>
  );
}
