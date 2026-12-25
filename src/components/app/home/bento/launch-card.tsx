"use client";

/**
 * The launch countdown: the soonest Project with a target date leads, the
 * rest follow by date through the pager. Done against a straight-line plan,
 * stages on the baseline in their real state, and a footnote when another
 * launch is behind.
 *
 * The pager stays mounted across pages so keyboard focus never drops; only
 * the body below it is replaced, with a short slide in the arrow's direction.
 */

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ShellIcon } from "@/components/shell/shell-icons";
import { formatLongDay } from "@/lib/home/home-words";
import { launchAction, launchStatus, launchStatusTone, type LaunchView, type NextBigDay } from "@/lib/home/home-bento";
import { dayMonth, plural, prefersReducedMotion, rollNumber, shortDay, useHoverTips } from "./chart-kit";
import styles from "./home-bento.module.css";

type Props = Readonly<{
  launches: readonly LaunchView[];
  /** The soonest dated Project when no countdown chart can be drawn yet. */
  nextBigDay?: NextBigDay | null;
  hasProjects: boolean;
  /** Opens the current Project's page with its target date picker open. Null for whoever only reads the date there. */
  targetHref: string | null;
  createProjectHref: string;
}>;

export function LaunchCard({ launches, nextBigDay = null, hasProjects, targetHref, createProjectHref }: Props) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const bigRef = useRef<HTMLDivElement>(null);
  const shown = useRef<{ index: number; left: number | null }>({ index: 0, left: null });
  const focusTitle = useRef(false);
  const tipsRef = useHoverTips<HTMLElement>();
  const launch = launches[Math.min(index, launches.length - 1)];

  // All of it is true from the first picture on, also when Home is read again.
  // Only an arrow moves it: the new body slides in from its side, and the days
  // roll from the project they leave to the one they come to.
  useEffect(() => {
    const body = bodyRef.current, from = shown.current;
    shown.current = { index, left: launch?.daysLeft ?? null };
    if (from.index === index) return;
    if (body && !prefersReducedMotion()) {
      body.animate(
        [
          { opacity: 0, transform: `translateX(${14 * dir}px)` },
          { opacity: 1, transform: "none" },
        ],
        { duration: 240, easing: "cubic-bezier(.2,.7,.2,1)" },
      );
    }
    if (focusTitle.current) {
      focusTitle.current = false;
      body?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    }
    if (!launch || !bigRef.current) return;
    return rollNumber(bigRef.current, launch.daysLeft, from.left ?? launch.daysLeft, 0, 320);
  }, [index, dir, launch]);

  const go = (to: number, step: number, moveFocus = false) => {
    focusTitle.current = moveFocus;
    setDir(step);
    setIndex((to + launches.length) % launches.length);
  };

  // No countdown yet: a quiet tile, not the hero. The largest thing on Home
  // should be work, never a prompt to configure something (live QA H3).
  // A date but no tasks to chart yet (a wedding with only its date): count
  // down to it plainly, in the same quiet tile.
  if (!launch && nextBigDay) {
    return (
      <section className={`${styles.tile} ${styles.s7}`} aria-labelledby="home-launch-title">
        <div className={styles.tileHead}>
          <h2 id="home-launch-title" className={styles.tileTitle}>
            Next big day
          </h2>
        </div>
        <div className={styles.launchEmpty}>
          <span className={styles.launchEmptyIcon} aria-hidden>
            <ShellIcon.timeline />
          </span>
          <p className={styles.launchEmptyText}>
            <b>{nextBigDay.name}</b>
            {nextBigDay.daysLeft === 0
              ? `Today, ${formatLongDay(nextBigDay.date)}.`
              : `${plural(nextBigDay.daysLeft, "day")} to go, ${formatLongDay(nextBigDay.date)}.`}
          </p>
          <Link className={styles.launchEmptyGo} href={nextBigDay.href}>
            Open timeline
            <ShellIcon.arrowRight />
          </Link>
        </div>
      </section>
    );
  }

  if (!launch) {
    return (
      <section className={`${styles.tile} ${styles.s7}`} aria-labelledby="home-launch-title">
        <div className={styles.tileHead}>
          <h2 id="home-launch-title" className={styles.tileTitle}>
            Next big day
          </h2>
        </div>
        <div className={styles.launchEmpty}>
          <span className={styles.launchEmptyIcon} aria-hidden>
            <ShellIcon.timeline />
          </span>
          <p className={styles.launchEmptyText}>
            <b>{hasProjects ? "No target dates yet" : "Start with one project"}</b>
            {!hasProjects
              ? "Add a project with a target date and Home counts down to it, and shows if you are on pace."
              : targetHref
                ? "Give a project a target date and Home counts down to it, and shows if you are on pace."
                : "Once a project has a target date, Home counts down to it, and shows if you are on pace."}
          </p>
          {hasProjects && !targetHref ? null : (
            <Link className={styles.launchEmptyGo} href={(hasProjects && targetHref) || createProjectHref}>
              {hasProjects ? "Set a target date" : "Set up your first project"}
              <ShellIcon.arrowRight />
            </Link>
          )}
        </div>
      </section>
    );
  }

  const first = index === 0;
  const other = first ? launches.slice(1).find((l) => l.behind) ?? null : null;
  const end = launch.series[launch.series.length - 1] ?? [launch.todayX, 100];
  const line = launch.series.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
  const tx = launch.todayX;
  const planY = 100 - tx;
  const status = launchStatus(launch);

  return (
    <section ref={tipsRef} className={`${styles.tile} ${styles.hero} ${styles.s7}`} aria-labelledby="home-launch-title">
      <div className={styles.rings} aria-hidden />
      <div className={styles.heroTop}>
        <span className={styles.eyebrow}>{first ? "Next big day" : "Coming up"}</span>
        {launches.length > 1 ? (
          <div className={styles.pager}>
            <button type="button" className={styles.pagerButton} aria-label="Previous launch" onClick={() => go(index - 1, -1)}>
              <ShellIcon.chevronLeft />
            </button>
            <span aria-live="polite">
              {index + 1} of {launches.length}
            </span>
            <button type="button" className={styles.pagerButton} aria-label="Next launch" onClick={() => go(index + 1, 1)}>
              <ShellIcon.chevronRight />
            </button>
          </div>
        ) : null}
      </div>

      <div ref={bodyRef} className={styles.heroBody} key={launch.id} data-turned={dir === 0 ? undefined : ""}>
        <h2 id="home-launch-title" className={styles.launchName} tabIndex={-1}>
          {launch.name}
        </h2>
        <div className={styles.count}>
          <div ref={bigRef} className={styles.big} aria-hidden>
            {launch.daysLeft}
          </div>
          <div className={styles.countMeta}>
            <p className={styles.when}>
              <span className={styles.sr}>{launch.daysLeft} </span>
              <span>{launch.daysLeft === 1 ? "day" : "days"} to go</span>
              <span>{formatLongDay(launch.target)}</span>
            </p>
            <span className={`${styles.pill} ${styles.pillMd} ${styles.status}`} data-status-tone={launchStatusTone(launch) ?? undefined}>
              <i aria-hidden />
              {status}
            </span>
          </div>
        </div>

        <div
          className={styles.chart}
          style={{ "--today": tx } as CSSProperties}
          role="img"
          aria-label={`Burn-up chart: ${launch.done} of ${launch.total} tasks done by today; the plan for today was ${Math.round(launch.plan)}; due ${formatLongDay(launch.target)}; ${status}.`}
          aria-describedby="home-launch-stages"
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <line x1="0" y1="100" x2="100" y2="100" stroke="rgba(255,255,255,.34)" vectorEffect="non-scaling-stroke" />
            <path d={`M0 100 L${tx} ${planY}`} stroke="rgba(255,255,255,.2)" strokeWidth="1.25" strokeDasharray="3 6" fill="none" vectorEffect="non-scaling-stroke" />
            <path d={`M${tx} ${planY} L100 0`} stroke="rgba(255,255,255,.58)" strokeWidth="1.5" strokeDasharray="3 6" fill="none" vectorEffect="non-scaling-stroke" />
            <line x1={tx} y1="0" x2={tx} y2="100" stroke="rgba(255,255,255,.4)" vectorEffect="non-scaling-stroke" />
            {launch.behind ? (
              <line className={styles.gap} x1={tx} y1={end[1]} x2={tx} y2={planY} stroke="#ffd27a" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            ) : null}
          </svg>
          <div className={styles.draw}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
              <path d={`${line} L${end[0]} 100 L0 100 Z`} fill="rgba(255,255,255,.17)" />
              <path d={line} stroke="#fff" strokeWidth="2.5" fill="none" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          <span className={styles.planLabel} aria-hidden>
            Plan
          </span>
          <span className={styles.dot} style={{ left: `${end[0]}%`, top: `${end[1]}%` }} aria-hidden />
          <span
            className={styles.doneLabel}
            // Under the line when it is behind, unless that is where the days stand.
            data-below={launch.diff < 0 && end[1] < 80 ? "" : undefined}
            style={{ left: `${end[0]}%`, top: `${end[1]}%` }}
            aria-hidden
          >
            {launch.done} of {launch.total} tasks done
          </span>
          <span className={`${styles.axis} ${styles.axisStart}`} aria-hidden>
            {dayMonth(launch.start)}
          </span>
          <span className={`${styles.axis} ${styles.axisToday}`} style={{ left: `${tx}%` }} aria-hidden>
            Today
          </span>
          <span className={`${styles.axis} ${styles.axisEnd}`} aria-hidden>
            {dayMonth(launch.target)}
          </span>
          {launch.stages
            .filter((s) => s.x < 99)
            .map((s) => (
              <span
                key={`${s.title}-${s.date}`}
                className={styles.stage}
                data-state={s.state}
                style={{ left: `${s.x}%` }}
                data-tip={
                  s.state === "done"
                    ? `${s.title} · done`
                    : s.state === "late"
                      ? `${s.title} · was due ${shortDay(s.date)}`
                      : s.state === "next"
                        ? `${s.title} · next · ${shortDay(s.date)}`
                        : `${s.title} · ${shortDay(s.date)}`
                }
                aria-hidden
              />
            ))}
        </div>
        <p className={styles.sr} id="home-launch-stages">
          {launch.stages.length
            ? `Stages: ${launch.stages.map((s) => `${s.title} ${shortDay(s.date)}${s.state === "done" ? ", done" : s.state === "late" ? ", late" : s.state === "next" ? ", next" : ""}`).join("; ")}.`
            : "No stages are set for this project."}
        </p>

        <div className={styles.actions}>
          <Link className={`${styles.btn} ${styles.btnWhite}`} href={launch.tasksHref}>
            {launchAction(launch)}
          </Link>
          <Link className={`${styles.btn} ${styles.btnGhost}`} href={launch.href}>
            Open timeline
          </Link>
          {launch.nextStage ? (
            <span className={styles.nextStage}>
              <i aria-hidden />
              <span>
                Next stage: <b>{launch.nextStage.title}</b> · {shortDay(launch.nextStage.date)}
              </span>
            </span>
          ) : null}
        </div>

        {other ? (
          <button type="button" className={styles.hint} onClick={() => go(launches.indexOf(other), 1, true)}>
            <span className={styles.warnDot} aria-hidden />
            <span>
              Also behind: <b>{other.name}</b> is {plural(Math.round(-other.diff), "task")} behind · {plural(other.daysLeft, "day")} to go
            </span>
            <ShellIcon.arrowRight />
          </button>
        ) : null}
      </div>
    </section>
  );
}
