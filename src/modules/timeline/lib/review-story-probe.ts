/**
 * Prints what the review fixtures resolve to under this process's environment.
 *
 * The story and its day are read once, at module load, so the only honest way
 * to test the environment wiring is a fresh process per environment.
 * src/modules/timeline/lib/couple-review-story.test.ts runs this file that way and
 * reads the JSON it prints. A bad day makes it exit non-zero, which is the
 * behaviour under test.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs src/modules/timeline/lib/review-story-probe.ts
 */
import { PINNED_REVIEW_CALENDAR_FRAME } from "@/lib/calendar-frame";
import { REVIEW_STORY } from "@/lib/review-story";
import { REVIEW_SUITE_FIXTURE, REVIEW_TIMELINE_MILESTONES } from "@/lib/review-suite-fixture";
import { guestTotals } from "@/lib/wedding/guests";
import { REVIEW_AUDIENCE_PUBLISHED_AT, REVIEW_AUDIENCE_TIMELINE_DTO } from "@/modules/timeline/lib/review-audience-fixture";
import { demoMessagesSnapshot } from "@/server/demo/messages-demo";
import { DEMO_PRIMARY_USE_CASE, DEMO_WORKSPACE_NAME, demoTasks } from "@/server/demo/tasks-demo";
import { reviewPortfolioRows } from "@/server/projects/project-portfolio-review";
import { DEMO_GUEST_LIST } from "@/server/wedding/guests-demo";

const messages = demoMessagesSnapshot();

process.stdout.write(
  JSON.stringify({
    story: REVIEW_STORY,
    frame: PINNED_REVIEW_CALENDAR_FRAME,
    fixture: REVIEW_SUITE_FIXTURE,
    milestones: REVIEW_TIMELINE_MILESTONES,
    audience: REVIEW_AUDIENCE_TIMELINE_DTO,
    audiencePublishedAt: REVIEW_AUDIENCE_PUBLISHED_AT,
    workspaceName: DEMO_WORKSPACE_NAME,
    useCase: DEMO_PRIMARY_USE_CASE,
    // `updatedAt` is left out: the default story stamps it from the wall clock.
    tasks: demoTasks().map((task) => ({
      id: task.id,
      seq: task.seq,
      title: task.title,
      description: task.description ?? null,
      lane: task.lane,
      priority: task.priority,
      assignees: task.assignees,
      due: task.due ?? null,
      dueAt: task.dueAt ? task.dueAt.toISOString() : null,
      isMilestone: task.isMilestone ?? null,
      tags: task.tags ?? null,
      cents: task.cents ?? null,
      contact: task.externalContactName ?? null,
      completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    })),
    guests: DEMO_GUEST_LIST,
    guestTotals: guestTotals(DEMO_GUEST_LIST.households),
    invitationsSent: DEMO_GUEST_LIST.households.filter((household) => household.invitation === "sent").length,
    portfolio: reviewPortfolioRows(),
    messages: {
      people: messages.people,
      conversations: messages.conversations.map((conversation) => ({ id: conversation.id, kind: conversation.kind, title: conversation.title, unread: conversation.unread })),
      messageCount: messages.messages.length,
      nowMs: messages.clock.nowMs,
    },
  }),
);
