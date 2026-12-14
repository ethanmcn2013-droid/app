/**
 * Sharing, the pure half: its words, which state the sheet is in, and review
 * mode's way into each one. No DOM, no actions, and safe in the browser.
 */

import { formatLongDay } from "@/lib/projects/project-portfolio-scale";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";
import type { SharedPageDifference, SharedPageView } from "@/modules/timeline/server/shared-page";

export const SHARE_COPY = {
  share: "Share",
  sharing: "Sharing…",
  copy: "Copy link",
  copied: "Copied",
  anyone: "Anyone with the link can open the page. No sign-in.",
  live: "Guests see changes as soon as you save.",
  off: "Sharing is off, so nobody can open the page. Your choices are kept. Sharing again makes a new link.",
  noLink: "The last link has stopped working, so nobody can open the page. Get a new link to share it again.",
  paused: "Sharing is paused right now. Your choices are kept.",
  archivedLive: "This project is archived. The link still works until you turn it off.",
  archived: "This project is archived, so it cannot be shared.",
  member: "Only the project’s owner can change sharing.",
  nothing: "There is nothing to share yet.",
  addFirst: "Add a date first, then share.",
  addDate: "Add a date",
  chooseOne: "Choose at least one date guests can see, then share.",
  listLeft: "Your dates",
  listRight: "Guests can see",
  noDay: "No day yet",
  once: "Copy it now. This link can only be shown once.",
  cannotShow: "That link can’t be shown again. Get a new link to copy one.",
  shared: "Shared.",
  sharedCopied: "Shared. The link is copied.",
  newReady: "This is your new link.",
  newCopied: "This is your new link. It is copied.",
  copyBlocked: "That did not copy. The link is selected, so you can copy it from here.",
  newLink: "Get a new link",
  gettingLink: "Getting a link…",
  keepLink: "Keep this link",
  turnOff: "Turn off sharing",
  turningOff: "Turning off…",
  turnOffHelp: "The page goes off for everyone. Your choices are kept.",
  keepOn: "Keep sharing",
  turnedOff: "Sharing is off.",
  details: "Page details",
  update: "Update the shared page",
  updating: "Updating…",
  updated: "The shared page is up to date.",
  listChanged: "Your timeline changed, so this list is new. Check it, then update.",
  older: "Older links",
  olderHelp: "These still work, and show the dates as they were.",
  olderOff: "Turn off",
  olderOffHelp: "Nobody with this older link will be able to open it.",
  olderKeep: "Keep it",
  olderGone: "That older link is off.",
  switchFailed: "One of your changes did not save, so nothing was shared. Check your dates, then share.",
  failed: "That did not go through. Check your connection and try again.",
} as const;

/** Where the page stands, whatever else is true of the plan. */
export type ShareStatus =
  /** Never shared. */
  | "private"
  | "on"
  /** Shared, but its link ended, so nobody can open it. */
  | "no-link"
  | "off";

export function shareStatusOf(page: Pick<SharedPageView, "state" | "hasWorkingLink"> | null): ShareStatus {
  if (page?.state === "published") return page.hasWorkingLink ? "on" : "no-link";
  return page?.state === "unpublished" ? "off" : "private";
}

export type ShareRow = Readonly<{ id: string; title: string; date: string | null; visible: boolean }>;

/** The plan's dates as the sheet lists them: by day, then the ones with no day. Removed dates are not there. */
export function shareRows(nodes: readonly EffectiveNode[], visibleIds: ReadonlySet<string>): ShareRow[] {
  return nodes
    .filter((node) => !node.hidden && node.audienceState !== "cancelled")
    .sort((a, b) => (a.targetDate ?? "9999").localeCompare(b.targetDate ?? "9999") || a.sortOrder - b.sortOrder)
    .map((node) => ({ id: node.id, title: node.title, date: node.targetDate, visible: visibleIds.has(node.id) }));
}

/** "Guests will see 5 dates. 3 are just for you." */
export function countLine(rows: readonly ShareRow[], live: boolean): string {
  const shown = rows.filter((row) => row.visible).length;
  const own = rows.length - shown;
  const see = live ? "Guests see" : "Guests will see";
  if (shown === 0) return `${see} no dates${live ? "" : " yet"}.`;
  const dates = `${shown} ${shown === 1 ? "date" : "dates"}`;
  if (own === 0) return `${see} ${shown > 1 ? "all " : ""}${dates}.`;
  return `${see} ${dates}. ${own} ${own === 1 ? "is" : "are"} just for you.`;
}

/** What "Get a new link" does, with the people it keeps. Null: nobody could count them. */
export function newLinkLine(followers: number | null): string {
  const stays =
    followers === 0 ? ""
    : followers === null ? " Anyone following stays with you."
    : followers === 1 ? " The 1 person following stays with you."
    : ` The ${followers} people following stay with you.`;
  return `The old link stops working.${stays}`;
}

export function differencesLine(count: number): string {
  return count === 1 ? "1 date differs from the shared page" : `${count} dates differ from the shared page`;
}

/** One difference, said from both sides. */
export function differenceLine(difference: SharedPageDifference, today: string): Readonly<{ title: string; text: string }> {
  const { kind, pageTitle, pageDate, planTitle, planDate } = difference;
  if (kind === "gone") return { title: pageTitle, text: "Guests still see this. It is not on your timeline any more." };
  const title = planTitle ?? pageTitle;
  const day = (date: string | null) => (date ? formatLongDay(date, today) : "no day");
  if (kind === "countdown") {
    return { title: "The countdown", text: `Guests count down to ${day(pageDate)}, but no date they can see is on that day. Updating the page stops that count.` };
  }
  const renamed = pageTitle !== title;
  const moved = pageDate !== planDate;
  if (renamed && moved) return { title, text: `Guests see ${pageTitle}, ${day(pageDate)}. You have ${day(planDate)}.` };
  if (renamed) return { title, text: `Guests see it as ${pageTitle}.` };
  if (moved) return { title, text: `Guests see ${day(pageDate)}. You have ${day(planDate)}.` };
  return { title, text: "Its details have changed." };
}

// ── Review mode ────────────────────────────────────────────────────────────

/** Any of these in `?say=` opens the sheet. Most also change what it opens on, or how it goes. */
const REVIEW_STARTS = {
  share: null,
  "share-private": "private",
  "share-empty": "private",
  "share-saving": "private",
  "share-failed": "private",
  "share-paused": "private",
  "share-once": "private",
  "share-on": "on",
  "share-old": "on",
  "share-ends": "on",
  "share-differs": "on",
  "share-changed": "on",
  "share-older": "on",
  "share-copy-blocked": "on",
  "share-cannot-show": "on",
  "share-link-failed": "on",
  "share-no-link": "no-link",
  "share-off": "off",
  "share-archived": "on",
  "share-archived-private": "private",
  "share-member": null,
} as const satisfies Record<string, ShareStatus | null>;
export type ReviewShareState = keyof typeof REVIEW_STARTS;
export const REVIEW_SHARE_STATES = Object.keys(REVIEW_STARTS) as readonly ReviewShareState[];

export function reviewShareState(say: string | null | undefined): ReviewShareState | null {
  return REVIEW_SHARE_STATES.find((state) => state === say) ?? null;
}

/** Review only: the plan's shared page in the state the address asks for. Nothing is stored. */
export function reviewSharedPage(
  say: string | null | undefined,
  plan: Readonly<{ shared: boolean; visibleNodeIds: readonly string[]; nodes: readonly EffectiveNode[]; today: string; publicationId: string | null }>,
): SharedPageView {
  const state = reviewShareState(say);
  const status = (state && REVIEW_STARTS[state]) ?? (plan.shared ? "on" : "private");
  const year = Number(plan.today.slice(0, 4));
  const [first, second] = shareRows(plan.nodes, new Set(plan.visibleNodeIds))
    .flatMap((row) => (row.visible && row.date && row.date >= plan.today ? [{ ...row, date: row.date }] : []));
  const weekBefore = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10);
  const differences: SharedPageDifference[] = [];
  if (state === "share-differs" || state === "share-changed") {
    if (first) differences.push({ nodeId: first.id, kind: "changed", pageTitle: first.title, pageDate: weekBefore(first.date), planTitle: first.title, planDate: first.date });
    if (second) differences.push({ nodeId: second.id, kind: "changed", pageTitle: `${second.title}, to confirm`, pageDate: second.date, planTitle: second.title, planDate: second.date });
  }
  return {
    publicationId: plan.publicationId,
    state: status === "private" ? "draft" : status === "off" ? "unpublished" : "published",
    visibleNodeIds: state === "share-empty" ? [] : plan.visibleNodeIds,
    bigDayNodeId: null,
    hasWorkingLink: status === "on",
    canCopyLink: status === "on" && state !== "share-cannot-show",
    linkEndsOn: state === "share-ends" ? `${year + 1}-10-01` : null,
    publishedAt: null,
    lastUpdatedAt: null,
    timezone: null,
    differences,
    differencesKey: "review",
    olderLinks: state === "share-older"
      ? [{ publicationId: "review-older", label: "Family dates", publishedAt: new Date(Date.UTC(year, 1, 2, 12)), dateCount: 3 }]
      : [],
  };
}
