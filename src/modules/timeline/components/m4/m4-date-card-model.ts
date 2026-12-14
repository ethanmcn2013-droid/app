/**
 * The date card, the pure half: its words, the plan redrawn from the dates as
 * the owner has just left them, which of those dates a guest sees, and where
 * the card sits. No clock, no DOM, no actions, and safe in the browser.
 */

import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import type { Master3ItemPresentation } from "@/modules/timeline/lib/master3-presentation";
import { MILESTONE_STATE_LABELS } from "@/modules/timeline/lib/vocabulary";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";
import { formatLongDay } from "@/lib/projects/project-portfolio-scale";
import { bigDayNoun, buildM4Model, m4VariantOf, parseDay } from "./m4-model";

export const CARD_COPY = {
  add: "Add a date",
  adding: "Adding…",
  name: "Name",
  date: "Date",
  who: "Who sees it",
  guests: "Guests can see this",
  owner: "Just for you",
  beforeSharing: "Guests will see this when you share",
  more: "Time, place and note for guests",
  moreOnly: "More",
  time: "Time",
  place: "Place",
  note: "Note for guests",
  forYou: "Guests need to do this",
  forYouHelp: "Anyone following gets a reminder a week before.",
  ticked: "Already done",
  order: "Order on this day",
  earlier: "Earlier",
  later: "Later",
  remove: "Remove from timeline",
  done: "Done",
  saving: "Saving…",
  saved: "Saved",
  removed: "Removed.",
  shown: "Guests can see this now.",
  hidden: "Just for you now.",
  undo: "Undo",
  tryAgain: "Try again",
  failed: "That did not save. Your change is still here.",
  /** For a change with nothing typed to keep: it has gone back to how it was. */
  notSaved: "That did not save.",
  stillShown: "That did not save. Guests can still see this.",
  stillHidden: "That did not save. Guests cannot see this yet.",
  stillOn: "That did not save. The date is still on your timeline.",
  addFailed: "That did not save. Your date is still here.",
  stale: "Saved. The shared page did not update.",
  useTasks: "Use Tasks’ date",
  keepMine: "Keep mine",
  archived: "This project is archived, so its dates cannot be changed.",
  needName: "Give it a name.",
  removedHeading: "Removed dates",
  undatedHeading: "No day yet",
  putBack: "Put back",
  isBack: "Back on your timeline, just for you.",
  isBackShown: "Back on your timeline.",
  pick: "Pick from a calendar",
} as const;

export const DATE_NAME_MAX = 120;
/** A new date's name; the server holds new names shorter than renames. */
export const NEW_DATE_NAME_MAX = 80;

const going = (node: Pick<EffectiveNode, "hidden" | "audienceState">) => !node.hidden && node.audienceState !== "cancelled";

/** The big day, where the plan has one: the row that carries it, and the Project's own date for it. */
export type CardBigDay = Readonly<{ rowId: string | null; targetDate: string }>;

/**
 * The plan as it now stands, in the shape the page draws. `base` is the
 * server's copy, which keeps the name, wording and today; the dates come from
 * `nodes`, under their own ids, so a mark on the line is the date it opens.
 * Held to `ownerProjectToTimelineDto` by test. For the owner's browser only.
 */
export function ownerTimelineDto(
  base: AudienceTimelineDto,
  nodes: readonly EffectiveNode[],
  items: Readonly<Record<string, Master3ItemPresentation>>,
  bigDay: CardBigDay | null,
): AudienceTimelineDto {
  const shown = nodes.filter((node) => !node.hidden).sort((a, b) => a.sortOrder - b.sortOrder);
  const dated = shown.flatMap((node) => (node.targetDate ? [node.targetDate] : [])).sort();
  // A day the owner named as the last one and has since taken off is still the day: no other date becomes it.
  const named = nodes.find((node) => items[node.id]?.final && node.targetDate);
  const carrier = bigDay?.rowId ? shown.find((node) => node.id === bigDay.rowId && going(node)) : undefined;
  const day = bigDay ? (carrier?.targetDate ?? bigDay.targetDate) : ((named && !going(named) ? named.targetDate : dated.at(-1)) ?? null);
  const { primaryDate, ...rest } = base;
  return {
    ...rest,
    ...(day ? { primaryDate: { label: primaryDate?.label ?? "Final date", date: day } } : {}),
    sections: (Object.keys(MILESTONE_STATE_LABELS) as (keyof typeof MILESTONE_STATE_LABELS)[])
      .map((state) => ({
        state,
        label: MILESTONE_STATE_LABELS[state],
        items: shown
          .filter((node) => node.audienceState === state)
          .map((node) => ({
            publicId: node.id,
            ...(items[node.id] ? { presentation: items[node.id] } : {}),
            title: node.title,
            ...(node.targetDate ? { date: node.targetDate } : {}),
            state,
          })),
      }))
      .filter((section) => section.items.length > 0),
  };
}

/**
 * The row that is the big day: the one the owner named as the last date, else
 * the one that carries the Project's. Null when no row on the line is it.
 */
export function bigDayIdOf(nodes: readonly EffectiveNode[], items: Readonly<Record<string, Master3ItemPresentation>>, bigDay: CardBigDay | null): string | null {
  const on = (node: EffectiveNode) => going(node) && Boolean(node.targetDate);
  return nodes.find((node) => items[node.id]?.final && on(node))?.id ?? nodes.find((node) => node.id === bigDay?.rowId && on(node))?.id ?? null;
}

/** The plan has never said which date is its big day, so none of them is called that. */
export function namesNoBigDay(nodes: readonly EffectiveNode[], items: Readonly<Record<string, Master3ItemPresentation>>, bigDay: CardBigDay | null): boolean {
  return bigDay === null && !nodes.some((node) => items[node.id]?.final);
}

/**
 * The same plan with only the dates a guest is shown, for "Preview as a guest".
 * The main date goes with the big day's own row (`bigDayId`), as it does on the
 * shared page: another date on the same day does not keep it.
 */
export function guestTimelineDto(owner: AudienceTimelineDto, visibleIds: ReadonlySet<string>, bigDayId?: string | null): AudienceTimelineDto {
  const sections = owner.sections
    .map((section) => ({ ...section, items: section.items.filter((item) => visibleIds.has(item.publicId)) }))
    .filter((section) => section.items.length > 0);
  const { primaryDate, ...rest } = owner;
  const kept = primaryDate && (bigDayId ? visibleIds.has(bigDayId) : true) && sections.some((section) => section.items.some((item) => item.date === primaryDate.date));
  return { ...rest, ...(kept ? { primaryDate } : {}), sections };
}

/** What happens to the count when the big day is hidden or taken off, said before it happens. */
export type BigDayLoss = Readonly<{ text: string; keep: string; act: string }>;

export function bigDayLoss({ how, owner, bigDayId, visibleIds, shared }: {
  how: "hide" | "remove";
  owner: AudienceTimelineDto;
  bigDayId: string;
  visibleIds: ReadonlySet<string>;
  shared: boolean;
}): BigDayLoss {
  const variant = m4VariantOf(owner);
  const sections = owner.sections.map((section) => ({ ...section, items: section.items.filter((item) => item.publicId !== bigDayId) }));
  const title = owner.sections.flatMap((section) => section.items).find((item) => item.publicId === bigDayId)?.title ?? "";
  const noun = bigDayNoun(variant, title);
  const left = new Set([...visibleIds].filter((id) => id !== bigDayId));
  /** What a page without it counts to: a date, or nothing. */
  const countsTo = (dto: AudienceTimelineDto, viewer: "owner" | "guest") => {
    const model = buildM4Model(dto, { viewer });
    const mark = model.marks[model.finalIndex];
    return { empty: model.empty, mark: mark && !model.after ? `${mark.title} on ${formatLongDay(mark.date, owner.today)}` : null };
  };
  const { primaryDate: _day, ...rest } = owner;
  void _day;
  const guests = countsTo(guestTimelineDto({ ...rest, sections }, left, null), "guest");
  const page = shared ? "Their page" : "Once you share, their page";
  const theirs = guests.empty ? `${page} will have no dates on it.` : guests.mark ? `${page} will count down to ${guests.mark} instead.` : `${page} will have no countdown.`;
  // The server sends these for a wedding or an opening only while its own day is on the page.
  const emails = shared && (variant === "wedding" || variant === "launch") ? " Their reminder emails for the day stop too." : "";
  if (how === "hide") return { text: `Guests won’t see ${noun}. ${theirs}${emails}`, keep: "Keep it shown", act: "Hide it" };
  const yours = countsTo({ ...owner, sections }, "owner");
  const seen = shared && visibleIds.has(bigDayId);
  const both = seen && yours.mark !== null && yours.mark === guests.mark;
  const mine = yours.mark ? `${both ? "Your count and theirs" : "Your count"} will run to ${yours.mark} instead.` : "Your timeline will have no countdown.";
  return {
    text: `This takes ${noun} off your timeline${seen ? " and off the page guests see" : ""}. ${mine}${seen && !both ? ` ${theirs}` : ""}${seen ? emails : ""}`,
    keep: "Keep it",
    act: "Remove it",
  };
}

const RETRYABLE = /\b(try again|check your connection)\b/i;
/**
 * A save that did not go through, in words that help. A dropped connection gets
 * the plain line and Try again. Anything the server refused for a reason of its
 * own says that reason, with what still stands after it, and Try again only
 * where trying again could work.
 */
export function refusalOf(reason: string | null, plain: string): Readonly<{ message: string; retry: boolean }> {
  if (!reason || /check your connection/i.test(reason)) return { message: plain, retry: true };
  const stands = plain.startsWith(`${CARD_COPY.notSaved} `) && plain !== CARD_COPY.failed ? plain.slice(CARD_COPY.notSaved.length) : "";
  return { message: `${reason.replace(/\s+$/, "")}${stands}`, retry: RETRYABLE.test(reason) && !/\breload\b/i.test(reason) };
}

export type OffTheLine = Readonly<{ id: string; title: string; date: string | null }>;

/** The dates that are not on the line: with no day yet, and taken off by the owner. */
export function offTheLine(nodes: readonly EffectiveNode[]): Readonly<{ undated: OffTheLine[]; removed: OffTheLine[] }> {
  const row = (node: EffectiveNode): OffTheLine => ({ id: node.id, title: node.title, date: node.targetDate });
  return {
    undated: nodes.filter((node) => going(node) && !node.targetDate).map(row),
    removed: nodes
      .filter((node) => !going(node))
      .sort((a, b) => (a.targetDate ?? "9999").localeCompare(b.targetDate ?? "9999"))
      .map(row),
  };
}

/** How far off a day is, as the card's first line: a number and its words. */
export function daysAway(date: string | null, today: string): Readonly<{ num: string; words: string }> {
  if (!date) return { num: "", words: CARD_COPY.undatedHeading };
  const n = Math.round((parseDay(date) - parseDay(today)) / 86_400_000);
  if (n === 0) return { num: "Today", words: "" };
  const days = Math.abs(n) === 1 ? "day" : "days";
  return { num: String(Math.abs(n)), words: n > 0 ? `${days} to go` : `${days} ago` };
}

/** "Moved to 13 August." with the year when it is not this one. */
export function movedCopy(date: string, today: string): string {
  return `Moved to ${formatLongDay(date, today)}.`;
}

/**
 * What to say when Tasks holds another day for this date. `choose`: Tasks
 * moved it after the owner did, so both answers are offered. Otherwise the
 * owner's own day simply stands, with the way back beside it.
 */
export function tasksDateNote(
  node: Pick<EffectiveNode, "source" | "sourceTargetDate" | "targetDate" | "dateOverrideMode" | "driftDetected">,
  today: string,
): Readonly<{ text: string; choose: boolean }> | null {
  const source = node.sourceTargetDate?.slice(0, 10) ?? null;
  if (node.source !== "synced" || node.dateOverrideMode === "inherit" || !source || source === node.targetDate) return null;
  const day = formatLongDay(source, today);
  return node.driftDetected ? { text: `Tasks moved this to ${day}.`, choose: true } : { text: `Tasks has ${day}.`, choose: false };
}

/**
 * `right`: it sits in the right half of the page, so a toast goes to the left.
 * `beside`: it stands next to its mark, on this side, and `notch` runs down it.
 */
export type CardPlace = Readonly<{ left: number; top: number; notch: number; above: boolean; right: boolean; beside?: "left" | "right"; /** Its mark is off the screen, so it points at nothing. */ loose?: boolean }>;
export type CardSide = "below" | "above" | "beside";

export const cardSideOf = (place: CardPlace): CardSide => (place.beside ? "beside" : place.above ? "above" : "below");

/** How tall the card may be where it stands, so its buttons are always on screen. What does not fit scrolls inside it. */
export function cardRoom(side: CardSide, anchor: Readonly<{ top: number; bottom: number }>, view: Readonly<{ top: number; bottom: number }>, gap = 12): number {
  const room = side === "below" ? view.bottom - anchor.bottom - gap : side === "above" ? anchor.top - gap - view.top : view.bottom - view.top;
  return Math.max(240, Math.floor(room));
}

/**
 * Where the card goes, in the page's own pixels. Under the thing it belongs
 * to, kept inside the page's margins; above it when the screen has no room
 * below and has it above; beside it when neither has. It is always wholly on
 * the part of the page that is on screen, so opening one never moves the page.
 */
export function placeCard(input: {
  /** The anchor's middle, top and bottom, from the page's top left. */
  anchor: Readonly<{ x: number; top: number; bottom: number; /** Half its width, for a card beside it. */ half?: number }>;
  card: Readonly<{ width: number; height: number }>;
  pageWidth: number;
  /** The part of the page on screen. */
  view: Readonly<{ top: number; bottom: number }>;
  margin?: number;
  gap?: number;
  /** The side it opened on, which it keeps while it grows. */
  keep?: CardSide;
}): CardPlace {
  const { anchor, card, pageWidth, view, margin = 48, gap = 12, keep } = input;
  const left = Math.round(Math.max(margin, Math.min(anchor.x - card.width / 2, pageWidth - margin - card.width)));
  const roomBelow = view.bottom - anchor.bottom - gap;
  const roomAbove = anchor.top - view.top - gap;
  const onScreen = anchor.bottom > view.top && anchor.top < view.bottom;
  const side: CardSide = keep ?? (onScreen && card.height <= roomBelow ? "below" : onScreen && card.height <= roomAbove ? "above" : "beside");
  if (side === "beside") {
    const reach = (anchor.half ?? 14) + gap;
    const fitsRight = anchor.x + reach + card.width <= pageWidth - 16;
    const at = fitsRight ? anchor.x + reach : Math.max(16, anchor.x - reach - card.width);
    const middle = (anchor.top + anchor.bottom) / 2;
    const height = Math.min(card.height, view.bottom - view.top);
    const top = Math.round(Math.max(view.top, Math.min(middle - height / 2, view.bottom - height)));
    return {
      left: Math.round(at),
      top,
      notch: Math.round(Math.max(26, Math.min(middle - top, height - 26))),
      above: false,
      right: at + card.width / 2 > pageWidth / 2,
      beside: fitsRight ? "right" : "left",
      ...(onScreen ? {} : { loose: true }),
    };
  }
  const above = side === "above";
  return {
    left,
    top: Math.round(above ? anchor.top - gap - Math.min(card.height, Math.max(0, roomAbove)) : anchor.bottom + gap),
    notch: Math.round(Math.max(26, Math.min(anchor.x - left, card.width - 26))),
    above,
    right: left + card.width / 2 > pageWidth / 2,
  };
}

// ── Review mode ────────────────────────────────────────────────────────────

/**
 * Review stores nothing, so each state is asked for in the address:
 * `?say=save-failed`, `page-stale`, `saving` and `add-failed` change how the
 * next save goes; `archived` and `tasks-changed` change how the plan opens.
 */
export function reviewWriteFor(say: string | null, kind: "save" | "add"): "fail" | "stale" | "slow" | null {
  if (kind === "add") return say === "add-failed" ? "fail" : say === "saving" ? "slow" : null;
  return say === "save-failed" ? "fail" : say === "page-stale" ? "stale" : say === "saving" ? "slow" : null;
}

/** `?say=tasks-changed`: the first date still to come, moved here and then moved again in Tasks. */
export function reviewTasksChanged(nodes: readonly EffectiveNode[], today: string): EffectiveNode[] {
  const pick = nodes
    .filter((node) => going(node) && node.targetDate && node.targetDate >= today)
    .sort((a, b) => a.targetDate!.localeCompare(b.targetDate!))[0];
  if (!pick) return [...nodes];
  const later = new Date(parseDay(pick.targetDate!) + 5 * 86_400_000).toISOString().slice(0, 10);
  return nodes.map((node) =>
    node === pick
      ? { ...node, source: "synced", dateOverrideMode: "date", dateOverride: node.targetDate, sourceTargetDate: later, driftDetected: true }
      : node,
  );
}
