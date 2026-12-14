/**
 * Signal Timeline · Master 4, the pure half.
 *
 * One function turns the allowlisted timeline DTO (the same shape the shared
 * page renders: `ownerProjectToTimelineDto` for the owner's live plan,
 * `ownerPublicationToTimelineDto` for a frozen publication) into everything
 * the Master 4 page says: the countdown, the panel, the date marks, the
 * bottom band for the date, the owner's Guest updates and the phone list.
 *
 * Every count on the page comes from `counts` here, and nowhere else, so the
 * header, the progress bar, the rail and the list can never disagree.
 *
 * No clock reads: `dto.today` is the calendar day. No DOM: the rail's pixel
 * layout is `railLayout`, a separate pure function of a measured width.
 */

import { countDates } from "@/lib/dates/date-count";
import type { AudienceItemState, AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import type { Master3ItemPresentation, Master3Presentation } from "@/modules/timeline/lib/master3-presentation";
import { howFar, photoCountWords, type M4Photo } from "./m4-photo-model";

export type M4Viewer = "owner" | "guest";

/**
 * Master 4's presets, picked from the plan's own type: the owner's market
 * setting first, then the publication's audience kind. Weddings keep their
 * words; a launch counts to opening day and opens its doors afterwards; a
 * school year counts to the next date. Every preset calls its marks dates.
 */
export type M4Variant = "wedding" | "launch" | "school" | "plain";

export function m4VariantOf(dto: Pick<AudienceTimelineDto, "audienceKind" | "presentation">): M4Variant {
  const market = dto.presentation?.market;
  if (market === "launch") return "launch";
  if (market === "school") return "school";
  if (market === "wedding" || dto.audienceKind === "couple") return "wedding";
  if (market === "event") return "plain";
  return dto.audienceKind === "class" ? "school" : "plain";
}

/**
 * "Passed is done": a school year, or a plan the owner set that way. A date
 * behind today then counts as done. One rule, read by the plan and by the
 * dates port, so the Project page and Home count as this page does.
 */
export function passedIsDoneFor(dto: Pick<AudienceTimelineDto, "audienceKind" | "presentation">): boolean {
  return Boolean(dto.presentation?.calAll) || m4VariantOf(dto) === "school";
}

export type M4MarkState = "done" | "passed" | "next" | "today" | "upcoming";

export type M4Mark = Readonly<{
  id: string;
  index: number;
  title: string;
  date: string;
  /** "1 Aug" */
  dateShort: string;
  /** "Saturday 1 August 2026" */
  dateLong: string;
  state: M4MarkState;
  isFinal: boolean;
  isNext: boolean;
  forYou: boolean;
  key: boolean;
  note: string | null;
  /** "2pm", from the date's own time. */
  time: string | null;
  /** "The Orchard · Ballinvale", from the date's own place. */
  place: string | null;
  /** Time and place on one line ("2pm · The Orchard"); null when neither is set. */
  detail: string | null;
  daysUntil: number;
  /** The cover: the first of `photos`. What the line and the lists draw. */
  photo: M4Photo | null;
  /** Every photo this viewer may see, in order. Up to three. */
  photos: readonly M4Photo[];
  /** One spoken sentence for the mark. */
  sr: string;
}>;

export type M4Row = Readonly<{
  id: string;
  num: string;
  unit: string;
  title: string;
  isNext: boolean;
  forYou: boolean;
  note: string | null;
  detail: string | null;
  date: string;
  photo: M4Photo | null;
  /** How many photos the date has. Said in words, and only past one. */
  photoCount: number;
  sr: string;
}>;

export type M4Counts = Readonly<{
  /** Dates guests see on the line: shown, not cancelled, dated. */
  total: number;
  /** Marked done by the owner. */
  done: number;
  /** Dated before today and not marked done. */
  passed: number;
  /** Still to come (today included). */
  toCome: number;
  /** Shown but with no date yet: not on the line. */
  undated: number;
  /** On the owner's line but not the guests' (owner view only; 0 when unknown). */
  hidden: number;
}>;

export type M4CalendarItem = Readonly<{
  id: "google" | "ics" | "copy";
  label: string;
  sub: string;
}>;

export type M4Model = Readonly<{
  viewer: M4Viewer;
  variant: M4Variant;
  /** Launch, after opening day: the page stays useful as the shop's page. */
  openAfter: boolean;
  /** School exams and other windows: the days just after the final date. */
  during: boolean;
  /** Phone hero shows the place under the date (not for a school year). */
  heroPlace: boolean;
  /** Next year's timeline, shown to guests once this one has ended. */
  renew: Readonly<{ title: string; href: string; note: string }> | null;
  title: string;
  eyebrow: string;
  empty: boolean;
  hero: Readonly<{ big: string; unit1: string; unit2: string; isWord: boolean; sr: string; heroDate: string }>;
  panel: Readonly<{
    label: string;
    date: string;
    time: string | null;
    place: string | null;
    mapsHref: string | null;
    showProgress: boolean;
    showCal: boolean;
    showDirSolid: boolean;
    showDirOutline: boolean;
  }>;
  progress: Readonly<{ text: string; percent: number; label: string }>;
  counts: M4Counts;
  marks: readonly M4Mark[];
  nextIndex: number;
  finalIndex: number;
  after: boolean;
  onDay: boolean;
  dayBefore: boolean;
  lastDays: boolean;
  many: boolean;
  listHeading: string;
  /** The bottom-left band, by date. */
  band: Readonly<
    | { kind: "rows"; heading: string; rows: readonly M4Row[]; meta: string | null }
    | { kind: "doneLine"; heading: string; line: string; meta: string | null }
    | { kind: "plan"; heading: string; plan: readonly { time: string; what: string }[]; dayNote: string | null }
    | { kind: "note"; heading: string; text: string }
    | { kind: "none" }
  >;
  gettingThere: Readonly<{ placeName: string; addressLine: string | null; travelNote: string | null }> | null;
  owner: Readonly<{
    heading: string;
    followers: number | null;
    followersText: string;
    line1: string;
    line2: string | null;
    notes: readonly string[];
  }>;
  follow: Readonly<{ heading: string; pitch: string; nextEmail: string | null }>;
  forYou: readonly (M4Row & { remind: string | null; dateLong: string })[];
  /** Once the last date has passed. The owner's has the counts; a guest's only says which day it was. */
  completeLine: string;
  updated: string | null;
  calendar: Readonly<{
    label: string;
    /** School dates: one subscription to every date, so changes reach guests. */
    subscribe: boolean;
    /** The webcal:// feed Apple or Outlook subscribes to, when subscribing. */
    subscribeHref: string | null;
    flash: Readonly<{ google: string; ics: string; copy: string; googleSay: string; icsSay: string; copySay: string }>;
    eventTitle: string;
    googleHref: string;
    icsText: string;
    icsFile: string;
    copyText: string;
    note: string;
    items: readonly M4CalendarItem[];
  }> | null;
  noun: Readonly<{ one: string; many: string }>;
  fyWord: string;
  /** What a settled mark is called: "Done", or "Passed" for calendar dates. */
  doneWord: string;
  /**
   * Looking back: a wedding whose day has passed and has a photo this viewer
   * may see. The names lead and the photo stands beside them, in place of the
   * count. Null at any other time, and the page is then as it always was.
   */
  lookingBack: Readonly<{ names: string; line: string; date: string; photo: M4Photo; dateId: string }> | null;
  /** The last card of Play all: the names, and the count's own words. */
  closing: Readonly<{ names: string; words: string }>;
}>;

export type M4Options = Readonly<{
  viewer: M4Viewer;
  /** Owner only: dates guests cannot see. */
  hiddenCount?: number;
  /** Owner only: shown rows with no date. */
  undatedCount?: number;
  /** Owner only: confirmed email followers; null when unknown or not shared. */
  followers?: number | null;
  /** Owner only: whether a shared link is live. */
  shared?: boolean;
  /** The public link, when there is one. */
  shareUrl?: string | null;
  /** An absolute webcal:// feed of every date (the shared page), for subscribing. */
  feedUrl?: string | null;
  /** The plan names no big day, so `dto.primaryDate` is only its last date and is called by its own name. */
  noBigDay?: boolean;
  /** Owner only: the big day is on their line but guests cannot see it. `instead` is the date guests count to. */
  bigDayPrivate?: Readonly<{ instead: string | null }> | null;
  /** The pictures, by the ids `dto` uses: each date's in order, the cover first. Dates not in `dto` are never drawn. */
  photos?: Readonly<Record<string, readonly M4Photo[]>>;
}>;

const DAY = 86_400_000;
/** A guest's line under "Thank you for following" when the page looks back. It never says the day: the names above it do. */
export const LOOKING_BACK_LINE = "The dates and photos are here to look back on.";
const NO_PHOTOS: readonly M4Photo[] = [];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function parseDay(value: string): number {
  const [y, m, d] = value.split("-").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}
function parts(t: number) {
  const d = new Date(t);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), w: d.getUTCDay() };
}
const pad = (n: number) => (n < 10 ? "0" : "") + n;
export const fLong = (t: number) => { const p = parts(t); return `${DAYS[p.w]} ${p.d} ${MONTHS[p.m]} ${p.y}`; };
export const fShort = (t: number) => { const p = parts(t); return `${DY[p.w]} ${p.d} ${MON[p.m]}`; };
export const fDm = (t: number) => { const p = parts(t); return `${p.d} ${MON[p.m]}`; };
const fDM = (t: number) => { const p = parts(t); return `${p.d} ${MONTHS[p.m]}`; };
export const fDMY = (t: number) => { const p = parts(t); return `${p.d} ${MONTHS[p.m]} ${p.y}`; };
const ymd = (t: number) => { const p = parts(t); return `${p.y}${pad(p.m + 1)}${pad(p.d)}`; };
export function fTime(hhmm: string): string {
  const [h0, mi] = hhmm.split(":").map(Number);
  const ap = (h0 || 0) >= 12 ? "pm" : "am";
  const h = (h0 || 0) % 12 || 12;
  return `${h}${mi ? `:${pad(mi)}` : ""}${ap}`;
}
const hms = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return `${pad(h || 0)}${pad(m || 0)}00`; };
const listJoin = (a: readonly string[]) => (a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const lowerFirst = (t: string) => (/^[A-Z]{2,}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
const dot = (x: string) => `${x.replace(/[.\s]+$/, "")}.`;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

type Item = Readonly<{
  id: string;
  title: string;
  date: string | null;
  state: AudienceItemState;
  presentation: Master3ItemPresentation;
  order: number;
}>;

function itemsOf(dto: AudienceTimelineDto): Item[] {
  let order = 0;
  return dto.sections.flatMap((section) =>
    section.items.map((item) => ({
      id: item.publicId,
      title: item.title,
      date: item.date ?? null,
      state: item.state,
      presentation: (item as { presentation?: Master3ItemPresentation }).presentation ?? {},
      order: order++,
    })),
  );
}

/**
 * The big day's own noun, mid-sentence ("12 days until …"): "the wedding day",
 * "opening day", else its name. Only ever for the real big day.
 */
export function bigDayNoun(variant: M4Variant, title: string): string {
  return variant === "wedding" ? "the wedding day" : variant === "launch" ? "opening day" : dateNoun(title);
}

/**
 * Any other date, by its own name. The names the big day is saved under read
 * as a sentence does: "the big day", "the last day of term".
 */
function dateNoun(finalTitle: string): string {
  if (finalTitle === "Last day of term") return "the last day of term";
  // "The big day", "The opening": the article is not a name, so it is not capitalised mid-sentence.
  return finalTitle.replace(/^The (?=\S)/, "the ");
}

export function buildM4Model(dto: AudienceTimelineDto, options: M4Options): M4Model {
  const viewer = options.viewer;
  const isOwner = viewer === "owner";
  const p: Master3Presentation = dto.presentation ?? {};
  const T = parseDay(dto.today);
  const daysTo = (t: number) => Math.round((t - T) / DAY);
  const ty = parts(T).y;
  const yr = (t: number) => (parts(t).y !== ty ? ` ’${String(parts(t).y).slice(2)}` : "");
  const variant = m4VariantOf(dto);
  const wedding = variant === "wedding";
  const school = variant === "school";
  const calAll = passedIsDoneFor(dto);
  // A school year counts to the next date unless the owner chose otherwise.
  const countTo = p.countTo ?? (school ? "next" : "final");
  // The Timeline says "dates", for every preset and every reader.
  const noun = { one: "date", many: "dates" };
  const nounN = (n: number) => (n === 1 ? noun.one : noun.many);
  const doneVerb = school ? "passed" : "done";
  const fyWord = isOwner ? (wedding ? "For guests" : school ? "For parents" : "For everyone") : "For you";
  const followerNoun = wedding ? ["guest", "guests"] : school ? ["parent", "parents"] : ["person", "people"];

  const all = itemsOf(dto).filter((item) => item.state !== "cancelled");
  const datedItems = all
    .filter((item): item is Item & { date: string } => item.date !== null)
    .sort((a, b) => parseDay(a.date) - parseDay(b.date) || a.order - b.order);
  const undatedCount = options.undatedCount ?? all.length - datedItems.length;

  // The final date: the owner's flag, else the publication's primary
  // date, else the last dated one. Only the first two are the big day. When it
  // is not here (hidden, removed or never said), the count still runs to the
  // last date, but under that date's own name and with none of the day's words.
  const flagged = datedItems.findIndex((item) => item.presentation.final);
  const primary = dto.primaryDate && !options.noBigDay ? datedItems.findIndex((item) => item.date === dto.primaryDate!.date) : -1;
  const finalIndex = flagged >= 0 ? flagged : primary >= 0 ? primary : datedItems.length - 1;
  // Dates after the final one stay on the line in date order; the final
  // keeps its flag wherever it sits.
  const N = datedItems.length;
  const bigDayHere = N === 0 || flagged >= 0 || primary >= 0;
  const day: Master3Presentation = bigDayHere ? p : {};
  const theWedding = wedding && bigDayHere;
  const opening = variant === "launch" && bigDayHere;
  const fin = finalIndex >= 0 ? datedItems[finalIndex] : null;
  const finT = fin ? parseDay(fin.date) : null;
  const after = finT !== null && finT < T;
  const onDay = finT !== null && finT === T;
  const dayBefore = finT !== null && finT - T === DAY;
  const lastDays = onDay || dayBefore;

  // A school year's dates are calendar dates, not tasks: once a date is
  // behind us it has passed, and that is what "done" means there.
  const isDone = (item: Item & { date: string }) => item.state === "covered" || (calAll && parseDay(item.date) < T);
  const nextIndex = datedItems.findIndex((item) => !isDone(item) && parseDay(item.date) >= T);
  const many = N > 10;
  const unitNoun = fin ? day.unitNoun ?? (bigDayHere ? bigDayNoun(variant, fin.title) : dateNoun(fin.title)) : "the next date";
  const timeNote = opening ? "Doors open" : theWedding ? "Ceremony" : null;
  // Exams and other windows: the owner's "during" heading holds for its days.
  const during = Boolean(day.during) && finT !== null && after && T - finT < (day.during?.days ?? 0) * DAY;
  // A launch keeps its page after opening day: the shop is open, here.
  const openAfter = opening && after;
  const finTime = fin?.presentation.time ?? null;
  // The day's place: the final date's own place, else the plan-wide
  // place from the older presentation settings.
  const finPlace = fin?.presentation.place ?? null;
  const dayPlace = finPlace ?? day.place ?? null;
  const timePhrase = finTime ? (timeNote ? `${timeNote} at ${fTime(finTime)}` : `From ${fTime(finTime)}`) : null;

  const marks: M4Mark[] = datedItems.map((item, index) => {
    const t = parseDay(item.date);
    const done = isDone(item);
    const isNext = index === nextIndex;
    const state: M4MarkState = done ? "done" : t < T ? "passed" : isNext ? (t === T ? "today" : "next") : "upcoming";
    const note = item.presentation.note ?? null;
    const time = item.presentation.time ? fTime(item.presentation.time) : null;
    const place = item.presentation.place ?? null;
    const detail = [time, place].filter(Boolean).join(" · ") || null;
    const isFin = index === finalIndex;
    const d = daysTo(t);
    const photos = options.photos?.[item.id] ?? NO_PHOTOS;
    const when = d === 1 ? "tomorrow" : `in ${d} days`;
    const status =
      state === "done" ? (calAll ? "Passed" : "Done") : state === "passed" ? (item.presentation.forYou ? "Deadline passed" : "Date passed") : state === "today" ? "Today" : state === "next" ? "Next" : "Upcoming";
    const sr = dot(
      `${status}${item.presentation.forYou && !done && t >= T ? `, ${fyWord.toLowerCase()}` : ""}${!done && d > 0 && (isNext || item.presentation.forYou) ? `, ${when}` : ""}: ${item.title}, ${fLong(t)}${isFin && !done && finTime && timePhrase ? `, ${timePhrase.toLowerCase()}` : ""}${isFin && !done && dayPlace ? `, at ${dayPlace}` : ""}${!isFin && !done && detail ? `, ${detail}` : ""}${isFin && N > 1 ? ` (the last ${noun.one})` : ""}${note && !done ? `. ${note}` : ""}`,
    );
    return {
      id: item.id,
      index,
      title: item.title,
      date: item.date,
      dateShort: fDm(t),
      dateLong: fLong(t),
      state,
      isFinal: index === finalIndex,
      isNext,
      forYou: Boolean(item.presentation.forYou),
      key: Boolean(item.presentation.key),
      note,
      time,
      place,
      detail,
      daysUntil: d,
      photo: photos[0] ?? null,
      photos,
      sr,
    };
  });

  const counts: M4Counts = {
    // The shared rule, so this page and the Project page give one count.
    ...countDates(datedItems.map((item) => ({ date: item.date, done: item.state === "covered" })), dto.today, { passedIsDone: calAll }),
    undated: undatedCount,
    hidden: options.hiddenCount ?? 0,
  };
  // Only say complete when every date is ticked off. When the final date
  // has passed with dates still open, say when it ended and the counts,
  // the same figures the progress line and the overview use.
  const allCovered = N > 0 && counts.done === N;
  const endedLine = finT === null
    ? ""
    : [`Ended ${fDm(finT)}${yr(finT)}`, `${counts.done} of ${N} done`, counts.passed > 0 ? `${counts.passed} ${counts.passed === 1 ? "date" : "dates"} passed` : null, counts.toCome > 0 ? `${counts.toCome} still to come` : null]
        .filter(Boolean)
        .join(" · ");
  // How far along the plan is belongs to its owner. A guest is told the day, never a count.
  const completeLine = !isOwner
    ? finT === null ? "" : `${unitNoun === fin?.title ? "The last date" : cap(unitNoun)} was ${fLong(finT)}.`
    : calAll
    ? N === 1 ? `The ${noun.one} has passed.` : `All ${N} ${noun.many} have passed.`
    : allCovered
      ? N === 1 ? `The ${noun.one} is complete.` : `All ${N} ${noun.many} are complete.`
      : endedLine;

  // Countdown
  const countNext = countTo === "next" && !after && nextIndex > -1 && nextIndex !== finalIndex;
  const target = countNext ? marks[nextIndex] : fin ? marks[finalIndex] : null;
  let big = "";
  let unit1 = "";
  let unit2 = "";
  let isWord = false;
  if (!target || finT === null) {
    isWord = true;
    big = "Soon";
    // The owner has not said the day yet. Guest words are pinned by the contract test.
    unit1 = isOwner ? (undatedCount > 0 ? "dates" : "date") : undatedCount > 0 ? "dates" : "nothing";
    unit2 = isOwner || undatedCount > 0 ? "to follow" : "on the line yet";
  } else if (during && day.during) {
    isWord = true;
    big = day.during.word;
    unit1 = day.during.l1 ?? "";
    unit2 = day.during.l2 ?? "";
  } else if (after) {
    isWord = true;
    big = day.after?.word ?? (theWedding ? "Married" : opening ? "Open" : allCovered || calAll ? "Done" : "Ended");
    unit1 = day.after?.l1 ?? (theWedding && dayPlace ? `at ${placeName(dayPlace)}` : opening && dayPlace ? "now at" : opening ? "since" : "on");
    unit2 = day.after?.l2 ?? (opening && dayPlace ? placeName(dayPlace) : fDMY(finT));
  } else {
    const n = target.daysUntil;
    const nounText = countNext ? target.title : unitNoun;
    if (n === 0) { isWord = true; big = "Today"; unit1 = "is"; unit2 = nounText; }
    else { big = String(n); unit1 = n === 1 ? "day until" : "days until"; unit2 = nounText; }
  }
  const heroSr = `${[big, unit1, unit2].filter(Boolean).join(" ")}.${onDay && timePhrase ? ` ${timePhrase}.` : ""}`;

  // Panel
  const panelBase = openAfter
    ? "Opened"
    : day.panelLabel ?? (theWedding ? "The wedding day" : opening ? "Opening day" : school && countTo === "next" ? "The school year" : fin ? fin.title : "The plan");
  const panelLabel = finT !== null && countTo !== "next" ? `${panelBase} · ${DAYS[parts(finT).w]}` : panelBase;
  const panelDate =
    finT === null ? (isOwner ? "No date yet" : undatedCount > 0 ? "Dates to follow" : "No dates yet")
      : countTo === "next" && N > 1
        ? `${MON[parts(parseDay(datedItems[0].date)).m]} ${parts(parseDay(datedItems[0].date)).y} – ${MON[parts(finT).m]} ${parts(finT).y}`
        : fDMY(finT);
  const address = finPlace ?? day.address ?? day.place ?? null;
  const mapsHref = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : null;

  const percent = N ? Math.round((counts.done / N) * 100) : 0;
  const progressText = `${counts.done} of ${N} ${nounN(N)} ${doneVerb}`;

  // Coming up: never the hero's own target, the Next and a For you always in.
  let pool = marks.filter((m) => (m.state === "next" || m.state === "today" || m.state === "upcoming") && !m.isFinal);
  if (countNext && target) pool = pool.filter((m) => m.index !== target.index);
  const pick = pool.slice(0, 3);
  const fy = pool.find((m) => m.forYou);
  if (fy && pick.length === 3 && !pick.includes(fy)) pick[2] = fy;
  const rows: M4Row[] = pick.map((m) => ({
    id: m.id,
    num: m.daysUntil === 0 ? "Today" : String(m.daysUntil),
    unit: m.daysUntil === 0 ? "" : m.daysUntil === 1 ? "day" : "days",
    title: m.title,
    isNext: m.isNext && m.daysUntil !== 0,
    forYou: m.forYou,
    note: m.note,
    detail: m.detail,
    date: `${fShort(parseDay(m.date))}${yr(parseDay(m.date))}`,
    photo: m.photo,
    photoCount: m.photos.length,
    sr: dot(`${m.isNext ? (m.daysUntil === 0 ? "Today" : "Next") : "Coming up"}${m.forYou ? `, ${fyWord.toLowerCase()}` : ""}${m.daysUntil > 0 ? `, ${m.daysUntil === 1 ? "tomorrow" : `in ${m.daysUntil} days`}` : ""}: ${m.title}, ${m.dateLong}${m.detail ? `, ${m.detail}` : ""}${m.note ? `. ${m.note}` : ""}`),
  }));

  const updT = Number.isFinite(Date.parse(dto.lastUpdatedAt)) ? parseDay(new Date(dto.lastUpdatedAt).toISOString().slice(0, 10)) : null;
  const updated = updT !== null && updT <= T && T - updT <= 60 * DAY ? `Updated ${fDM(updT)}` : null;

  const kBefore = Math.max(0, N - 1);
  const doneLine = kBefore === 0
    ? `${fin ? fin.title : "The plan"} is the only ${noun.one}.`
    : !isOwner ? `${cap(unitNoun)} is next.`
    // A day that went by unticked has passed; only a ticked one is done.
    : calAll || counts.passed > 0
      ? kBefore === 1 ? `The date before ${unitNoun} has passed.` : `All ${kBefore} dates before ${unitNoun} have passed.`
      : kBefore === 1 ? `The ${noun.one} before ${unitNoun} is done.` : `All ${kBefore} ${noun.many} before ${unitNoun} are done.`;

  // A wedding whose day has passed, with a photo of the day this viewer may see (`lookingBack`, below).
  const looksBack = theWedding && after && !during && finT !== null && Boolean(marks[finalIndex]?.photo);
  let band: M4Model["band"];
  if (N === 0) band = { kind: "none" };
  else if (during) {
    band = { kind: "note", heading: cap(noun.many), text: `${fin!.title} began on ${fLong(finT!)}.` };
  } else if (after) {
    band = day.afterNote
      ? { kind: "note", heading: `From ${dto.label}`, text: day.afterNote }
      // Looking back, the names already stand over the day, so a guest is not told it twice.
      : { kind: "note", heading: isOwner ? "Afterwards" : "Thank you for following", text: !isOwner && looksBack ? LOOKING_BACK_LINE : completeLine };
  } else if (lastDays) {
    band = {
      kind: "plan",
      heading: "On the day",
      plan: finTime ? [{ time: fTime(finTime), what: timeNote ?? panelBase }] : [],
      dayNote: day.onDayNote ?? null,
    };
  } else if (rows.length > 0) band = { kind: "rows", heading: countNext ? "After that" : "Coming up", rows, meta: updated };
  else band = { kind: "doneLine", heading: "Coming up", line: doneLine, meta: updated };

  const gettingThere = lastDays && !after && (dayPlace || day.address)
    ? { placeName: placeName(dayPlace ?? day.address ?? ""), addressLine: finPlace ? null : day.address ?? null, travelNote: day.venueNote ?? null }
    : null;

  // Emails: a week before anything For you, a month, a week and a day before the final.
  const reminders: { t: number; what: string; fin?: boolean }[] = [];
  for (const m of marks) if (m.forYou && m.state !== "done" && m.state !== "passed") reminders.push({ t: parseDay(m.date) - 7 * DAY, what: `${m.title} reminder` });
  // The server's rule (`reminders` in guest-notifications): a wedding or an opening counts down by email to its own day only.
  const finalReminds = !(wedding || variant === "launch") || (bigDayHere && !options.bigDayPrivate);
  if (finT !== null && finalReminds) for (const [days, what] of [[30, "One month to go"], [7, "One week to go"], [1, "One day to go"]] as const) reminders.push({ t: finT - days * DAY, what, fin: true });
  const upcomingRem = reminders.filter((r) => r.t >= T).sort((a, b) => a.t - b.t);
  const nextRem = upcomingRem[0];
  const fyLeft = marks.filter((m) => m.forYou && parseDay(m.date) - 7 * DAY >= T);
  const finLeft = reminders.some((r) => r.fin && r.t >= T);
  const targets: string[] = [];
  if (fyLeft.length === 1) targets.push(`the ${lowerFirst(fyLeft[0].title)}`);
  else if (fyLeft.length > 1) targets.push("anything you need to do");
  if (finLeft) targets.push(unitNoun);
  const remPart = targets.length ? `reminders before ${listJoin(targets)}` : "";
  const pitch = p.pitch ?? followPitch(remPart, dto.label, wedding);
  const nextEmail = nextRem ? `Next email: ${nextRem.t === T ? "today" : `${fShort(nextRem.t)}${yr(nextRem.t)}`} · ${nextRem.what}` : null;

  // Owner column
  const fN = options.followers ?? null;
  const followersText = !options.shared
    ? "Not shared yet"
    : fN === null
      ? "Shared with a link"
      : after
        ? `${fN === 1 ? followerNoun[0] : followerNoun[1]} followed along`
        : fN === 1 ? `${followerNoun[0]} gets email updates` : fN === 0 ? `${followerNoun[1]} follow so far` : `${followerNoun[1]} get email updates`;
  // News goes out only when the owner presses send; reminders go by themselves.
  const ownerRule = remPart
    ? `${cap(followerNoun[1])} who follow get ${remPart}. When a date moves, you choose when to tell them.`
    : `When a date moves, you choose when to tell the ${followerNoun[1]} who follow.`;
  let line1: string;
  let line2: string | null;
  if (!options.shared) {
    line1 = `Share this timeline and ${followerNoun[1]} can follow along by email. Your tasks and notes stay private.`;
    line2 = null;
  } else if (after) {
    line1 = day.afterNote ? `Your note goes to your ${followerNoun[1]} once, when you publish it.` : `Everyone who followed along can still open this page.`;
    line2 = null;
  } else {
    line1 = nextRem ? `Next email: ${nextRem.what}, ${nextRem.t === T ? "today" : `${fShort(nextRem.t)}${yr(nextRem.t)}`}.` : "No more emails are scheduled.";
    line2 = ownerRule;
  }
  const notes: string[] = [];
  if (isOwner && !bigDayHere && dto.primaryDate && !options.noBigDay) notes.push(`${cap(wedding || variant === "launch" ? bigDayNoun(variant, "") : "the big day")} is not on your timeline, so this counts to ${unitNoun}.`);
  if (isOwner && bigDayHere && fin && options.bigDayPrivate) notes.push(`${cap(unitNoun)} is just for you. ${options.bigDayPrivate.instead ? `Guests count to ${options.bigDayPrivate.instead} instead.` : "Guests have no countdown."}`);
  if (counts.hidden > 0) notes.push(`${counts.hidden} ${nounN(counts.hidden)} ${counts.hidden === 1 ? "is" : "are"} just for you.`);
  if (counts.undated > 0) notes.push(`${counts.undated} ${counts.undated === 1 ? "item has" : "items have"} no date yet, so ${counts.undated === 1 ? "it isn’t" : "they aren’t"} on the line.`);
  if (counts.passed > 0) notes.push(`${counts.passed} ${counts.passed === 1 ? `date has` : "dates have"} passed without being marked done.`);

  // Phone: For you block
  const forYou = marks
    .filter((m) => m.forYou && m.state !== "done" && m.state !== "passed")
    .map((m) => {
      const remT = parseDay(m.date) - 7 * DAY;
      const remind = remT >= T ? (isOwner ? `${cap(followerNoun[1])} who follow get a reminder on ${fShort(remT)}${yr(remT)}.` : "Get a reminder a week before") : null;
      return {
        id: m.id, num: m.daysUntil === 0 ? "Today" : String(m.daysUntil), unit: m.daysUntil === 0 ? "" : m.daysUntil === 1 ? "day" : "days",
        title: m.title, isNext: m.isNext, forYou: true, note: m.note, detail: m.isFinal ? null : m.detail, photo: m.photo, photoCount: m.photos.length, date: m.dateShort, dateLong: m.dateLong, sr: m.sr, remind,
      };
    });

  // Calendar
  const eventTitle = fin && !bigDayHere ? fin.title : p.eventTitle ?? (wedding ? `${dto.label}’s wedding` : dto.label);
  let calendar: M4Model["calendar"] = null;
  if (fin && finT !== null) {
    const shareUrl = options.shareUrl ?? null;
    const timed = Boolean(finTime) && !calAll;
    const endHHMM = finTime ? `${pad(Math.min(23, Number(finTime.split(":")[0]) + 2))}:${finTime.split(":")[1] ?? "00"}` : "";
    const startStamp = timed && finTime ? `${ymd(finT)}T${hms(finTime)}` : "";
    const endStamp = timed ? `${ymd(finT)}T${hms(endHHMM)}` : "";
    const detail = `${address ? `At ${address}. ` : ""}${shareUrl ? `Dates and updates: ${shareUrl}` : ""}`.trim();
    const googleHref = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(eventTitle)}&dates=${timed ? `${startStamp}/${endStamp}&ctz=${encodeURIComponent(p.timezone ?? "Europe/Dublin")}` : `${ymd(finT)}/${ymd(finT + DAY)}`}${address ? `&location=${encodeURIComponent(address)}` : ""}${detail ? `&details=${encodeURIComponent(detail)}` : ""}`;
    const esc = (x: string) => x.replace(/([,;\\])/g, "\\$1");
    const tz = p.timezone ?? "Europe/Dublin";
    const when = timed ? [`DTSTART;TZID=${tz}:${startStamp}`, `DTEND;TZID=${tz}:${endStamp}`] : [`DTSTART;VALUE=DATE:${ymd(finT)}`, `DTEND;VALUE=DATE:${ymd(finT + DAY)}`];
    // A school year adds every date still to come, as all-day events; with
    // the shared page's feed it subscribes, so later changes reach guests.
    const future = calAll ? marks.filter((m) => m.state !== "done" && m.state !== "passed") : [];
    const futureCount = future.length;
    const feedUrl = calAll ? options.feedUrl ?? null : null;
    const subscribe = Boolean(feedUrl);
    const events = calAll && futureCount
      ? future.map((m) => {
          const t = parseDay(m.date);
          return ["BEGIN:VEVENT", `UID:${dto.publicationId}-${m.id}@signalstudio.ie`, `DTSTAMP:${ymd(T)}T090000Z`, `DTSTART;VALUE=DATE:${ymd(t)}`, `DTEND;VALUE=DATE:${ymd(t + DAY)}`, `SUMMARY:${esc(m.title)}`, ...(shareUrl ? [`URL:${shareUrl}`] : []), "END:VEVENT"];
        }).flat()
      : ["BEGIN:VEVENT", `UID:${dto.publicationId}-${ymd(finT)}@signalstudio.ie`, `DTSTAMP:${ymd(T)}T090000Z`, ...when,
          `SUMMARY:${esc(eventTitle)}`, ...(address ? [`LOCATION:${esc(address)}`] : []), ...(detail ? [`DESCRIPTION:${esc(detail)}`] : []), ...(shareUrl ? [`URL:${shareUrl}`] : []),
          "END:VEVENT"];
    const icsText = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Signal Studio//Timeline//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      ...events, "END:VCALENDAR",
    ].join("\r\n") + "\r\n";
    const which = futureCount === N ? `all ${N} dates` : futureCount === 1 ? "the last date" : `the ${futureCount} dates to come`;
    calendar = calAll && futureCount
      ? {
          label: futureCount === N ? `Add all ${N} dates` : futureCount === 1 ? "Add the last date" : `Add the ${futureCount} dates to come`,
          subscribe,
          subscribeHref: feedUrl,
          flash: subscribe
            ? { google: "Opened in a new tab", ics: "Opening your calendar app…", copy: "Dates copied", googleSay: "Google Calendar opened in a new tab. Confirm the subscription there.", icsSay: "Opening your calendar app to subscribe to the dates.", copySay: "Dates copied." }
            : { google: "Opened in a new tab", ics: "Check your downloads", copy: "Dates copied", googleSay: "Google Calendar opened in a new tab. Press Save there to add the date.", icsSay: "The calendar file is downloading. Open it to add the dates.", copySay: "Dates copied." },
          eventTitle,
          googleHref: subscribe ? `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(feedUrl!)}` : googleOf(future[0]!.title, parseDay(future[0]!.date), shareUrl),
          icsText,
          icsFile: `${dto.publicationId.replace(/[^a-z0-9-]/gi, "-")}.ics`,
          copyText: future.map((m) => `${fShort(parseDay(m.date))} ${parts(parseDay(m.date)).y}: ${m.title}`).join("; "),
          note: subscribe ? `Subscribes to ${which}, so changes reach your calendar.` : `Adds ${which} as all-day events.`,
          items: [
            { id: "google", label: "Google Calendar", sub: subscribe ? "Subscribes, so changes reach you" : "Adds the next date. Press Save there" },
            { id: "ics", label: "Apple or Outlook", sub: subscribe ? "Subscribes, so changes reach you" : "Downloads a calendar file to open" },
            { id: "copy", label: "Copy the dates", sub: "To paste anywhere" },
          ],
        }
      : {
          label: "Add to my calendar",
          subscribe: false,
          subscribeHref: null,
          flash: { google: "Opened in a new tab", ics: "Check your downloads", copy: "Date copied", googleSay: "Google Calendar opened in a new tab. Press Save there to add it.", icsSay: "The calendar file is downloading. Open it to add the date.", copySay: "Date and place copied." },
          eventTitle,
          googleHref,
          icsText,
          icsFile: `${dto.publicationId.replace(/[^a-z0-9-]/gi, "-")}.ics`,
          copyText: `${fLong(finT)}${finTime ? `, ${fTime(finTime)}` : ""}${address ? `, ${address}` : ""}`,
          note: `Adds ${eventTitle}, ${fLong(finT)}${timed && finTime ? `, from ${fTime(finTime)} (Irish time).` : ", as an all-day event."}`,
          items: [
            { id: "google", label: "Google Calendar", sub: "Opens a new tab. Press Save there" },
            { id: "ics", label: "Apple or Outlook", sub: "Downloads a calendar file to open" },
            { id: "copy", label: "Copy the date and place", sub: "To paste anywhere" },
          ],
        };
  }

  // The owner's own view never claims to be shared before it is. Guests keep their words.
  const eyebrow = p.eyebrow ?? (isOwner && !options.shared
    ? school && N > 0 ? schoolYear(datedItems.map((i) => i.date)) : "Your timeline"
    : wedding ? "A shared wedding timeline" : variant === "launch" ? "A shared opening timeline" : school ? schoolYear(datedItems.map((i) => i.date)) : "A shared timeline");
  const renew = !isOwner && after && !during && p.next
    ? { title: p.next.label, href: p.next.url, note: `Follow it to get next year’s ${noun.many}.` }
    : null;

  // Looking back, and the words Play all ends on. Both are the count's own words, said once more.
  const afterWords = [big, unit1, unit2].filter(Boolean).join(" ");
  const marriedAt = theWedding && after && !during && dayPlace && !day.after ? `Married at ${placeName(dayPlace)}` : null;
  const dayMark = finalIndex >= 0 ? marks[finalIndex] : null;
  const lookingBack = looksBack && finT !== null && dayMark?.photo
    ? { names: dto.label, line: marriedAt ?? afterWords, date: fLong(finT), photo: dayMark.photo, dateId: dayMark.id }
    : null;
  const closing = { names: dto.label, words: marriedAt && finT !== null ? `${marriedAt}, ${fDMY(finT)}` : afterWords };

  return {
    viewer,
    variant,
    openAfter,
    during,
    heroPlace: !school && (!after || openAfter),
    renew,
    title: dto.label,
    eyebrow,
    empty: N === 0,
    hero: {
      big, unit1, unit2, isWord, sr: heroSr,
      heroDate: finT === null ? panelDate : `${countNext && target ? fLong(parseDay(target.date)) : fLong(finT)}${!after && !countNext && finTime ? ` · ${fTime(finTime)}` : ""}`,
    },
    panel: {
      label: panelLabel,
      date: panelDate,
      time: !after && countTo !== "next" ? timePhrase : null,
      place: (!after || openAfter) && dayPlace ? dayPlace : null,
      mapsHref,
      showProgress: isOwner && N > 0 && !after && !lastDays,
      showCal: N > 0 && !after && !onDay,
      showDirSolid: (onDay || openAfter) && Boolean(mapsHref),
      showDirOutline: dayBefore && !after && Boolean(mapsHref),
    },
    progress: { text: progressText, percent, label: calAll ? "Dates passed" : "Dates done" },
    counts,
    marks,
    nextIndex,
    finalIndex,
    after,
    onDay,
    dayBefore,
    lastDays,
    many,
    listHeading: "Dates",
    band,
    gettingThere,
    owner: { heading: wedding ? "Guest updates" : school ? "Parent updates" : "Updates", followers: options.shared ? fN : null, followersText, line1, line2, notes },
    follow: { heading: "Follow along", pitch, nextEmail },
    forYou,
    completeLine,
    updated,
    calendar,
    noun,
    fyWord,
    doneWord: calAll ? "Passed" : "Done",
    lookingBack,
    closing,
  };
}

/**
 * What following brings, in every place a guest can follow. Reminders go by
 * themselves; news goes only when it is sent, so it is never promised.
 */
export function followPitch(reminders: string, label: string, wedding: boolean): string {
  const from = wedding && (!/ (&|and) /i.test(label) || /wedding/i.test(label)) ? "the couple" : label;
  return `Get ${reminders ? `${reminders}, and ` : ""}any news from ${dot(from)} This page always has the latest dates.`;
}

function googleOf(title: string, t: number, shareUrl: string | null): string {
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${ymd(t)}/${ymd(t + DAY)}${shareUrl ? `&details=${encodeURIComponent(`Dates and updates: ${shareUrl}`)}` : ""}`;
}

/** "School year 2026–27", from the first and last dates. */
function schoolYear(dates: readonly string[]): string {
  if (!dates.length) return "A shared school year";
  const y1 = parts(parseDay(dates[0]!)).y;
  const y2 = parts(parseDay(dates[dates.length - 1]!)).y;
  return y1 === y2 ? `School year ${y1}` : `School year ${y1}–${String(y2).slice(2)}`;
}

function placeName(place: string): string {
  return place.split("·")[0]!.trim();
}

// ── Rail layout ──────────────────────────────────────────────────────────

/** Clear space between the words of neighbouring dates at either end of the line. */
const LABEL_GAP = 14;

export type RailNode = Readonly<{
  x: number;
  label: "left" | "right" | "center" | null;
  /** How the mark's words are set, whether or not they are drawn. */
  align: "left" | "right" | "center";
  /** Label left offset relative to the node box (28px wide). */
  labelOffset: number;
  /** Narrower than the rest at either end, where the next label would meet it. */
  labelWidth: number;
}>;

export type RailLayout = Readonly<{
  nodes: readonly RailNode[];
  /** From each end of the line to its first and last mark. */
  inset: number;
  /** The line has photos, so its marks are larger. */
  photos: boolean;
  labelWidth: number;
  doneEnd: number;
  /** The travelled line, as the marks it runs between and how far. Null when nothing is behind us. */
  done: Readonly<{ from: number; frac: number; stop: number }> | null;
  months: readonly { text: string; left: number; width: number; /** The mark it names. */ at: number; /** The line after it breaks where months are skipped. */ breaks: boolean }[];
  monthLines: readonly { left: number; width: number }[];
  monthBreaks: readonly number[];
}>;

/**
 * Master 4's rail on a measured width: even spacing edge to edge; with more
 * than 10 marks, labels go to the final, Next, For you, key dates, the first
 * date, then any that fit. Unlabelled marks become buttons with a tip.
 */
export function railLayout(model: Pick<M4Model, "marks" | "nextIndex" | "after">, width: number, today: string): RailLayout {
  const marks = model.marks;
  const N = marks.length;
  const last = N - 1;
  const photos = marks.some((mark) => mark.photo);
  const inset = photos ? 24 : 14;
  const xs = N >= 2 ? marks.map((_, i) => inset + (i * (width - inset * 2)) / (N - 1)) : [width / 2];
  const spacing = N > 1 ? xs[1] - xs[0] : 300;
  const many = N > 10;
  const lw = many ? 116 : Math.max(72, Math.min(156, Math.floor(spacing - 10)));
  const baseAlign = (i: number): "left" | "right" | "center" => (N >= 2 && i === 0 ? "left" : N >= 2 && i === last ? "right" : "center");
  const extentAt = (i: number, a: "left" | "right" | "center"): [number, number] => {
    const x = xs[i];
    return a === "left" ? [x - inset, x - inset + lw] : a === "right" ? [x + inset - lw, x + inset] : [x - lw / 2, x + lw / 2];
  };
  const labelled: Record<number, "left" | "right" | "center"> = {};
  if (!many) marks.forEach((_, i) => { labelled[i] = baseAlign(i); });
  else {
    const acc: [number, number][] = [];
    const tryAdd = (i: number) => {
      if (i < 0 || i > last || labelled[i]) return;
      const options: ("left" | "right" | "center")[] = i === 0 ? ["left"] : i === last ? ["right"] : ["center", "right", "left"];
      for (const a of options) {
        const iv = extentAt(i, a);
        if (iv[0] < 0 || iv[1] > width) continue;
        if (acc.every((o) => iv[1] + 10 <= o[0] || iv[0] >= o[1] + 10)) { acc.push(iv); labelled[i] = a; return; }
      }
    };
    const order: number[] = [];
    const finalIdx = marks.findIndex((m) => m.isFinal);
    if (finalIdx >= 0) order.push(finalIdx);
    order.push(last);
    if (model.nextIndex > -1) order.push(model.nextIndex);
    marks.forEach((m) => { if (m.forYou && m.state !== "done") order.push(m.index); });
    marks.forEach((m) => { if (m.key) order.push(m.index); });
    order.push(0);
    order.forEach(tryAdd);
    marks.forEach((_, i) => tryAdd(i));
  }
  // The first and last labels start at the line's ends, so they reach further
  // in than the others. They give way, and wrap, where the next label's words
  // would meet them.
  const endWidth = (i: number): number => {
    const beside = many || N < 3 ? undefined : i === 0 ? marks[1] : i === last ? marks[last - 1] : undefined;
    if (!beside) return lw;
    const reach = Math.min(lw, beside.title.length * 6.6) / 2;
    return Math.max(64, Math.min(lw, Math.floor(spacing + inset - reach - LABEL_GAP)));
  };
  const nodes: RailNode[] = marks.map((_, i) => {
    const a = labelled[i] ?? null;
    const al = a ?? baseAlign(i);
    const w = endWidth(i);
    return { x: xs[i], label: a, align: al, labelWidth: w, labelOffset: al === "left" ? 14 - inset : al === "right" ? 14 + inset - w : 14 - lw / 2 };
  });

  // The travelled line runs to today, between the last settled mark and the next.
  const T = parseDay(today);
  let doneEnd = -1;
  let done: RailLayout["done"] = null;
  // It stops short of the next mark, whose ring stands on the line.
  const stop = photos ? 28 : 16;
  if (model.after) { doneEnd = xs[last]; done = { from: last, frac: 0, stop: 0 }; }
  else {
    let lastSettled = -1;
    marks.forEach((m, i) => { if (parseDay(m.date) < T) lastSettled = i; });
    const nextAt = marks.findIndex((m) => parseDay(m.date) >= T);
    if (lastSettled >= 0 && nextAt > lastSettled) {
      const a = parseDay(marks[lastSettled].date);
      const b = parseDay(marks[nextAt].date);
      const frac = Math.max(0, Math.min(1, (T - a) / Math.max(1, b - a)));
      doneEnd = Math.min(xs[lastSettled] + frac * (xs[nextAt] - xs[lastSettled]), xs[nextAt] - stop);
      done = { from: lastSettled, frac, stop };
    } else if (lastSettled === last && N > 0) { doneEnd = xs[last]; done = { from: last, frac: 0, stop: 0 }; }
  }

  // Month line, generated from the dates.
  type K = { i: number; m: number; y: number; text: string; w: number; left: number };
  const marksM: K[] = [];
  marks.forEach((m, i) => {
    const pt = parts(parseDay(m.date));
    const q = i > 0 ? parts(parseDay(marks[i - 1].date)) : null;
    if (!q || q.m !== pt.m || q.y !== pt.y) marksM.push({ i, m: pt.m, y: pt.y, text: "", w: 0, left: 0 });
  });
  const kept: K[] = [];
  marksM.forEach((k, j) => {
    const prev = kept[kept.length - 1];
    k.text = MON[k.m] + (j > 0 && marksM[j - 1].y !== k.y ? ` ’${String(k.y).slice(2)}` : "");
    k.w = Math.round(k.text.length * 7.6 + 6);
    k.left = Math.max(0, Math.min(width - k.w, xs[k.i] - k.w / 2));
    if (!prev || k.left >= prev.left + prev.w + 8) kept.push(k);
  });
  const monthLines: { left: number; width: number }[] = [];
  const monthBreaks: number[] = [];
  const broken = new Set<number>();
  const seg = (x1: number, x2: number) => { if (x2 - x1 >= 8) monthLines.push({ left: x1, width: x2 - x1 }); };
  kept.forEach((k, j) => {
    const nk = kept[j + 1];
    const x1 = k.left + k.w + 10;
    if (!nk) { if (k.i < last) seg(x1, xs[last]); return; }
    const x2 = nk.left - 10;
    const gap = nk.y * 12 + nk.m - (k.y * 12 + k.m);
    if (gap > 1 && x2 - x1 > 40) {
      const mid = (x1 + x2) / 2;
      seg(x1, mid - 9); seg(mid + 9, x2);
      monthBreaks.push(mid);
      broken.add(j);
    } else seg(x1, x2);
  });

  return { nodes, inset, photos, labelWidth: lw, doneEnd, done, months: kept.map((k, j) => ({ text: k.text, left: k.left, width: k.w, at: k.i, breaks: broken.has(j) })), monthLines, monthBreaks };
}

type Length = number | string;
/** Where everything on the line goes, as CSS takes it. */
export type RailPlaces = Readonly<{
  nodes: readonly Readonly<{ left: Length; labelLeft: Length; labelWidth: Length }>[];
  rail: Readonly<{ left: Length; width: Length }>;
  doneWidth: Length | null;
  months: readonly Readonly<{ left: Length; width: Length }>[];
  monthLines: readonly Readonly<{ left: Length; width: Length }>[];
  monthBreaks: readonly Length[];
}>;

/** On a measured line: pixels. */
export function railPlaces(layout: RailLayout): RailPlaces {
  const xs = layout.nodes.map((node) => node.x);
  const x0 = xs[0] ?? 0;
  return {
    nodes: layout.nodes.map((node) => ({ left: node.x - 14, labelLeft: node.labelOffset, labelWidth: node.labelWidth })),
    rail: { left: x0, width: Math.max(0, (xs.at(-1) ?? 0) - x0) },
    doneWidth: layout.doneEnd > x0 ? layout.doneEnd - x0 : null,
    months: layout.months,
    monthLines: layout.monthLines,
    monthBreaks: layout.monthBreaks,
  };
}

/**
 * The same places before the line has been measured, which is how the server
 * draws it: written against the page's own width (`100cqw`), so the browser
 * finds them where they are and nothing jumps when the page wakes up. Held to
 * `railPlaces` by test, at every width the line is drawn.
 */
export function railFluidPlaces(model: Pick<M4Model, "marks">, layout: RailLayout): RailPlaces {
  const N = model.marks.length;
  const last = N - 1;
  const { inset } = layout;
  const many = N > 10;
  const step = N > 1 ? `((100cqw - ${inset * 2}px) / ${last})` : "300px";
  const x = (i: number) => (N > 1 ? `(${inset}px + ${step} * ${i})` : "50cqw");
  const label = many ? "116px" : `max(72px, min(156px, ${step} - 10px))`;
  const widthAt = (i: number) => {
    const beside = many || N < 3 ? undefined : i === 0 ? model.marks[1] : i === last ? model.marks[last - 1] : undefined;
    return beside ? `max(64px, min(${label}, ${step} + ${inset - LABEL_GAP}px - min(${label}, ${(beside.title.length * 6.6).toFixed(1)}px) / 2))` : label;
  };
  const monthLeft = layout.months.map((m) => `max(0px, min(100cqw - ${m.width}px, ${x(m.at)} - ${m.width / 2}px))`);
  const lines: { left: Length; width: Length }[] = [];
  const breaks: Length[] = [];
  layout.months.forEach((m, j) => {
    const from = `(${monthLeft[j]} + ${m.width + 10}px)`;
    const to = j < layout.months.length - 1 ? `(${monthLeft[j + 1]} - 10px)` : m.at < last ? x(last) : null;
    if (!to) return;
    if (!m.breaks) { lines.push({ left: `calc(${from})`, width: `max(0px, ${to} - ${from})` }); return; }
    const half = `((${to} - ${from}) / 2 - 9px)`;
    lines.push({ left: `calc(${from})`, width: `max(0px, ${half})` }, { left: `calc((${from} + ${to}) / 2 + 9px)`, width: `max(0px, ${half})` });
    breaks.push(`calc((${from} + ${to}) / 2)`);
  });
  return {
    nodes: layout.nodes.map((node, i) => ({
      left: `calc(${x(i)} - 14px)`,
      labelLeft: node.align === "left" ? 14 - inset : node.align === "right" ? `calc(${14 + inset}px - ${widthAt(i)})` : `calc(14px - ${label} / 2)`,
      labelWidth: widthAt(i),
    })),
    rail: { left: N > 1 ? inset : "50cqw", width: N > 1 ? `calc(${step} * ${last})` : 0 },
    doneWidth: !layout.done || (layout.done.from === 0 && layout.done.frac === 0) ? null
      : layout.done.stop === 0 ? `calc(${step} * ${layout.done.from})`
      : `max(0px, min(${step} * ${+(layout.done.from + layout.done.frac).toFixed(5)}, ${step} * ${layout.done.from + 1} - ${layout.done.stop}px))`,
    months: layout.months.map((m, j) => ({ left: monthLeft[j]!, width: m.width })),
    monthLines: lines,
    monthBreaks: breaks,
  };
}

// ── Phone list ───────────────────────────────────────────────────────────

export type M4PhoneRow =
  | Readonly<{ kind: "done"; count: number; text: string; what: string; marks: readonly M4Mark[] }>
  | Readonly<{ kind: "more"; count: number; text: string }>
  | Readonly<{ kind: "row"; mark: M4Mark; sub: string | null }>;

/** Two or more settled dates fold into one line; long lists keep the next 5, every For you and the final. */
export function phoneRows(model: M4Model, showDone: boolean, showMore: boolean): M4PhoneRow[] {
  const keepPassed = !model.lastDays && !model.after;
  const settled = model.marks.filter((m) => (m.state === "done" || m.state === "passed") && !(keepPassed && m.forYou));
  const canGroup = settled.length >= 2;
  const toCome = model.marks.filter((m) => m.state !== "done" && m.state !== "passed");
  const visible = new Set<number>();
  if (model.many && !showMore) {
    toCome.slice(0, 5).forEach((m) => visible.add(m.index));
    toCome.forEach((m) => { if (m.forYou || m.isFinal) visible.add(m.index); });
  } else toCome.forEach((m) => visible.add(m.index));
  const out: M4PhoneRow[] = [];
  const doneVerb = model.variant === "school" ? "passed" : "done";
  // A guest is told which dates are behind them, never how many are done.
  const owner = model.viewer === "owner";
  const folded = `${settled.length} ${settled.length === 1 ? model.noun.one : model.noun.many}`;
  if (canGroup) out.push({
    kind: "done",
    count: settled.length,
    text: !owner ? (toCome.length > 0 ? `${settled.length} earlier ${model.noun.many}` : folded) : model.after ? model.completeLine : `${folded} ${doneVerb}`,
    what: owner ? `the ${settled.length} already done` : toCome.length > 0 ? "the earlier dates" : "the dates",
    marks: settled,
  });
  const fyBlock = model.forYou.length > 0 && !model.lastDays && !model.after;
  for (const m of model.marks) {
    const isSettled = m.state === "done" || m.state === "passed";
    if (isSettled) {
      if (canGroup && !showDone && settled.includes(m)) continue;
      // With a photo it is a memory, so it says how long ago. The owner still hears of one that was never ticked.
      const passed = m.state === "passed" && (owner || !m.photo) ? (m.forYou ? "Deadline passed" : "Date passed") : null;
      out.push({ kind: "row", mark: m, sub: [passed ?? (m.photo ? howFar(m.daysUntil) : null), photoCountWords(m.photos.length)].filter(Boolean).join(" · ") || null });
      continue;
    }
    if (visible.has(m.index)) {
      const when = (m.isNext || m.forYou) && m.daysUntil > 0 ? (m.daysUntil === 1 ? "Tomorrow" : `In ${m.daysUntil} days`) : "";
      const note = !(m.forYou && fyBlock) ? m.note : null;
      // The final's time and place live in the hero and the day card.
      const detail = !m.isFinal && !(m.forYou && fyBlock) ? m.detail : null;
      out.push({ kind: "row", mark: m, sub: subLine([when, detail, note, photoCountWords(m.photos.length)]) });
      continue;
    }
    const prev = out[out.length - 1];
    if (prev && prev.kind === "more") out[out.length - 1] = { kind: "more", count: prev.count + 1, text: "" };
    else out.push({ kind: "more", count: 1, text: "" });
  }
  return out.map((r) => (r.kind === "more" ? { ...r, text: `Show ${r.count} more ${r.count === 1 ? model.noun.one : model.noun.many}` } : r));
}

/**
 * A row's small line: its parts joined by " · ". A part that ends in one full
 * stop loses it when another part follows, so a note never reads ". · 3 photos".
 * The last part is left as it was written.
 */
export function subLine(parts: readonly (string | null | undefined | false)[]): string | null {
  const said = parts.filter((part): part is string => Boolean(part));
  return said.map((part, index) => (index < said.length - 1 ? part.replace(/(?<!\.)\.$/, "") : part)).join(" · ") || null;
}

/**
 * The guest page with only the page notes it shows today. The rest are left
 * out, so nothing written ahead can be read early in the page's source.
 * The model decides, so what is sent and what is drawn cannot disagree.
 */
export function withNotesDue(dto: AudienceTimelineDto): AudienceTimelineDto {
  if (!dto.presentation) return dto;
  const { onDayNote, venueNote, afterNote, ...presentation } = dto.presentation;
  if (!onDayNote && !venueNote && !afterNote) return dto;
  const { band, gettingThere } = buildM4Model(dto, { viewer: "guest" });
  return {
    ...dto,
    presentation: {
      ...presentation,
      ...(onDayNote && band.kind === "plan" && band.dayNote === onDayNote ? { onDayNote } : {}),
      ...(venueNote && gettingThere?.travelNote === venueNote ? { venueNote } : {}),
      ...(afterNote && band.kind === "note" && band.text === afterNote ? { afterNote } : {}),
    },
  };
}
