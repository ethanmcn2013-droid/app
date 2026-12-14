"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { deleteOrphanTimelinesAction } from "@/modules/timeline/server/actions/orphan-timelines";
import styles from "./orphan-timelines.module.css";

type Timeline = Readonly<{ slug: string; name: string }>;

const FAILED = "That did not finish. Try again.";

/** One quiet line, then a plain question that names what goes. The line leaves with the timelines. */
export function OrphanTimelinesNotice({ timelines }: { timelines: readonly Timeline[] }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const question = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const wasAsking = useRef(false);
  const one = timelines.length === 1;

  useEffect(() => {
    if (asking) question.current?.focus();
    else if (wasAsking.current) opener.current?.focus();
    wasAsking.current = asking;
  }, [asking]);

  const remove = () =>
    startTransition(async () => {
      setError(null);
      try {
        const result = await deleteOrphanTimelinesAction(timelines.map((timeline) => timeline.slug));
        if ("error" in result) setError(result.error);
        else setAsking(false);
      } catch {
        setError(FAILED);
      }
    });

  return (
    <section className={styles.notice} aria-label="Timelines from deleted projects">
      {asking ? (
        <>
          <p ref={question} tabIndex={-1} className={styles.question}>
            {one ? "Delete this timeline for good?" : `Delete these ${timelines.length} timelines for good?`}
          </p>
          <ul className={styles.names}>
            {timelines.map((timeline) => <li key={timeline.slug}>{timeline.name}</li>)}
          </ul>
          <p className={styles.text}>
            {one ? "Its" : "Their"} dates and photos go too, and any shared link stops working. This can’t be undone.
          </p>
          <div className={styles.actions}>
            <button type="button" className={styles.button} disabled={pending} onClick={() => { setError(null); setAsking(false); }}>
              {one ? "Keep it" : "Keep them"}
            </button>
            <button type="button" className={`${styles.button} ${styles.danger}`} disabled={pending} onClick={remove}>
              {pending ? "Deleting…" : "Delete for good"}
            </button>
          </div>
        </>
      ) : (
        <p className={styles.text}>
          {one
            ? "1 timeline belongs to a project that was deleted."
            : `${timelines.length} timelines belong to projects that were deleted.`}{" "}
          <button ref={opener} type="button" className={styles.link} onClick={() => setAsking(true)}>
            {one ? "Delete it" : "Delete them"}
          </button>
        </p>
      )}
      {error ? <p role="alert" className={styles.error}>{error}</p> : null}
    </section>
  );
}
