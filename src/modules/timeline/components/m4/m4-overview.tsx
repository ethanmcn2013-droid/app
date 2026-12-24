/**
 * All timelines, in Master 4's language: one row per plan, grouped by
 * Project, each with its countdown, its dates on one line and its
 * progress. Every figure comes from `buildM4Model`, the same function the
 * plan page uses, so a row and the page it opens always agree.
 *
 * Server-renderable: no hooks, the mini rail is percentages.
 */

import Link from "next/link";
import type { ReactNode } from "react";
import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { buildM4Model, fShort, parseDay, type M4Mark, type M4Model } from "./m4-model";
import { ProjectTile } from "@/components/app/portfolio/timeline-tabs";
import styles from "./m4-overview.module.css";

export type OverviewPlan = Readonly<{ key: string; href: string; dto: AudienceTimelineDto; hidden: number; undated: number; /** The plan has never said which date is its big day. */ noBigDay: boolean }>;
export type OverviewProject = Readonly<{
  key: string;
  name: string;
  monogram: string;
  /** The suite Project id, for its identity colour. */
  tileId: string;
  active: boolean;
  overviewHref: string | null;
  /** With no timeline to open: a way to connect one, and any page still live that would be turned off from it. */
  below?: ReactNode;
  openHref: string | null;
  plans: readonly OverviewPlan[];
}>;

function Dot({ mark, after }: { mark: M4Mark; after: boolean }) {
  const kind = mark.isFinal
    ? mark.state === "done" ? "finalDone" : mark.isNext && !after ? "finalNext" : "final"
    : mark.state === "done" ? "done" : mark.state === "passed" ? "passed" : mark.isNext ? "next" : "todo";
  return <span className={styles.dot} data-kind={kind}>{mark.isFinal ? <FinalGlyph /> : null}</span>;
}

function FinalGlyph() {
  return (
    <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 21V3.5" /><path d="M5 4h13l-3 4.5 3 4.5H5z" />
    </svg>
  );
}

function nextLine(model: M4Model): string {
  if (model.empty) return model.counts.undated > 0 ? `${model.counts.undated} ${model.counts.undated === 1 ? "item has" : "items have"} no date yet` : "No dates yet";
  if (model.after) return model.completeLine;
  const next = model.nextIndex >= 0 ? model.marks[model.nextIndex] : null;
  if (!next) return "Everything before the final date is done";
  const when = next.daysUntil === 0 ? "today" : next.daysUntil === 1 ? "tomorrow" : `in ${next.daysUntil} days`;
  return `${next.title} · ${fShort(parseDay(next.date))} · ${when}`;
}

function PlanRow({ plan }: { plan: OverviewPlan }) {
  const model = buildM4Model(plan.dto, { viewer: "owner", hiddenCount: plan.hidden, undatedCount: plan.undated, noBigDay: plan.noBigDay });
  const n = model.marks.length;
  const pos = (i: number) => (n <= 1 ? 50 : (i / (n - 1)) * 100);
  const next = model.nextIndex >= 0 ? model.marks[model.nextIndex] : null;
  const travelled = model.after ? 100 : next ? Math.max(0, pos(next.index) - (n > 1 ? 100 / (n - 1) / 2 : 0)) : n ? 100 : 0;
  const quiet = [model.counts.passed > 0 ? `${model.counts.passed} date${model.counts.passed === 1 ? "" : "s"} passed` : null, model.counts.hidden > 0 ? `${model.counts.hidden} hidden` : null, model.counts.undated > 0 && !model.empty ? `${model.counts.undated} undated` : null].filter(Boolean);
  return (
    <li className={styles.plan}>
      <Link href={plan.href} className={styles.planLink} prefetch={false}>
        <span className={styles.sr}>
          {model.title}. {model.hero.sr} {model.after ? `${nextLine(model)}.` : `${model.counts.total > 0 ? `${model.progress.text}. ` : ""}Next: ${nextLine(model)}.`}
        </span>
        <span aria-hidden="true" className={styles.planName}>{model.title}</span>
        <span aria-hidden="true" className={styles.planNext}>
          {next && !model.after ? <span className={styles.nextTag}>{next.state === "today" ? "Today" : "Next"}</span> : null}
          <span className={styles.planNextText}>{nextLine(model)}</span>
        </span>
        {model.empty ? <span aria-hidden="true" className={styles.count} /> : <span aria-hidden="true" className={styles.count}>
          <span className={styles.countBig} data-word={model.hero.isWord ? "" : undefined}>{model.hero.big}</span>
          <span className={styles.countUnits}><span>{model.hero.unit1}</span><span>{model.hero.unit2}</span></span>
        </span>}
        {n > 0 ? <span aria-hidden="true" className={styles.mini}>
          {(
            <span className={styles.miniTrack}>
              {n > 1 ? <span className={styles.miniLine} /> : null}
              {travelled > 0 && n > 1 ? <span className={styles.miniDone} style={{ width: `${travelled}%` }} /> : null}
              {model.marks.map((m) => (
                <span key={m.id} className={styles.miniMark} style={{ left: `${pos(m.index)}%` }}><Dot mark={m} after={model.after} /></span>
              ))}
            </span>
          )}
          {/* After the final date the line under the name already carries the counts. */}
          {model.after ? null : (
            <span className={styles.miniFoot}>
              <span>{model.progress.text}</span>
              <span className={styles.quiet}>{quiet.join(" · ")}</span>
            </span>
          )}
        </span> : null}
      </Link>
    </li>
  );
}

export function M4Overview({ projects, viewSwitch, sample, children }: { projects: readonly OverviewProject[]; viewSwitch: ReactNode; sample?: boolean; children?: ReactNode }) {
  const planCount = projects.reduce((sum, p) => sum + p.plans.length, 0);
  return (
    <div className={styles.page} data-m4-overview="">
      <header className={styles.header}>{viewSwitch}</header>
      <div className={styles.intro}>
        <p className={styles.label}>Every timeline you run</p>
        <h1 className={styles.h1}>All timelines</h1>
        <p className={styles.summary}>
          {projects.length} {projects.length === 1 ? "project" : "projects"} · {planCount} {planCount === 1 ? "timeline" : "timelines"}
          {sample ? " · Sample data" : ""}
        </p>
      </div>
      <ul className={styles.key} aria-label="How to read the lines">
        <li><span className={styles.dot} data-kind="done" />Done</li>
        <li><span className={styles.dot} data-kind="passed" />Date passed, not done</li>
        <li><span className={styles.dot} data-kind="next" />Next</li>
        <li><span className={styles.dot} data-kind="todo" />Still to come</li>
        <li><span className={styles.dot} data-kind="final"><FinalGlyph /></span>The day it builds to</li>
      </ul>
      {projects.length === 0 ? <p className={styles.empty}>No timelines yet. Dates from your Projects appear here.</p> : null}
      {projects.map((project) => (
        <section key={project.key} className={styles.project} aria-labelledby={`p-${project.key}`}>
          <div className={styles.projectHead}>
            <h2 id={`p-${project.key}`} className={styles.projectName}>
              <ProjectTile id={project.tileId} monogram={project.monogram} className={styles.tile} />
              {project.name}
              {project.active ? <span className={styles.activeTag}>Open now</span> : null}
            </h2>
            <span className={styles.projectLinks}>
              {project.overviewHref ? <Link href={project.overviewHref} className={styles.link} prefetch={false}>Project overview</Link> : null}
            </span>
          </div>
          {project.plans.length ? (
            <ul className={styles.plans}>{project.plans.map((plan) => <PlanRow key={plan.key} plan={plan} />)}</ul>
          ) : (
            <>
              <p className={styles.empty}>
                No timeline in this project yet.{" "}
                {project.openHref ? <Link href={project.openHref} className={styles.link} prefetch={false}>Start one</Link> : null}
              </p>
              {project.below}
            </>
          )}
        </section>
      ))}
      {children}
    </div>
  );
}
