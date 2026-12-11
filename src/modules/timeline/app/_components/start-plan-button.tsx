"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createProjectAction } from "@/modules/timeline/server/actions/workspaces";
import { planSlugFor } from "@/modules/timeline/lib/reserved-slugs";
import { buildTimelineProjectHref } from "@/modules/timeline/lib/project-switcher-model";
import styles from "./timeline-index.module.css";

/**
 * A Project with no plan yet gets one from its own name: no second naming
 * step, no slug field. The existing plan action makes it; the reader lands
 * in the new plan, where milestones are added.
 */
export function StartPlanButton({
  workspaceSlug,
  projectName,
  workspaceId,
  planningPeriodId,
}: {
  workspaceSlug: string;
  projectName: string;
  workspaceId?: string;
  planningPeriodId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function start() {
    setError(null);
    startTransition(async () => {
      const form = new FormData();
      form.set("name", projectName);
      form.set("slug", planSlugFor(projectName));
      try {
        const result = await createProjectAction(workspaceSlug, form);
        if ("error" in result) {
          setError(result.error ?? "The plan couldn’t be started. Try again in a moment.");
          return;
        }
        router.replace(buildTimelineProjectHref(result.slug, { workspaceId, planningPeriodId }));
      } catch {
        setError("The plan couldn’t be started. Try again in a moment.");
      }
    });
  }

  return (
    <>
      <button type="button" className={styles.primary} onClick={start} disabled={pending} aria-busy={pending || undefined}>
        {pending ? "Starting the plan…" : "Start the plan"}
      </button>
      {error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}
    </>
  );
}
