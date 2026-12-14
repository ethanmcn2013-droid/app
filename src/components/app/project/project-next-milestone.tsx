"use client";

/**
 * The next date on one Project's page, with a compact rail of the dates
 * around it. States follow Master 4 (see `src/lib/projects/project-page.ts`):
 * done, passed, next (or today), upcoming.
 *
 * The rail runs across on a wide card and down on a narrow one, from the
 * same list, so a screen reader hears one ordered list either way. Shape
 * carries each state as well as colour: a check for done, a ring with a gap
 * for passed, a filled dot with a halo for next, an empty ring for upcoming.
 *
 * Tailwind over v3 tokens, no CSS module: `project-overview.tsx` imports this
 * and is bundled standalone by the wedding-date browser check.
 */

import Link from "next/link";
import { railWindow, type PlanMark, type PlanMarkState, type ProjectPlan } from "@/lib/projects/project-page";
import { isTimelineOnlyDateId } from "@/lib/projects/project-date-ref";

const CARD =
  "overflow-hidden rounded-[var(--v3-radius-lg)] border border-[color:var(--v3-border)] bg-[var(--v3-surface)] [box-shadow:var(--v3-shadow-1)]";
const CARD_LINK =
  "inline-flex items-center gap-1 rounded-[var(--v3-radius-sm)] text-[12.5px] font-medium text-[color:var(--v3-text-2)] transition-colors hover:text-[color:var(--v3-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--v3-accent)]";

const STATE_WORD: Readonly<Record<PlanMarkState, string>> = {
  done: "Done",
  passed: "Passed, not done",
  next: "Next",
  today: "Today",
  upcoming: "Still to come",
};

function MarkDot({ state }: { state: PlanMarkState }) {
  if (state === "done") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="text-[color:var(--v3-text-3)]">
        <circle cx="8" cy="8" r="7" fill="currentColor" />
        <path d="m5.2 8.2 1.9 1.9 3.7-4" fill="none" stroke="var(--v3-surface)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (state === "passed") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="text-[color:var(--v3-danger)]">
        <circle cx="8" cy="8" r="7" fill="var(--v3-surface)" />
        <circle cx="8" cy="8" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="27 9" />
      </svg>
    );
  }
  if (state === "next" || state === "today") {
    return (
      <span className="relative grid size-4 place-items-center" aria-hidden="true">
        <span className="absolute inset-[-4px] rounded-full bg-[var(--v3-accent-soft)] motion-safe:animate-[project-next-halo_2.4s_var(--v3-ease)_infinite]" />
        <span className="relative size-3 rounded-full bg-[var(--v3-accent)] ring-2 ring-[color:var(--v3-surface)]" />
      </span>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="text-[color:var(--v3-border-strong)]">
      <circle cx="8" cy="8" r="7" fill="var(--v3-surface)" />
      <circle cx="8" cy="8" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function RailMark({ mark, href }: { mark: PlanMark; href: string }) {
  const isNext = mark.state === "next" || mark.state === "today";
  return (
    <li className="relative min-w-0">
      <Link
        href={href}
        className="group relative flex min-h-[44px] items-start gap-3 rounded-[var(--v3-radius)] px-1 py-1.5 focus-visible:outline-none focus-visible:[box-shadow:0_0_0_2px_var(--v3-accent)] @min-[560px]:flex-col @min-[560px]:items-center @min-[560px]:gap-2 @min-[560px]:px-1.5 @min-[560px]:text-center"
        aria-label={`${mark.title}, ${mark.dateLabel}. ${STATE_WORD[mark.state]}`}
      >
        <span className="relative z-[1] mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[var(--v3-surface)] @min-[560px]:mt-0">
          <MarkDot state={mark.state} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 @min-[560px]:w-full @min-[560px]:items-center">
          <span
            className={
              "text-[12px] font-medium tabular-nums " +
              (isNext
                ? "text-[color:var(--v3-accent-text)]"
                : mark.state === "passed"
                  ? "text-[color:var(--v3-danger-text)]"
                  : "text-[color:var(--v3-text-3)]")
            }
          >
            {mark.state === "today" ? "Today" : mark.dateLabel}
          </span>
          <span
            className={
              "line-clamp-2 text-[12.5px] leading-snug transition-colors group-hover:text-[color:var(--v3-text)] " +
              (isNext ? "font-medium text-[color:var(--v3-text)]" : mark.state === "done" ? "text-[color:var(--v3-text-3)]" : "text-[color:var(--v3-text-2)]")
            }
          >
            {mark.title}
          </span>
        </span>
      </Link>
    </li>
  );
}

export function ProjectNextMilestone({
  plan,
  planHref,
  taskHref,
  headingLevel,
}: {
  plan: ProjectPlan | null;
  planHref: string;
  taskHref: (taskId: string) => string;
  headingLevel: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const next = plan?.next ?? null;
  const window = plan ? railWindow(plan, 6) : null;
  const counts = plan?.counts;
  // A date that lives only on the plan has no task to open.
  const dateHref = (id: string) => (isTimelineOnlyDateId(id) ? planHref : taskHref(id));
  // A partial read is never counted.
  const partial = Boolean(plan?.truncated);
  const summary = counts && !partial
    ? [
        counts.done > 0 ? `${counts.done} done` : null,
        counts.passed > 0 ? `${counts.passed} passed` : null,
        counts.toCome > 0 ? `${counts.toCome} to come` : null,
      ].filter(Boolean).join(" · ")
    : "";

  return (
    <section aria-labelledby="project-next-title" className={CARD}>
      <div className="flex min-h-[48px] items-center justify-between gap-3 px-4 pb-2 pt-3">
        <Heading id="project-next-title" className="flex items-center gap-2 text-[14px] font-semibold text-[color:var(--v3-text)]">
          Next date
        </Heading>
        <Link href={planHref} className={CARD_LINK}>
          Open the plan <span aria-hidden="true">→</span>
        </Link>
      </div>

      {!plan || !plan.known ? (
        <p className="px-4 pb-4 pt-1 text-[13px] leading-relaxed text-[color:var(--v3-text-3)]">
          Dates couldn’t be loaded. Try again.
        </p>
      ) : plan.marks.length === 0 ? (
        <p className="px-4 pb-4 pt-1 text-[13px] leading-relaxed text-[color:var(--v3-text-3)]">
          {partial ? "Some dates couldn’t be loaded. Try again." : "No dates yet."}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2 px-4 pb-3">
            {next ? (
              <>
                <p className="text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[color:var(--v3-text)] md:text-[32px]">
                  {next.countdown}
                </p>
                <div className="min-w-0 pb-0.5">
                  <Link
                    href={dateHref(next.id)}
                    className="block truncate text-[14px] font-medium text-[color:var(--v3-text)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--v3-accent)]"
                  >
                    {next.title}
                  </Link>
                  <p className="mt-0.5 text-[12.5px] tabular-nums text-[color:var(--v3-text-3)]">
                    {next.dateLabel}
                    
                  </p>
                </div>
              </>
            ) : (
              <div className="pb-0.5">
                <p className="text-[15px] font-semibold text-[color:var(--v3-text)]">Nothing ahead on the plan</p>
                {/* A partial read says so once, below, and counts nothing here. */}
                {partial ? null : (
                  <p className="mt-0.5 text-[12.5px] text-[color:var(--v3-text-3)]">
                    {counts && counts.passed > 0
                      ? `${counts.passed === 1 ? "One date has" : `${counts.passed} dates have`} passed without being marked done.`
                      : "Every date is behind you."}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* One date needs no rail: the line above already says it. */}
          {window && window.marks.length > 1 ? (
            <div className="border-t border-[color:var(--v3-border)] px-3 pb-3 pt-3">
              <div className="relative">
                {/* The line the marks sit on: down the left on a narrow card, across on a wide one. */}
                <span
                  aria-hidden="true"
                  className="absolute bottom-4 left-[13px] top-4 w-px bg-[var(--v3-border-strong)] @min-[560px]:left-[calc(100%/var(--rail-n)/2)] @min-[560px]:right-[calc(100%/var(--rail-n)/2)] @min-[560px]:top-[16px] @min-[560px]:bottom-auto @min-[560px]:h-px @min-[560px]:w-auto"
                  style={{ ["--rail-n" as string]: window.marks.length }}
                />
                <ol
                  aria-label="Dates on the plan"
                  className="relative grid gap-0.5 @min-[560px]:grid-flow-col @min-[560px]:auto-cols-fr @min-[560px]:gap-1"
                >
                  {window.marks.map((mark) => (
                    <RailMark key={mark.id} mark={mark} href={dateHref(mark.id)} />
                  ))}
                </ol>
              </div>
              {window.before > 0 || window.after > 0 || summary || partial ? (
                <p className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 px-1 text-[12px] tabular-nums text-[color:var(--v3-text-3)]">
                  <span>{partial ? "Some dates couldn’t be loaded. Try again." : summary}</span>
                  {window.before > 0 || window.after > 0 ? (
                    <span>
                      {[window.before > 0 ? `${window.before} earlier` : null, window.after > 0 ? `${window.after} later` : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  ) : null}
                </p>
              ) : null}
            </div>
          ) : partial ? (
            <p className="px-4 pb-3 text-[12px] text-[color:var(--v3-text-3)]">Some dates couldn’t be loaded. Try again.</p>
          ) : summary && plan.marks.length === 1 && !next ? (
            <p className="px-4 pb-3 text-[12px] tabular-nums text-[color:var(--v3-text-3)]">{summary}</p>
          ) : null}
        </>
      )}
    </section>
  );
}
