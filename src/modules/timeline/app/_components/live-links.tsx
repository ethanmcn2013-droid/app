"use client";

/**
 * The pages still live in a project with no timeline left. Links are normally
 * turned off from a timeline's Share, and here there is no timeline to open,
 * so this is the one place left to do it. Asked once more before it happens,
 * in the same words as Share.
 */

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { formatLongDay } from "@/lib/projects/project-portfolio-scale";
import { SHARE_COPY } from "@/modules/timeline/components/share/share-model";
import { unpublishAudiencePublicationAction } from "@/modules/timeline/server/actions/audience-timeline";
import styles from "./live-links.module.css";

export type LiveLink = Readonly<{ publicationId: string; label: string; dateCount: number; /** `YYYY-MM-DD`. */ sharedOn: string | null }>;

const FAILED = "That did not save. The link is still on.";

export function LiveLinks({ workspaceSlug, links, today }: { workspaceSlug: string; links: readonly LiveLink[]; today: string }) {
  const id = useId();
  const router = useRouter();
  const rootRef = useRef<HTMLElement>(null);
  const saidRef = useRef<HTMLParagraphElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const [off, setOff] = useState<readonly string[]>([]);
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => { if (asking) keepRef.current?.focus({ preventScroll: true }); }, [asking]);

  const left = links.filter((link) => !off.includes(link.publicationId));
  const keep = () => {
    if (busy) return;
    const was = asking;
    setAsking(null);
    setProblem(null);
    requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>(`[data-link="${CSS.escape(was ?? "")}"]`)?.focus({ preventScroll: true }));
  };
  const turnOff = async (publicationId: string) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const form = new FormData();
      form.set("workspaceSlug", workspaceSlug);
      form.set("publicationId", publicationId);
      const result = await unpublishAudiencePublicationAction({ status: "idle" }, form);
      if (result.status !== "success") { setProblem(result.message ?? FAILED); return; }
      setOff((all) => [...all, publicationId]);
      setAsking(null);
      requestAnimationFrame(() => saidRef.current?.focus({ preventScroll: true }));
      router.refresh();
    } catch {
      setProblem(FAILED);
    } finally {
      setBusy(false);
    }
  };

  if (links.length === 0 && off.length === 0) return null;
  return (
    <section ref={rootRef} className={styles.links} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>{left.length > 0 ? "Still shared" : "Nothing is shared"}</h2>
      {left.length > 0 ? <p>Anyone with {left.length === 1 ? "this link" : "one of these links"} can open the page, though its timeline is gone.</p> : null}
      <p ref={saidRef} role="status" tabIndex={-1} className={styles.said}>{off.length > 0 ? "That link is off." : ""}</p>
      {left.length > 0 ? (
        <ul>
          {left.map((link) => (
            <li key={link.publicationId}>
              <div className={styles.row}>
                <span>
                  {link.label}
                  <small>{link.dateCount} {link.dateCount === 1 ? "date" : "dates"}{link.sharedOn ? `, shared ${formatLongDay(link.sharedOn, today)}` : ""}</small>
                </span>
                {asking === link.publicationId ? null : (
                  <button type="button" data-link={link.publicationId} aria-label={`${SHARE_COPY.olderOff} ${link.label}`} disabled={busy} onClick={() => { setProblem(null); setAsking(link.publicationId); }}>{SHARE_COPY.olderOff}</button>
                )}
              </div>
              {asking === link.publicationId ? (
                <div
                  role="group"
                  aria-labelledby={`${id}-ask`}
                  className={styles.ask}
                  onKeyDown={(event: KeyboardEvent) => {
                    if (event.key !== "Escape") return;
                    event.preventDefault();
                    keep();
                  }}
                >
                  <p id={`${id}-ask`}>{SHARE_COPY.olderOffHelp}</p>
                  {problem ? <p role="alert" className={styles.problem}>{problem}</p> : null}
                  <div className={styles.pair}>
                    <button ref={keepRef} type="button" onClick={keep}>{SHARE_COPY.olderKeep}</button>
                    <button type="button" data-solid="" aria-describedby={`${id}-ask`} aria-busy={busy || undefined} onClick={() => void turnOff(link.publicationId)}>{busy ? SHARE_COPY.turningOff : SHARE_COPY.olderOff}</button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
