/**
 * Project Finale: the Summary, on screen and in print.
 *
 * One document for both. The figures are read from the latest completion
 * record, frozen when the owner completed the Project, so this page and the
 * finale always agree. The indigo moment here is the closed mark: whole,
 * because the work is.
 */

import Link from "next/link";
import { metricTiles } from "@/lib/projects/completion-metrics";
import { completionRowWords, milestoneWords, spanWords, summaryStanding } from "@/lib/projects/completion-summary-copy";
import type { CompletionSummaryView } from "@/server/projects/completion-summary";
import styles from "./completion-summary.module.css";

export function CompletionSummary({
  view,
  variant = "screen",
  boardHref,
  pdfHref,
}: {
  view: CompletionSummaryView;
  variant?: "screen" | "print";
  boardHref?: string;
  pdfHref?: string;
}) {
  const latest = view.completions[0] ?? null;
  const tiles = latest ? metricTiles(latest.metrics) : [];
  const standing = summaryStanding(view.completions, view.completed);
  const whole = Boolean(latest && view.completed && !latest.reopenedAt);

  return (
    <article className={styles.summary} data-variant={variant} data-project-summary="" aria-labelledby="summary-title">
      <header className={styles.head}>
        <svg className={styles.mark} viewBox="0 0 40 40" aria-hidden="true" data-whole={whole ? "" : undefined}>
          <circle className={styles.ring} cx="20" cy="20" r="16" />
          <circle className={styles.dot} cx="20" cy="20" r="5" />
        </svg>
        <div className={styles.titles}>
          <p className={styles.kicker}>Project summary</p>
          <h1 id="summary-title" className={styles.title}>{view.projectName}</h1>
          <p className={styles.standing} data-summary-standing="">{standing}</p>
        </div>
        {variant === "screen" ? (
          <div className={styles.actions}>
            {latest && pdfHref ? (
              <a href={pdfHref} target="_blank" rel="noopener" className={styles.primary} data-act="summary-pdf">
                Download PDF
              </a>
            ) : null}
            {boardHref ? (
              <Link href={boardHref} className={styles.secondary} data-act="summary-board">
                Back to the project
              </Link>
            ) : null}
          </div>
        ) : null}
      </header>

      {latest ? (
        <>
          <section className={styles.section} aria-labelledby="summary-figures">
            <h2 id="summary-figures" className={styles.label}>What was finished</h2>
            <ul className={styles.figures} data-summary-metrics="">
              {tiles.map((t) => (
                <li key={t.key} className={styles.figure}>
                  <span className={styles.value}>{t.value.toLocaleString("en-IE")}</span>
                  <span className={styles.caption}>{t.label}</span>
                </li>
              ))}
            </ul>
            <p className={styles.span}>{spanWords(latest.metrics.startedAt, latest.metrics.completedAt)}</p>
          </section>

          <div className={styles.columns}>
            <section className={styles.section} aria-labelledby="summary-milestones">
              <h2 id="summary-milestones" className={styles.label}>Milestones</h2>
              {view.milestones.length ? (
                <ul className={styles.rows} data-summary-milestones="">
                  {view.milestones.map((m) => (
                    <li key={m.id} className={styles.row}>
                      <span className={styles.state} data-done={m.doneAt ? "" : undefined} aria-hidden="true" />
                      <span className={styles.rowMain}>
                        <span className={styles.rowTitle}>{m.title}</span>
                        <span className={styles.rowMeta}>{milestoneWords(m)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.quiet}>No milestones were set for this project.</p>
              )}
            </section>

            <section className={styles.section} aria-labelledby="summary-people">
              <h2 id="summary-people" className={styles.label}>People involved</h2>
              {view.people.length ? (
                <ul className={styles.people} data-summary-people="">
                  {view.people.map((p) => (
                    <li key={p.id} className={styles.person}>
                      <span className={styles.initials} aria-hidden="true">{p.initials}</span>
                      <span>{p.name}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.quiet}>The activity log has no one on record for this project.</p>
              )}
            </section>
          </div>

          <section className={styles.section} aria-labelledby="summary-history">
            <h2 id="summary-history" className={styles.label}>
              Every completion <span className={styles.count}>{view.completions.length}</span>
            </h2>
            <ol className={styles.rows} data-summary-history="">
              {view.completions.map((r) => {
                const words = completionRowWords(r, r.completedByName);
                return (
                  <li key={r.id} className={styles.row} data-completion={r.sequence}>
                    <span className={styles.seq} aria-hidden="true">{r.sequence}</span>
                    <span className={styles.rowMain}>
                      <span className={styles.rowTitle}>{words.title}</span>
                      <span className={styles.rowMeta}>
                        {r.metrics.tasks.toLocaleString("en-IE")} {r.metrics.tasks === 1 ? "task" : "tasks"}. {words.detail}.
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      ) : (
        <section className={styles.empty}>
          <p className={styles.emptyTitle}>Nothing to sum up yet.</p>
          <p className={styles.quiet}>When every task is done, an owner completes the project from the board. Its summary is kept here, through every reopening.</p>
        </section>
      )}

      {variant === "print" ? <p className={styles.foot}>Signal Studio</p> : null}
    </article>
  );
}
