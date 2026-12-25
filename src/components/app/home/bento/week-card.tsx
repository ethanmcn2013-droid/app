"use client";

/**
 * Done this week: this week against last week, day by day, with the plain
 * comparison spelled out. Arrow keys read each day. The number and the bars
 * are true from the first picture on: nothing counts up to what it already is.
 */

import { useState } from "react";
import type { WeekView } from "@/lib/home/home-bento";
import { plural, useHoverTips, useRove } from "./chart-kit";
import styles from "./home-bento.module.css";

type Props = Readonly<{ week: WeekView; historyKnown: boolean; hasProjects: boolean; dueThisWeek: number; /** The whole row, when Next big day is not shown. */ wide?: boolean }>;

function pace(week: WeekView, dueThisWeek: number): { tone: "good" | "neutral" | "warn" | "accent"; chip: string; text: React.ReactNode } {
  const day = week.days[week.todayIndex]!.long;
  switch (week.tone) {
    case "fresh":
      return {
        tone: "accent",
        chip: "New week",
        text: (
          <>
            New week. Last week you finished <b>{week.lastTotal}</b>
            {dueThisWeek > 0 ? (
              <>
                , and <b>{dueThisWeek}</b> {dueThisWeek === 1 ? "task is" : "tasks are"} due this week.
              </>
            ) : (
              "."
            )}
          </>
        ),
      };
    case "ahead":
      return {
        tone: "good",
        chip: "Ahead of last week",
        text:
          week.thisSum > week.lastTotal ? (
            <>
              That&apos;s already more than all of last week (<b>{week.lastTotal}</b>). Same time last week: <b>{week.lastBy}</b>.
            </>
          ) : (
            <>
              Same time last week you had <b>{week.lastBy}</b>, and <b>{week.lastTotal}</b> by Sunday.
            </>
          ),
      };
    case "level":
      return {
        tone: "neutral",
        chip: "Level with last week",
        text: (
          <>
            Same as this time last week (<b>{week.lastBy}</b>). Last week finished on <b>{week.lastTotal}</b>.
          </>
        ),
      };
    default:
      return {
        tone: "warn",
        chip: "Behind last week",
        text: (
          <>
            Same time last week you had <b>{week.lastBy}</b> by {day}. Plenty of week left.
          </>
        ),
      };
  }
}

export function WeekCard({ week, historyKnown, hasProjects, dueThisWeek, wide = false }: Props) {
  const tipsRef = useHoverTips<HTMLElement>();
  const [spoken, setSpoken] = useState("");
  const rove = useRove({ right: 1, down: 1 }, setSpoken);

  if (!hasProjects || !historyKnown) {
    return (
      <section className={`${styles.tile} ${wide ? styles.s12 : styles.s5}`} aria-labelledby="home-week-title">
        <div className={styles.tileHead}>
          <h2 id="home-week-title" className={styles.tileTitle}>
            Done this week
          </h2>
        </div>
        <div className={styles.doneBig}>
          <b>{historyKnown ? 0 : "–"}</b>
          <span>done so far</span>
        </div>
        <p className={styles.note}>
          {historyKnown
            ? "Tick off your first task and it shows up here, next to last week, so you can see your pace."
            : "This week's finished work could not be read just now. Nothing has changed."}
        </p>
      </section>
    );
  }

  const p = pace(week, dueThisWeek);
  const max = Math.max(...week.days.map((d) => Math.max(d.lastWeek, d.thisWeek ?? 0)), 4) * 1.28;
  const bar = (value: number | null, series: "this" | "last", label: boolean) => {
    if (value === null) return <span className={styles.barCol} />;
    // Nothing done draws no bar; a stub read as a small value. This week says 0.
    if (value === 0)
      return (
        <span className={styles.barCol}>
          {label ? (
            <b className={styles.value} data-zero="">
              0
            </b>
          ) : null}
        </span>
      );
    return (
      <span className={styles.barCol}>
        {label ? (
          <b className={styles.value}>
            {value}
          </b>
        ) : null}
        <span className={styles.bar} data-series={series} style={{ height: `${(value / max) * 100}%` }} />
      </span>
    );
  };

  return (
    <section ref={tipsRef} className={`${styles.tile} ${wide ? styles.s12 : styles.s5}`} aria-labelledby="home-week-title">
      <div className={styles.tileHead}>
        <h2 id="home-week-title" className={styles.tileTitle}>
          Done this week
        </h2>
        <span className={styles.pill} data-tone={p.tone}>
          {p.chip}
        </span>
      </div>
      <div className={styles.doneBig}>
        <b>{week.thisSum}</b>
        <span>done so far</span>
      </div>
      <p className={styles.pace}>{p.text}</p>
      <div
        className={styles.week}
        tabIndex={0}
        role="group"
        aria-label={`This week against last week, day by day. ${week.thisSum} done so far, ${week.lastBy} by the same day last week. Use the arrow keys to read each day.`}
        {...rove.props}
      >
        {week.days.map((d, i) => (
          <div
            key={d.label}
            className={styles.weekCol}
            data-today={i === week.todayIndex ? "" : undefined}
            data-tip={`${d.long}: ${d.thisWeek === null ? "still to come" : plural(d.thisWeek, "task")} this week · ${plural(d.lastWeek, "task")} last week`}
          >
            <div className={styles.weekBars}>
              {bar(d.lastWeek, "last", false)}
              {bar(d.thisWeek, "this", true)}
            </div>
            <span className={styles.dayLabel}>{i === week.todayIndex ? "Today" : d.label}</span>
          </div>
        ))}
      </div>
      <div className={styles.legend} aria-hidden>
        <span>
          <i style={{ background: "var(--v3-accent)" }} />
          This week
        </span>
        <span>
          <i style={{ background: "var(--v3-border-strong)" }} />
          Last week
        </span>
      </div>
      <span className={styles.sr} aria-live="polite">
        {spoken}
      </span>
    </section>
  );
}
