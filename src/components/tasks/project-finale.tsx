"use client";

/**
 * The project-level end of the board ladder.
 *
 *   open, every task done  the "You've done it" bar, with Complete project for owners
 *   completing             the server writes the record; only then does the finale play
 *   completed              a quiet line with the date and Reopen project for owners
 *
 * Nothing celebrates before the server confirms. A refusal ("One task changed
 * while you were finishing") leaves the bar in place with the reason.
 */

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useActiveWorkspace } from "@/lib/domain-context";
import { useWeddingUrl } from "@/components/app/use-wedding-url";
import { PROJECT_SUMMARY_PATH } from "@/lib/product-urls";
import { completionHistoryLine } from "@/lib/projects/completion-metrics";
import { eligibilityFingerprint } from "@/lib/projects/completion-eligibility";
import { completeProjectAction, listProjectCompletionsAction, reopenProjectAction } from "@/server/actions/project-completion";
import type { CompletionRecord } from "@/server/projects/completion";
import { useToast } from "@/components/primitives/toast";
import { FinaleOverlay } from "@/components/finale/finale-overlay";
import { FinishedBar } from "./finished-bar";
import { useSurface } from "./surface";
import { Button } from "./ui";
import styles from "./finished-bar.module.css";

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2)}`);

export function ProjectFinale() {
  const surface = useSurface();
  const workspace = useActiveWorkspace();
  const router = useRouter();
  const { toast } = useToast();
  const summaryHref = useWeddingUrl()(PROJECT_SUMMARY_PATH);
  const projectId = workspace?.id ?? null;
  const [records, setRecords] = useState<CompletionRecord[] | null>(null);
  const [playing, setPlaying] = useState<CompletionRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const opener = useRef<HTMLElement | null>(null);

  // The fingerprint of what the owner sees; one idempotency key per fingerprint,
  // so a double press or a retry after a dropped response cannot duplicate.
  const fingerprint = useMemo(
    () => eligibilityFingerprint(surface.all.flatMap((t) => [
      { id: t.id, done: surface.isDone(t) },
      ...t.subtasks.map((s) => ({ id: s.id, parentId: t.id, done: s.completed })),
    ])),
    [surface],
  );
  const attempt = useMemo(() => ({ fingerprint, key: newKey() }), [fingerprint]);

  useEffect(() => {
    if (!projectId) return;
    let live = true;
    listProjectCompletionsAction(projectId).then((list) => { if (live) setRecords(list); }, () => { if (live) setRecords([]); });
    return () => { live = false; };
  }, [projectId]);

  const latest = records?.[0] ?? null;
  const completed = Boolean(latest && !latest.reopenedAt);

  const complete = useCallback(() => {
    if (!projectId || pending) return;
    opener.current = document.activeElement as HTMLElement | null;
    setError(null);
    const key = attempt.key;
    start(async () => {
      const result = await completeProjectAction({ projectId, idempotencyKey: key, fingerprint, taskCount: surface.all.length });
      if (!result.ok) { setError(result.message); return; }
      setRecords((list) => [result.record, ...(list ?? []).filter((r) => r.id !== result.record.id)]);
      setPlaying(result.record);
    });
  }, [projectId, pending, fingerprint, attempt, surface.all.length]);

  const close = useCallback(() => {
    setPlaying(null);
    router.refresh();
    window.requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-completed-bar] button, [data-moment-headline]")?.focus({ preventScroll: true }));
  }, [router]);

  const reopen = useCallback(() => {
    if (!projectId || pending) return;
    start(async () => {
      const result = await reopenProjectAction(projectId);
      if (!result.ok) { toast(result.message, { tone: "error" }); return; }
      setRecords((list) => (list ?? []).map((r, i) => (i === 0 && !r.reopenedAt ? { ...r, reopenedAt: new Date().toISOString() } : r)));
      toast("Project reopened. Its completion record is kept.");
      router.refresh();
    });
  }, [projectId, pending, router, toast]);

  if (!projectId) return null;
  return (
    <>
      {completed && latest ? (
        <div className={styles.bar} role="region" aria-label="Project completed" data-completed-bar="">
          <p className={styles.words}>
            <strong>Completed</strong>{" "}
            <span>{completionHistoryLine(records!.length, latest.completedAt).replace(/^Completed /, "")}</span>
          </p>
          <a className={styles.link} href={summaryHref}>See the summary</a>
          {surface.canManage ? <Button variant="ghost" onClick={reopen} disabled={pending}>{pending ? "Reopening…" : "Reopen project"}</Button> : null}
        </div>
      ) : (
        <FinishedBar onComplete={complete} pending={pending} error={error} />
      )}
      {playing ? <FinaleOverlay metrics={playing.metrics} summaryHref={summaryHref} onClose={close} /> : null}
    </>
  );
}
