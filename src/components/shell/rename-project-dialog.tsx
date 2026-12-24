"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import { useWaitingRouter } from "@/lib/connection/navigation-wait";
import { isDemoMode } from "@/lib/access-mode";
import { PROJECT_ROWS_CHANGED_EVENT } from "@/lib/projects/project-appearance";
import type { ProjectId } from "@/lib/projects/project-ref";
import { splitWeddingPath, weddingKey, weddingSegment, weddingUrl } from "@/lib/projects/wedding-address";
import { renameProjectFromMenuAction } from "@/server/actions/project-menu";
import { useUnsavedWorkClaims } from "@/components/app/unsaved-work-context";
import { Dialog } from "@/components/primitives/dialog";
import { useToast } from "@/components/primitives/toast";
import styles from "./project-context-menu.module.css";

type RenameProps = {
  project: Readonly<{ id: ProjectId; name: string }>;
  /** A wedding nobody has named yet: there is no name to start from. */
  unnamed?: boolean;
  /** Must keep its identity while the box is open: the dialog sets focus again when it changes. */
  onClose: () => void;
  onSaved?: () => void;
};

/** The one box that changes a project's name: "Rename" in its menu, "Name your wedding" in the sidebar. */
export function RenameProjectDialog({ open, ...props }: RenameProps & { open: boolean }) {
  const { project, unnamed, onClose } = props;
  const savingRef = useRef(false);
  const close = useCallback(() => { if (!savingRef.current) onClose(); }, [onClose]);
  return (
    <Dialog open={open} onClose={close} ariaLabel={unnamed ? "Name your wedding" : `Rename ${project.name}`} width={420} motionMode="instant">
      <RenameForm {...props} savingRef={savingRef} />
    </Dialog>
  );
}

function RenameForm({ project, unnamed = false, onClose, onSaved, savingRef }: RenameProps & { savingRef: React.RefObject<boolean> }) {
  const router = useWaitingRouter();
  const claims = useUnsavedWorkClaims();
  const { toast } = useToast();
  const [name, setName] = useState(unnamed ? "" : project.name);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  /**
   * With this project on screen, the address follows its new name. That draws
   * the page again, so a half-finished draft keeps the old one, which still
   * opens.
   */
  const renamed = (newName: string) => {
    window.dispatchEvent(new Event(PROJECT_ROWS_CHANGED_EVENT));
    const { pathname, search, hash } = window.location;
    const { wedding, page } = splitWeddingPath(pathname);
    if (isDemoMode() || claims.length || weddingKey(wedding) !== weddingKey(weddingSegment(project))) router.refresh();
    else router.replace(weddingUrl({ id: project.id, name: newName }, `${page}${search}${hash}`), { scroll: false });
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current || !name.trim()) return;
    savingRef.current = true;
    setFailed(false);
    startTransition(async () => {
      try {
        await renameProjectFromMenuAction(project.id, name);
      } catch {
        return setFailed(true);
      } finally {
        savingRef.current = false;
      }
      onSaved?.();
      onClose();
      renamed(name.trim());
      toast(unnamed ? "Name saved" : "Project renamed");
    });
  };

  return (
    <div className={styles.panel}>
      <button type="button" data-dialog-skip-focus="" disabled={pending} className={styles.close} onClick={onClose} aria-label="Close without saving">Close</button>
      <form onSubmit={save}>
        <h2>{unnamed ? "Name your wedding" : "Rename project"}</h2>
        <label>
          {unnamed ? "What should we call your wedding?" : "Project name"}
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={unnamed ? "Aoife & Conor" : undefined}
            maxLength={80}
            autoComplete="off"
            required
            disabled={pending}
          />
        </label>
        <button className={styles.save} type="submit" disabled={pending || !name.trim()}>{pending ? "Saving…" : "Save"}</button>
      </form>
      {failed ? <p className={styles.error} role="alert">That didn’t save. Try again.</p> : null}
    </div>
  );
}
