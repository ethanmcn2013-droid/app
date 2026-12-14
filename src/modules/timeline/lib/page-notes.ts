import type { AudienceTimelineDto } from "./audience-timeline";
import type { Master3Presentation } from "./master3-presentation";

/** What an owner writes for the shared page as a whole. Everything about one date is on that date's card. */
export const PAGE_NOTES = ["onDayNote", "venueNote", "afterNote"] as const;
export type PageNote = (typeof PAGE_NOTES)[number];
/** `null` clears a note. A key that is left out stays as it is. */
export type PageDetailsPatch = Readonly<Partial<Record<PageNote, string | null>> & { socialDetails?: boolean }>;
export const PAGE_NOTE_MAX = 400;

/** Only what the patch names changes. Every other saved setting stays, shown on the screen or not. */
export function mergePageDetails(current: Master3Presentation | undefined, patch: PageDetailsPatch): Master3Presentation {
  if (typeof patch !== "object" || patch === null) throw new TypeError("Invalid page details");
  const next: Record<string, unknown> = { ...current };
  for (const [key, value] of Object.entries(patch)) {
    if (key === "socialDetails") {
      if (typeof value !== "boolean") throw new TypeError("Invalid page details");
      next.socialDetails = value;
    } else if ((PAGE_NOTES as readonly string[]).includes(key)) {
      if (value !== null && typeof value !== "string") throw new TypeError("Invalid page details");
      const said = (value ?? "").trim();
      if (said) next[key] = said;
      else delete next[key];
    } else throw new TypeError("Invalid page details");
  }
  return next as Master3Presentation;
}

/** When the page is being looked at. Each note shows at one of these. */
export type PageMoment = "now" | "day" | "after";

/** The date guests count to, chosen as the page chooses it. `named` is false when the plan's big day is not on the page. */
export function pageDay(dto: AudienceTimelineDto): Readonly<{ date: string; title: string; hasPlace: boolean; named: boolean }> | null {
  const dated = dto.sections
    .filter((section) => section.state !== "cancelled")
    .flatMap((section) => section.items)
    .filter((item): item is typeof item & { date: string } => Boolean(item.date))
    .sort((a, b) => a.date.localeCompare(b.date));
  const big = dated.find((item) => item.presentation?.final) ?? dated.find((item) => item.date === dto.primaryDate?.date);
  const last = big ?? dated.at(-1);
  if (!last) return null;
  return { date: last.date, title: last.title, hasPlace: Boolean(last.presentation?.place ?? dto.presentation?.place ?? dto.presentation?.address), named: Boolean(big) };
}

/** The same page, opened on another day. */
export function pageAt(dto: AudienceTimelineDto, moment: PageMoment): AudienceTimelineDto {
  const day = moment === "now" ? null : pageDay(dto);
  if (!day) return dto;
  if (moment === "day") return { ...dto, today: day.date };
  const next = new Date(`${day.date}T00:00:00Z`);
  // A page that says the day is still going on says so for that long first.
  next.setUTCDate(next.getUTCDate() + Math.max(1, day.named ? dto.presentation?.during?.days ?? 1 : 1));
  return { ...dto, today: next.toISOString().slice(0, 10) };
}
