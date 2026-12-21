"use client";

/**
 * The Tasks header, the same on the board, the list and the calendar. The
 * page itself starts with one summary line counted from the whole project
 * and one sentence about stuck work that ends in the thing to do. The rest
 * sits in the shell's top bar (topbar-slots.tsx): the project as the last
 * crumb, then the progress, Share and the overflow where the search field
 * is on other pages. The title is the breadcrumb's, so the heading here is
 * for screen readers only, and people are in the account menu, not here.
 *
 * There is no create button here. A screen has one, the top bar's New, and
 * the C key opens the same composer (add-task-context.tsx). The actions
 * group carries data-new-task-anchor so the composer still opens from the
 * top right of the page.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useActiveWorkspace, useColumnConfig, useDomain } from "@/lib/domain-context";
import { useTasksState } from "@/lib/tasks/tasks-context";
import { useRoomTools, type RoomDueFilter } from "@/components/app/room/room-tools-context";
import { ShareButton } from "@/components/app/share/share-button";
import { TopbarPortal } from "@/components/shell/topbar-slots";
import { useToast } from "@/components/primitives/toast";
import { formatTasksAsCsv, formatTasksAsMarkdown } from "@/lib/exports";
import { publicBoardColumns } from "@/lib/public-board-lanes";
import { PROJECT_APP_PATH } from "@/lib/product-urls";
import { parseProjectId } from "@/lib/projects/project-ref";
import { withActiveProject } from "@/lib/projects/project-url";
import { floorProjectName } from "@/lib/projects/floor-project-name";
import { useTaskPanel } from "@/lib/tasks/use-task-panel";
import { isDemoMode } from "@/lib/access-mode";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import { useSurface } from "./surface";
import { dayWords, donePercent } from "./tasks-pulse";
import { identityHue } from "./identity-hue";
import { TIcon } from "./icons";
import { Kbd } from "./atoms";
import { Button, MenuContent, MenuItem, MenuRoot, MenuSeparator, MenuTrigger } from "./ui";
import styles from "./workspace.module.css";

/**
 * Review data has one workspace (the venue, "The Orchard, events") holding
 * the story's projects. A local preview can name the board after one of
 * them, as production names it after the project you are in: set
 * NEXT_PUBLIC_SIGNAL_REVIEW_PROJECT to a project slug from
 * review-suite-fixture.ts (for example mara-finn) in an untracked
 * .env.local. Unset, or outside demo and review, nothing changes.
 */
function reviewStoryProject(): { id: string; name: string } | null {
  if (!isDemoMode()) return null;
  const slug = process.env.NEXT_PUBLIC_SIGNAL_REVIEW_PROJECT?.trim();
  return slug ? (REVIEW_SUITE_FIXTURE.projects.find((project) => project.slug === slug) ?? null) : null;
}

export function useProjectIdentity() {
  const domain = useDomain();
  const workspace = useActiveWorkspace();
  const name = floorProjectName({
    boardName: domain.boardName,
    workspaceName: domain.workspaceName,
    domainExample: domain.workspaceTitle,
  });
  const projectId = parseProjectId(workspace?.id);
  const story = reviewStoryProject();
  return {
    id: workspace?.id ?? "project",
    projectId,
    name: story?.name ?? name,
    /** The same colour the sidebar gives this project: identity, never status. */
    colour: identityHue(story?.id ?? workspace?.id ?? name),
    href: projectId ? withActiveProject(PROJECT_APP_PATH, projectId) : PROJECT_APP_PATH,
  };
}

export function TasksHeader() {
  const surface = useSurface();
  const said = useDoneAnnouncement();
  return (
    <header className={styles.header} data-floor-head="">
      {/* The top bar's breadcrumb names the page; the heading stays for
          screen readers and the document outline, and takes focus if the
          last ticked row leaves the view. */}
      <h1 className={styles.srOnly} tabIndex={-1} data-moment-headline="">Tasks</h1>
      <SummaryLine />
      <StuckSentence />
      <TopbarPortal slot="crumb">
        <ProjectCrumb readOnly={surface.readOnly} />
      </TopbarPortal>
      <TopbarPortal slot="actions">
        <ProgressMeter />
        <span className={styles.topbarActions} data-new-task-anchor="">
          <span className={styles.shareSlot}>
            <ShareButton view={surface.view} variant="band" />
          </span>
          <OverflowMenu />
        </span>
      </TopbarPortal>
      <span className={styles.srOnly} aria-live="polite" data-moment-live="">{said}</span>
    </header>
  );
}

/**
 * The progress bar is the completion signal, so there is no mark and no
 * headline swap. What stays is the words for screen readers: when the last
 * task is ticked while you are here, say so once. Arriving at finished work
 * says nothing. If the ticked row has left the view, focus goes to the
 * heading, never to the page.
 */
function useDoneAnnouncement() {
  const { pulse } = useSurface();
  const allDone = pulse.total > 0 && pulse.done === pulse.total;
  const before = useRef<boolean | null>(null);
  const [said, setSaid] = useState("");
  useEffect(() => {
    const was = before.current;
    before.current = allDone;
    if (!allDone || was !== false) return;
    const t = window.setTimeout(() => {
      setSaid(`All ${pulse.total} tasks are done.`);
      const a = document.activeElement;
      if (!a || a === document.body) document.querySelector<HTMLElement>("[data-moment-headline]")?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(t);
  }, [allDone, pulse.total]);
  return allDone ? said : "";
}

/* ── Project crumb ────────────────────────────────────────────────── */

function ProjectCrumb({ readOnly }: { readOnly: boolean }) {
  const project = useProjectIdentity();
  return (
    <>
      <Link href={project.href} className={styles.projectPill} title={`Open ${project.name}`}>
        <span className={styles.projectDot} style={{ background: project.colour }} aria-hidden="true" />
        <span className={styles.projectName}>{project.name}</span>
      </Link>
      {readOnly ? (
        <span className={styles.viewOnly} title="You can see this project but not change it. Ask an owner for edit access.">
          View only
        </span>
      ) : null}
    </>
  );
}

/* ── Progress ─────────────────────────────────────────────────────── */

/**
 * How much of the project is finished, counted from the whole project: the
 * figure, a short bar and the share. It lives in the top bar on every view,
 * and it is the completion signal: it reads 100% and fills only when every
 * task is done.
 */
function ProgressMeter() {
  const surface = useSurface();
  const { done, total } = surface.pulse;
  if (total === 0) return null;
  const percent = donePercent(surface.pulse);
  return (
    <span className={styles.progress} title={`${done} of ${total} tasks done`} data-complete={done === total ? "" : undefined} data-progress="">
      <span className={styles.progressText}>
        <b>{done}</b> of {total} done
      </span>
      <span
        className={styles.progressTrack}
        role="progressbar"
        aria-label="Project completion"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}% complete, ${done} of ${total} tasks done`}
      >
        <span className={styles.progressFill} style={{ transform: `scaleX(${percent / 100})` }} />
      </span>
      <span className={styles.progressPercent} aria-hidden="true">{percent}%</span>
    </span>
  );
}

/* ── Overflow: print, export, subscribe, shortcuts ────────────────── */

function OverflowMenu() {
  const surface = useSurface();
  const { toast } = useToast();
  const { tasks } = useTasksState();
  const columnConfig = useColumnConfig();
  const project = useProjectIdentity();
  const workspace = useActiveWorkspace();
  const printPath = project.projectId
    ? withActiveProject(`/print/${surface.view}`, project.projectId)
    : `/print/${surface.view}`;

  const copy = async (text: string, title: string, body: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(title, { tone: "success", body });
    } catch {
      toast("Couldn't copy", { tone: "error", body: "Your browser blocked the clipboard. Try again." });
    }
  };

  return (
    <MenuRoot>
      <MenuTrigger asChild>
        <Button variant="ghost" iconOnly aria-label="More actions" icon={<TIcon.more />} />
      </MenuTrigger>
      <MenuContent align="end" width={248} label="More actions">
        <MenuItem icon={<TIcon.print />} onSelect={() => window.open(printPath, "_blank", "noopener,noreferrer")}>
          Print this view
        </MenuItem>
        <MenuItem
          icon={<TIcon.sheet />}
          onSelect={() => void copy(formatTasksAsCsv(tasks, publicBoardColumns(columnConfig, tasks)), "Copied as CSV", "Paste it into Google Sheets, Excel or Numbers.")}
        >
          Copy as CSV
        </MenuItem>
        <MenuItem
          icon={<TIcon.copy />}
          onSelect={() => void copy(formatTasksAsMarkdown(tasks, project.name, publicBoardColumns(columnConfig, tasks)), "Copied as Markdown", "Paste it into Google Docs, Notion or any notes app.")}
        >
          Copy as Markdown
        </MenuItem>
        {workspace ? (
          <MenuItem
            icon={<TIcon.calendar />}
            onSelect={() =>
              void copy(
                `${window.location.origin.replace(/^https?/, "webcal")}/api/calendar/${workspace.id}`,
                "Calendar link copied",
                "Paste it where your calendar app asks to add a subscription.",
              )
            }
          >
            Subscribe in a calendar
          </MenuItem>
        ) : null}
        <MenuSeparator />
        <MenuItem icon={<TIcon.keyboard />} hint={<Kbd>?</Kbd>} onSelect={() => surface.setShortcutsOpen(true)}>
          Keyboard shortcuts
        </MenuItem>
      </MenuContent>
    </MenuRoot>
  );
}

/* ── Summary line ─────────────────────────────────────────────────── */

/**
 * "5 done this week · 8 open · 1 late": counted from the whole project, so
 * the figures never shrink to a filtered subset. Late, due today and no date
 * are filters you can press; press again to show everything.
 */
function SummaryLine() {
  const surface = useSurface();
  const { due, setDue } = useRoomTools();
  const pulse = surface.pulse;
  if (pulse.total === 0) return null;
  const toggle = (value: RoomDueFilter) => setDue(due === value ? "all" : value);
  const allDone = pulse.done === pulse.total;
  return (
    <p className={styles.summary}>
      {allDone ? (
        <span>
          All <strong className={styles.strong}>{pulse.total}</strong> done
        </span>
      ) : (
        <>
          <span>
            <strong className={styles.strong}>{pulse.doneThisWeek}</strong> done this week
          </span>
          <span className={styles.factGroup}>
            <Sep />
            <span>
              <strong className={styles.strong}>{pulse.open}</strong> open
            </span>
          </span>
          <Fact count={pulse.late} label="late" tone="danger" pressed={due === "overdue"} onPress={() => toggle("overdue")} tip="Show only late tasks" />
          <Fact count={pulse.dueToday} label="due today" pressed={due === "today"} onPress={() => toggle("today")} tip="Show only tasks due today" />
          <Fact count={pulse.undated} label="with no date" pressed={due === "unscheduled"} onPress={() => toggle("unscheduled")} tip="Show only open tasks with no date" />
        </>
      )}
    </p>
  );
}

function Sep() {
  return (
    <span className={styles.sep} aria-hidden="true">
      ·
    </span>
  );
}

function Fact({
  count,
  label,
  tone,
  pressed,
  onPress,
  tip,
}: {
  count: number;
  label: string;
  tone?: "danger";
  pressed: boolean;
  onPress: () => void;
  tip: string;
}) {
  if (count === 0 && !pressed) return null;
  // The dot travels with its fact, so a wrapped line never ends on a dot.
  return (
    <span className={styles.factGroup}>
      <Sep />
      <button type="button" className={styles.fact} data-tone={tone} aria-pressed={pressed} title={pressed ? "Show everything" : tip} onClick={onPress}>
        {count} {label}
      </button>
    </span>
  );
}

/* ── Stuck ────────────────────────────────────────────────────────── */

const hourglass = (
  <svg width={14} height={14} viewBox="0 0 16 16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 2.5h7M4.5 13.5h7M5.25 2.5c0 3 5.5 3.25 5.5 5.5s-5.5 2.5-5.5 5.5M10.75 2.5c0 3-5.5 3.25-5.5 5.5s5.5 2.5 5.5 5.5" />
  </svg>
);

/**
 * One sentence about the work that ends in the thing to do: the task that
 * has sat longest, a way to open it, and how many more are stuck.
 */
function StuckSentence() {
  const surface = useSurface();
  const { openTask } = useTaskPanel();
  const [first, ...rest] = surface.pulse.stuck;
  if (!first) return null;
  return (
    <p className={styles.health}>
      {hourglass}
      <span>
        <strong>{first.title}</strong> has not changed in {dayWords(first.days)}.{" "}
        <span className={styles.inlineTail}>
          <button type="button" className={styles.inlineAction} onClick={() => openTask(first.id)}>
            Open it
          </button>
          {rest.length ? (
            <>
              <span className={styles.inlineSep} aria-hidden="true">
                ·
              </span>
              <button type="button" className={styles.inlineQuiet} aria-pressed={surface.stuckOnly} onClick={() => surface.setStuckOnly(!surface.stuckOnly)}>
                {surface.stuckOnly ? "Show everything" : `${rest.length} more stuck`}
              </button>
            </>
          ) : null}
        </span>
      </span>
    </p>
  );
}
