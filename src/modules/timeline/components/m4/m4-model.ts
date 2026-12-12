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
  /** Hidden from guests by the owner (owner view only; 0 when unknown). */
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
}>;

export type M4Options = Readonly<{
  viewer: M4Viewer;
  /** Owner only: dates hidden from guests. */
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
}>;

const DAY = 86_400_000;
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
 * The noun the countdown speaks, mid-sentence ("12 days until …"): "the wedding
 * day", "opening day", else the final date's own name. The names the big day is
 * saved under read as a sentence does: "the big day", "the last day of term".
 */
function unitNounFor(p: Master3Presentation, variant: M4Variant, finalTitle: string): string {
  if (p.unitNoun) return p.unitNoun;
  if (variant === "wedding") return "the wedding day";
  if (variant === "launch") return "opening day";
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
  const launch = variant === "launch";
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
  // date, else the last dated one.
  const flagged = datedItems.findIndex((item) => item.presentation.final);
  const primary = dto.primaryDate ? datedItems.findIndex((item) => item.date === dto.primaryDate!.date) : -1;
  const finalIndex = flagged >= 0 ? flagged : primary >= 0 ? primary : datedItems.length - 1;
  // Dates after the final one stay on the line in date order; the final
  // keeps its flag wherever it sits.
  const N = datedItems.length;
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
  const unitNoun = fin ? unitNounFor(p, variant, fin.title) : "the next date";
  const timeNote = launch ? "Doors open" : wedding ? "Ceremony" : null;
  // Exams and other windows: the owner's "during" heading holds for its days.
  const during = Boolean(p.during) && finT !== null && after && T - finT < (p.during?.days ?? 0) * DAY;
  // A launch keeps its page after opening day: the shop is open, here.
  const openAfter = launch && after;
  const finTime = fin?.presentation.time ?? null;
  // The day's place: the final date's own place, else the plan-wide
  // place from the older presentation settings.
  const finPlace = fin?.presentation.place ?? null;
  const dayPlace = finPlace ?? p.place ?? null;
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
  const completeLine = calAll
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
  } else if (during && p.during) {
    isWord = true;
    big = p.during.word;
    unit1 = p.during.l1 ?? "";
    unit2 = p.during.l2 ?? "";
  } else if (after) {
    isWord = true;
    big = p.after?.word ?? (wedding ? "Married" : launch ? "Open" : allCovered || calAll ? "Done" : "Ended");
    unit1 = p.after?.l1 ?? (wedding && dayPlace ? `at ${placeName(dayPlace)}` : launch && dayPlace ? "now at" : launch ? "since" : "on");
    unit2 = p.after?.l2 ?? (launch && dayPlace ? placeName(dayPlace) : fDMY(finT));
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
    : p.panelLabel ?? (wedding ? "The wedding day" : launch ? "Opening day" : school && countTo === "next" ? "The school year" : fin ? fin.title : "The plan");
  const panelLabel = finT !== null && countTo !== "next" ? `${panelBase} · ${DAYS[parts(finT).w]}` : panelBase;
  const panelDate =
    finT === null ? (isOwner ? "No date yet" : undatedCount > 0 ? "Dates to follow" : "No dates yet")
      : countTo === "next" && N > 1
        ? `${MON[parts(parseDay(datedItems[0].date)).m]} ${parts(parseDay(datedItems[0].date)).y} – ${MON[parts(finT).m]} ${parts(finT).y}`
        : fDMY(finT);
  const address = finPlace ?? p.address ?? p.place ?? null;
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
    sr: dot(`${m.isNext ? (m.daysUntil === 0 ? "Today" : "Next") : "Coming up"}${m.forYou ? `, ${fyWord.toLowerCase()}` : ""}${m.daysUntil > 0 ? `, ${m.daysUntil === 1 ? "tomorrow" : `in ${m.daysUntil} days`}` : ""}: ${m.title}, ${m.dateLong}${m.detail ? `, ${m.detail}` : ""}${m.note ? `. ${m.note}` : ""}`),
  }));

  const updT = Number.isFinite(Date.parse(dto.lastUpdatedAt)) ? parseDay(new Date(dto.lastUpdatedAt).toISOString().slice(0, 10)) : null;
  const updated = updT !== null && updT <= T && T - updT <= 60 * DAY ? `Updated ${fDM(updT)}` : null;

  const kBefore = Math.max(0, N - 1);
  const doneLine = kBefore === 0
    ? `${fin ? fin.title : "The plan"} is the only ${noun.one}.`
    : calAll
      ? kBefore === 1 ? `The date before ${unitNoun} has passed.` : `All ${kBefore} dates before ${unitNoun} have passed.`
      : kBefore === 1 ? `The ${noun.one} before ${unitNoun} is done.` : `All ${kBefore} ${noun.many} before ${unitNoun} are done.`;

  let band: M4Model["band"];
  if (N === 0) band = { kind: "none" };
  else if (during) {
    band = { kind: "note", heading: cap(noun.many), text: `${fin!.title} began on ${fLong(finT!)}.` };
  } else if (after) {
    band = p.afterNote
      ? { kind: "note", heading: `From ${dto.label}`, text: p.afterNote }
      : { kind: "note", heading: isOwner ? "Afterwards" : "Thank you for following", text: completeLine };
  } else if (lastDays) {
    band = {
      kind: "plan",
      heading: "On the day",
      plan: finTime ? [{ time: fTime(finTime), what: timeNote ?? panelBase }] : [],
      dayNote: p.onDayNote ?? null,
    };
  } else if (rows.length > 0) band = { kind: "rows", heading: countNext ? "After that" : "Coming up", rows, meta: updated };
  else band = { kind: "doneLine", heading: "Coming up", line: doneLine, meta: updated };

  const gettingThere = lastDays && !after && (dayPlace || p.address)
    ? { placeName: placeName(dayPlace ?? p.address ?? ""), addressLine: finPlace ? null : p.address ?? null, travelNote: p.venueNote ?? null }
    : null;

  // Emails: a week before anything For you, a month, a week and a day before the final.
  const reminders: { t: number; what: string; fin?: boolean }[] = [];
  for (const m of marks) if (m.forYou && m.state !== "done" && m.state !== "passed") reminders.push({ t: parseDay(m.date) - 7 * DAY, what: `${m.title} reminder` });
  if (finT !== null) for (const [days, what] of [[30, "One month to go"], [7, "One week to go"], [1, "One day to go"]] as const) reminders.push({ t: finT - days * DAY, what, fin: true });
  const upcomingRem = reminders.filter((r) => r.t >= T).sort((a, b) => a.t - b.t);
  const nextRem = upcomingRem[0];
  const fyLeft = marks.filter((m) => m.forYou && parseDay(m.date) - 7 * DAY >= T);
  const finLeft = reminders.some((r) => r.fin && r.t >= T);
  const targets: string[] = [];
  if (fyLeft.length === 1) targets.push(`the ${lowerFirst(fyLeft[0].title)}`);
  else if (fyLeft.length > 1) targets.push("anything you need to do");
  if (finLeft) targets.push(unitNoun);
  const remPart = targets.length ? `reminders before ${listJoin(targets)}` : "";
  const pitch = p.pitch ?? `Get ${remPart ? `${remPart}, and ` : ""}news as it happens.`;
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
  const ownerNews = launch ? "news as you get ready" : school ? "news when you change or add a date" : "news when you tick something off";
  const ownerRule = `${cap(followerNoun[1])} who follow get ${[ownerNews, remPart].filter(Boolean).join(", and ")}.`;
  let line1: string;
  let line2: string | null;
  if (!options.shared) {
    line1 = `Share this timeline and ${followerNoun[1]} can follow along by email. Your tasks and notes stay private.`;
    line2 = null;
  } else if (after) {
    line1 = p.afterNote ? `Your note goes to your ${followerNoun[1]} once, when you publish it.` : `Add a thank-you note in Edit. It goes to your ${followerNoun[1]} once.`;
    line2 = null;
  } else {
    line1 = nextRem ? `Next email: ${nextRem.what}, ${nextRem.t === T ? "today" : `${fShort(nextRem.t)}${yr(nextRem.t)}`}.` : "No more emails are scheduled.";
    line2 = ownerRule;
  }
  const notes: string[] = [];
  if (counts.hidden > 0) notes.push(`${counts.hidden} ${nounN(counts.hidden)} ${counts.hidden === 1 ? "is" : "are"} hidden from ${followerNoun[1]}.`);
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
        title: m.title, isNext: m.isNext, forYou: true, note: m.note, detail: m.isFinal ? null : m.detail, date: m.dateShort, dateLong: m.dateLong, sr: m.sr, remind,
      };
    });

  // Calendar
  const eventTitle = p.eventTitle ?? (wedding ? `${dto.label}’s wedding` : dto.label);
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
    : wedding ? "A shared wedding timeline" : launch ? "A shared opening timeline" : school ? schoolYear(datedItems.map((i) => i.date)) : "A shared timeline");
  const renew = !isOwner && after && !during && p.next
    ? { title: p.next.label, href: p.next.url, note: `Follow it to get next year’s ${noun.many}.` }
    : null;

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
      showProgress: N > 0 && !after && !lastDays,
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
  };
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

export type RailNode = Readonly<{
  x: number;
  label: "left" | "right" | "center" | null;
  /** Label left offset relative to the node box (28px wide). */
  labelOffset: number;
}>;

export type RailLayout = Readonly<{
  nodes: readonly RailNode[];
  labelWidth: number;
  doneEnd: number;
  months: readonly { text: string; left: number; width: number }[];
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
  const inset = 14;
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
  const nodes: RailNode[] = marks.map((_, i) => {
    const a = labelled[i] ?? null;
    const al = a ?? baseAlign(i);
    return { x: xs[i], label: a, labelOffset: al === "left" ? 0 : al === "right" ? 28 - lw : 14 - lw / 2 };
  });

  // The travelled line runs to today, between the last settled mark and the next.
  const T = parseDay(today);
  let doneEnd = -1;
  if (model.after) doneEnd = xs[last];
  else {
    let lastSettled = -1;
    marks.forEach((m, i) => { if (parseDay(m.date) < T) lastSettled = i; });
    const nextAt = marks.findIndex((m) => parseDay(m.date) >= T);
    if (lastSettled >= 0 && nextAt > lastSettled) {
      const a = parseDay(marks[lastSettled].date);
      const b = parseDay(marks[nextAt].date);
      const frac = Math.max(0, Math.min(1, (T - a) / Math.max(1, b - a)));
      doneEnd = Math.min(xs[lastSettled] + frac * (xs[nextAt] - xs[lastSettled]), xs[nextAt] - 16);
    } else if (lastSettled === last && N > 0) doneEnd = xs[last];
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
    } else seg(x1, x2);
  });

  return { nodes, labelWidth: lw, doneEnd, months: kept.map((k) => ({ text: k.text, left: k.left, width: k.w })), monthLines, monthBreaks };
}

// ── Phone list ───────────────────────────────────────────────────────────

export type M4PhoneRow =
  | Readonly<{ kind: "done"; count: number; text: string }>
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
  if (canGroup) out.push({ kind: "done", count: settled.length, text: model.after ? model.completeLine : `${settled.length} ${settled.length === 1 ? model.noun.one : model.noun.many} ${doneVerb}` });
  const fyBlock = model.forYou.length > 0 && !model.lastDays && !model.after;
  for (const m of model.marks) {
    const isSettled = m.state === "done" || m.state === "passed";
    if (isSettled) {
      if (canGroup && !showDone && settled.includes(m)) continue;
      out.push({ kind: "row", mark: m, sub: m.state === "passed" ? (m.forYou ? "Deadline passed" : "Date passed") : null });
      continue;
    }
    if (visible.has(m.index)) {
      const when = (m.isNext || m.forYou) && m.daysUntil > 0 ? (m.daysUntil === 1 ? "Tomorrow" : `In ${m.daysUntil} days`) : "";
      const note = !(m.forYou && fyBlock) ? m.note : null;
      // The final's time and place live in the hero and the day card.
      const detail = !m.isFinal && !(m.forYou && fyBlock) ? m.detail : null;
      out.push({ kind: "row", mark: m, sub: [when, detail, note].filter(Boolean).join(" · ") || null });
      continue;
    }
    const prev = out[out.length - 1];
    if (prev && prev.kind === "more") out[out.length - 1] = { kind: "more", count: prev.count + 1, text: "" };
    else out.push({ kind: "more", count: 1, text: "" });
  }
  return out.map((r) => (r.kind === "more" ? { ...r, text: `Show ${r.count} more ${r.count === 1 ? model.noun.one : model.noun.many}` } : r));
}
