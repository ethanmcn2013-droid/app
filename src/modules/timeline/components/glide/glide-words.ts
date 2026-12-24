/** What the wedding view says about a date, and where. Plain functions, no DOM. */

import type { M4Mark, M4Model } from "../m4/m4-model";
import { howFar } from "../m4/m4-photo-model";

export const yearOf = (mark: Pick<M4Mark, "date">) => mark.date.slice(0, 4);
export const dayOf = (mark: Pick<M4Mark, "date">) => String(Number(mark.date.slice(8, 10)));
export const monthOf = (mark: Pick<M4Mark, "dateShort">) => mark.dateShort.replace(/^\d+ /, "");

/** This year, from any date on the line and the days until it. */
export function thisYear(marks: readonly M4Mark[]): string {
  const [mark] = marks;
  return mark ? new Date(Date.parse(mark.date) - mark.daysUntil * 86_400_000).toISOString().slice(0, 4) : "";
}

/** The dates whose year is worth saying: the first, and each one that turns to another year. */
export function yearsSaid(marks: readonly M4Mark[]): ReadonlySet<string> {
  return new Set(marks.filter((mark, i) => i === 0 || yearOf(marks[i - 1]) !== yearOf(mark)).map((mark) => mark.id));
}

/** How far off a date is. Empty where its own tag already says it is today. */
export const farOf = (mark: M4Mark) => (mark.daysUntil === 0 && mark.isNext && !mark.isFinal ? "" : howFar(mark.daysUntil));

/** Under a title: how far off the date is, and what is still to know about it. */
export function subOf(mark: M4Mark): string {
  return [farOf(mark), mark.daysUntil >= 0 ? mark.detail?.replace(" · ", ", ") : null].filter(Boolean).join(", ");
}

/** A date to come that says more than its day: a note, or something for the reader to do. */
export type Telling = Readonly<{ mark: M4Mark; /** "Get a reminder a week before". */ remind: string | null }>;

/**
 * What stands under the line about the dates to come. The line already has
 * their days, times and places, so only what is left to say is said here. Also
 * on the last days and after the wedding: a brunch the day after has its note.
 */
export function tellings(model: M4Model): Telling[] {
  const asks = new Map(model.forYou.map((ask) => [ask.id, ask.remind]));
  return model.marks
    .filter((mark) => mark.daysUntil >= 0 && mark.state !== "done" && (mark.note || asks.has(mark.id)))
    .map((mark) => ({ mark, remind: asks.get(mark.id) ?? null }));
}

/** Whether the band has anything the line and `tellings` have not. How far along a plan is belongs to its owner, who has the bar for it. */
export const hasBand = (model: M4Model) => model.band.kind === "plan" || model.band.kind === "note";

/** The number at the top. After the wedding it counts the days married. */
export function heroOf(model: M4Model): M4Model["hero"] {
  const { daysSince, hero } = model;
  if (daysSince === null) return hero;
  const unit1 = daysSince === 1 ? "day" : "days";
  return { ...hero, big: String(daysSince), unit1, unit2: "married", isWord: false, sr: `${daysSince} ${unit1} married.` };
}

/** The dates that were added while this page is open, by id: what pops in is let go of after a moment, and this never is. The same set when there is nothing new. */
export function keptOf(kept: ReadonlySet<string>, marks: readonly M4Mark[], isFresh: (mark: M4Mark) => boolean): ReadonlySet<string> {
  const added = marks.filter((mark) => !kept.has(mark.id) && isFresh(mark));
  return added.length > 0 ? new Set([...kept, ...added.map((mark) => mark.id)]) : kept;
}
