import "server-only";

import type { LaneId, Priority, Task } from "@/lib/data";
import {
  COUPLE_MILESTONE_DATES,
  COUPLE_PLAN_STARTED,
  COUPLE_WEDDING_DAY,
} from "@/lib/review-couple-story";
import { reviewDayReached, shiftReviewDay, type ReviewDay } from "@/lib/review-story";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import { resolveTemplateDueAt } from "@/lib/template-anchor";
import { getTemplate } from "@/lib/templates";
import { WEDDING_TEMPLATE_ID } from "@/lib/wedding-template-timeline";

/**
 * The couple review story's tasks (sample data only): Mara & Finn's own
 * wedding plan, selected by NEXT_PUBLIC_SIGNAL_REVIEW_STORY=couple.
 *
 * The first eighteen are the wedding template's own tasks, read from the
 * template itself rather than copied here, in the order and with the titles,
 * priorities, tags, milestone flags and wedding-date offsets that
 * `applyTemplateToWorkspace` writes when a couple redeems a venue's code
 * (src/server/db/apply-template.ts). The story adds only what a template
 * cannot know: the day each task was picked up and the day it was finished,
 * a due date for the twelve the template leaves undated, and an amount on
 * the ones that cost money.
 *
 * Eight more are the couple's own: the five the plan's milestones name that
 * the template has no task for, and three suppliers. "Final guest numbers" is
 * the template's "Confirm final guest numbers", not a second task.
 *
 * No task carries a state. A task is done once the sample's today reaches the
 * day it was finished, in progress once today reaches the day it was picked
 * up, and late once today has passed its due date. Moving the day moves the
 * board, the list, Home and the Timeline together.
 */

type StoryDates = Readonly<{
  /** A story due date. Omitted for a template task the template already dates. */
  due?: ReviewDay;
  /** The day it was picked up. Before this it sits in To do. */
  started?: ReviewDay | null;
  /** The day it was finished. Null when that is not inside the story. */
  finished?: ReviewDay | null;
  /** The column it sits in while in progress. */
  via?: Extract<LaneId, "doing" | "review">;
  /** A sample amount, in cents. */
  cents?: number;
  /** Use a Timeline milestone's id, so the task and the milestone are one thing. */
  id?: string;
  description?: string;
  contact?: string;
}>;

type CoupleTask = StoryDates & Readonly<{
  title: string;
  priority: Priority;
  tags: readonly string[];
  milestone?: boolean;
}>;

const milestoneDates = (sourceId: string) => COUPLE_MILESTONE_DATES[sourceId]!;

/**
 * Four tasks slip in early July, which is where the story opens: 79 days out
 * and four behind. The couple catch up over the days that follow, and from
 * the invitations on nothing is late again.
 *
 * The story of each template task, by the template's own title. The
 * template's wedding-date offsets are kept as written, with one exception:
 * "Confirm final guest numbers" resolves to three weeks before the day, and
 * the couple's plan has final numbers on 5 September, four weeks before.
 */
export const COUPLE_TEMPLATE_STORY: Readonly<Record<string, StoryDates>> = {
  "Venue contract and deposit schedule recorded": {
    finished: COUPLE_PLAN_STARTED,
    cents: 320_000,
    description: "Venue hire for the day. The deposit is paid and the balance is due a fortnight before.",
    contact: "The Orchard",
  },
  "Ceremony room layout agreed with venue": { due: COUPLE_PLAN_STARTED, finished: COUPLE_PLAN_STARTED },
  "Confirm final guest numbers": {
    id: "demo-milestone-guests",
    due: "2026-09-05",
    ...milestoneDates("demo-milestone-guests"),
    description: "The Orchard needs the final number four weeks before the day.",
  },
  "Confirm supplier arrival times": { due: "2026-07-31", started: "2026-07-27", finished: "2026-07-31" },
  "Send menu decisions to catering": {
    started: "2026-08-02",
    finished: "2026-08-12",
    cents: 285_000,
    description: "Choices from the tasting, with the children’s meals. The amount is the catering for the day.",
  },
  "Book final-week venue walkthrough": { started: "2026-07-13", finished: "2026-07-15" },
  "Review seating chart with venue": { started: "2026-09-07", finished: "2026-09-17", via: "review" },
  "Review ceremony order with officiant": { due: "2026-07-10", started: "2026-07-06", finished: "2026-07-19", via: "review" },
  "Confirm weather backup plan": { due: "2026-05-29", started: "2026-05-18", finished: "2026-05-27", via: "review" },
  "Build supplier contact sheet": { due: "2026-06-05", started: "2026-05-25", finished: "2026-06-05" },
  "Collect final dietary notes": { due: "2026-09-04", started: "2026-08-10", finished: "2026-09-04" },
  "Confirm family photo list owner": { due: "2026-06-19", finished: "2026-06-17" },
  "Share draft day-of timeline with suppliers": { due: "2026-07-14", finished: "2026-07-22" },
  "List final supplier payments": { due: "2026-07-17", finished: "2026-07-13" },
  "Prepare wedding morning kit list": { due: COUPLE_WEDDING_DAY, started: "2026-09-28", finished: COUPLE_WEDDING_DAY },
  "Write one-page update for couple and suppliers": { due: "2026-07-17", finished: "2026-07-14" },
  "Capture decisions still open": { due: "2026-07-10", finished: "2026-07-08" },
  "Create post-wedding collection list": { started: "2026-09-28", finished: "2026-09-30" },
};

/** The couple's own tasks, in the order they added them. */
export const COUPLE_OWN_TASKS: readonly CoupleTask[] = [
  {
    id: "demo-couple-photographer",
    title: "Book the photographer",
    priority: "p1",
    tags: ["photo", "suppliers"],
    due: "2026-05-15",
    started: "2026-05-04",
    finished: "2026-05-12",
    cents: 220_000,
  },
  {
    id: "demo-couple-cake",
    title: "Order the wedding cake",
    priority: "p2",
    tags: ["cake", "suppliers"],
    due: "2026-07-03",
    started: "2026-06-29",
    finished: "2026-07-17",
    cents: 42_000,
    description: "Three tiers. One has to be gluten free.",
  },
  {
    id: "demo-couple-florist",
    title: "Confirm flowers with the florist",
    priority: "p2",
    tags: ["flowers", "suppliers"],
    due: "2026-07-07",
    started: "2026-07-01",
    finished: "2026-07-18",
    cents: 95_000,
  },
  {
    id: "demo-task-menu-tasting",
    title: "Menu tasting at The Orchard",
    priority: "p1",
    tags: ["catering", "venue"],
    milestone: true,
    due: "2026-08-01",
    ...milestoneDates("demo-task-menu-tasting"),
    description: "Saturday at The Orchard. Choose the starter, the main and the children’s meal.",
    contact: "The Orchard",
  },
  {
    id: "demo-milestone-invitations",
    title: "Send the invitations",
    priority: "p1",
    tags: ["guests", "stationery"],
    milestone: true,
    due: "2026-08-08",
    ...milestoneDates("demo-milestone-invitations"),
    cents: 38_000,
  },
  {
    id: "demo-milestone-fitting",
    title: "Final dress fitting",
    priority: "p2",
    tags: ["attire"],
    milestone: true,
    due: "2026-08-22",
    ...milestoneDates("demo-milestone-fitting"),
    cents: 165_000,
  },
  {
    id: "demo-milestone-music",
    title: "Choose the evening music",
    priority: "p2",
    tags: ["music", "suppliers"],
    milestone: true,
    due: "2026-08-29",
    ...milestoneDates("demo-milestone-music"),
    cents: 180_000,
  },
  {
    id: "demo-milestone-walkthrough",
    title: "Venue walk-through",
    priority: "p1",
    tags: ["venue"],
    milestone: true,
    due: "2026-09-19",
    ...milestoneDates("demo-milestone-walkthrough"),
    contact: "The Orchard",
  },
];

export type CoupleTaskSeed = Omit<CoupleTask, "id" | "due"> & Readonly<{ id: string; due: ReviewDay | null }>;

/** Every task in the story: the template's eighteen, then the couple's eight. */
export function coupleTaskSeeds(): readonly CoupleTaskSeed[] {
  const template = getTemplate(WEDDING_TEMPLATE_ID);
  const fromTemplate = template.tasks.map((task, index) => {
    const story = COUPLE_TEMPLATE_STORY[task.title] ?? {};
    const resolved = resolveTemplateDueAt({ anchorDate: COUPLE_WEDDING_DAY, dueOffsetDays: task.dueOffsetDays });
    return {
      ...story,
      id: story.id ?? `demo-couple-plan-${String(index + 1).padStart(2, "0")}`,
      title: task.title,
      priority: task.priority,
      tags: task.tags ?? [],
      milestone: task.milestone === true,
      // The story's date where it has one; otherwise the date the template
      // resolves. A template task the story does not know stays undated, as
      // the template leaves it; a test pins that there is none.
      due: story.due ?? (resolved ? (resolved.toISOString().slice(0, 10) as ReviewDay) : null),
    };
  });
  const own = COUPLE_OWN_TASKS.map((task) => ({ ...task, id: task.id!, due: task.due ?? null }));
  return [...fromTemplate, ...own];
}

/** The column a task sits in on `today`. */
export function coupleTaskLane(task: Pick<StoryDates, "started" | "finished" | "via">, today: string): LaneId {
  if (reviewDayReached(today, task.finished)) return "done";
  if (reviewDayReached(today, task.started)) return task.via ?? "doing";
  return "todo";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dueLabel = (day: string) => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

/** Couples plan in the evening: a fixed, varied hour for each finish. */
const FINISH_HOURS = [19, 20, 18, 21, 19, 20, 18, 21, 20, 19];

/** The instant a task was finished, never later than the sample's "now". */
function finishInstant(finished: string, index: number, nowMs: number): number {
  const hour = FINISH_HOURS[index % FINISH_HOURS.length]!;
  return Math.min(nowMs, Date.parse(`${finished}T${String(hour).padStart(2, "0")}:00:00.000Z`));
}

/**
 * The day an open task was last changed. The board calls started work
 * "stuck" once it has gone four days unchanged, so this is part of the story:
 * work in hand is looked at every one to three days, and work that has
 * slipped past its date has sat since the day it was picked up. A task not
 * yet started was last changed when the plan was set up.
 */
function lastChangedDay(seed: CoupleTaskSeed, index: number, today: string): string {
  if (!seed.started || !reviewDayReached(today, seed.started)) return COUPLE_PLAN_STARTED;
  if (seed.due !== null && today > seed.due) return seed.started;
  const lookedAt = shiftReviewDay(today, -(1 + (index % 3)));
  return lookedAt > seed.started ? lookedAt : seed.started;
}

/** The couple's tasks as the board, the list and every count read them on `today`. */
export function coupleTasksAt(today: string): Task[] {
  // The same instant the pinned calendar frame carries for this day.
  const nowMs = Date.parse(`${today}T08:00:00.000Z`);
  return coupleTaskSeeds().map((seed, index) => {
    const lane = coupleTaskLane(seed, today);
    const done = lane === "done";
    const touched = done
      ? finishInstant(seed.finished!, index, nowMs)
      : Date.parse(`${lastChangedDay(seed, index, today)}T18:00:00.000Z`);
    return {
      id: seed.id,
      workspaceId: REVIEW_SUITE_FIXTURE.workspace.id,
      seq: index + 1,
      title: seed.title,
      description: seed.description,
      lane,
      priority: seed.priority,
      // The template writes its tasks with no assignee, and adding a task does
      // not assign it. Mara is the only member, so nothing here is assigned.
      assignees: [],
      due: seed.due ? dueLabel(seed.due) : undefined,
      dueAt: seed.due ? new Date(`${seed.due}T09:00:00.000Z`) : undefined,
      isMilestone: seed.milestone === true,
      sourceNoteId: null,
      sourceNoteExtractBody: null,
      tags: [...seed.tags],
      parentTaskId: null,
      externalContactName: seed.contact ?? null,
      externalContactEmail: null,
      cents: seed.cents ?? null,
      updatedAt: new Date(Math.min(nowMs, touched)),
      completedAt: done ? new Date(finishInstant(seed.finished!, index, nowMs)) : null,
    };
  });
}

/** Finish instants (ms) of everything done by `today`, capped at `nowMs`: Home's history. */
export function coupleCompletionsAt(today: string, nowMs: number): number[] {
  return coupleTaskSeeds().flatMap((seed, index) =>
    reviewDayReached(today, seed.finished) ? [finishInstant(seed.finished!, index, nowMs)] : [],
  );
}

/** Open tasks due from `fromDay` to `toDay` inclusive, on `today`: Home's "due this week". */
export function coupleOpenDueBetween(today: string, fromDay: string, toDay: string): number {
  return coupleTaskSeeds().filter(
    (seed) => !reviewDayReached(today, seed.finished) && seed.due !== null && seed.due >= fromDay && seed.due <= toDay,
  ).length;
}

/** The sum of every sample amount, in cents. The same on every day of the story. */
export function coupleAmountTotalCents(): number {
  return coupleTaskSeeds().reduce((sum, seed) => sum + (seed.cents ?? 0), 0);
}
