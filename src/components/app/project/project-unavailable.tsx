import Link from "next/link";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";

/**
 * Missing, forbidden, deleted and malformed: one neutral answer. A caller who
 * names a Project they may not open learns nothing about whether it exists
 * (ADR 0001 §4).
 *
 * Renders inside the AMBIENT runtime mount — no `searchParams` — in both
 * flag states: the chrome around a refusal shows the Project the caller
 * actually has open, never the one the URL failed to name (D-022).
 */
export function ProjectUnavailable() {
  return (
    <TasksRuntimePageMount>
      <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
        <div className="text-[16px] font-semibold text-ink">Project unavailable</div>
        <div className="max-w-[34ch] text-[13px] text-ink-soft">
          This project may have been deleted, or the link is stale.
        </div>
        <Link
          href="/app/home"
          className="mt-2 text-[12.5px] text-ink-quiet underline underline-offset-2 transition-colors hover:text-ink-soft"
        >
          Go to Home
        </Link>
      </div>
    </TasksRuntimePageMount>
  );
}
