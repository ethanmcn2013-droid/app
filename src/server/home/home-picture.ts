import "server-only";

/**
 * Everything the picture on Home begins with (`src/lib/home/picture.ts`): the
 * wedding as Guests, Money and Seating have it, the tasks on its board, who can
 * be given one, the reader's own Timeline, and the first words of the page.
 *
 * Who may see it is proved twice: by the page, and again where the tools open
 * the wedding (`openWith`). Without that second yes nothing is given, whatever
 * else has been read by then. Every read carries this project's id, and what
 * leaves is listed field by field: never a whole row, so a column that is added
 * one day doesn't reach the browser by itself. No address of anybody is in it.
 *
 * It only reads. Everything is asked at once; the Timeline, which is another
 * database, comes after it because it needs the milestones. When it is slow or
 * down, Home opens without it.
 */

import { eq } from "drizzle-orm";
import { isDemoMode } from "@/lib/access-mode";
import { effectiveColumnKey, isTaskDone, resolveBoardColumns, withPlainColumnNames } from "@/lib/board-columns";
import type { ColumnConfig } from "@/lib/board-config";
import type { Task } from "@/lib/data";
import { firstNameOf, formatLongDay } from "@/lib/home/home-words";
import type { HomeColumn, HomeFigure, HomeFirst, HomeGround, HomePerson, HomePicture, HomeTask } from "@/lib/home/picture";
import type { WorkspaceMemberMeta } from "@/lib/members";
import { calendarDateInTimeZone } from "@/lib/planning/dates";
import { TASKS_VIEW_PATHS, WEDDING_GUESTS_APP_PATH, WEDDING_MONEY_APP_PATH, WEDDING_SEATING_APP_PATH } from "@/lib/product-urls";
import { daysBetween } from "@/lib/projects/project-console";
import { weddingUrl, type WeddingRef } from "@/lib/projects/wedding-address";
import { taskDueCalendarDate } from "@/lib/tasks/anchor-due";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { homeMoments } from "@/modules/timeline/server/home-port";
import { authorizeStoredProject } from "@/server/actions/project-authz";
import { db } from "@/server/db";
import { readWorkspaceColumnConfig } from "@/server/db/board-config-read";
import { getWorkspaceMemberMeta } from "@/server/db/members";
import { getTasks } from "@/server/db/queries";
import { userPreferences, users } from "@/server/db/schema";
import { validTimeZone } from "@/server/projects/project-console-facts";
import { TIMELINE_DATES_TIMEOUT_MS } from "@/server/projects/project-dates";
import type { OpenWedding } from "@/server/projects/wedding-route";
import { G, M, moneyFor, PAIR, type MoneyPlan } from "@/server/wedding/tools/rules";
import { placeOf } from "@/server/wedding/tools/told";
import { toolsFor } from "@/server/wedding/which-screens";

export const MOST_TASKS = 500;
const NOTE_LETTERS = 300;

type Open = Pick<OpenWedding, "actorUserId" | "workspaceId" | "name">;
/** What a test puts something else in place of: the first asks who is signed in, the other one is the second database. */
type Reads = Readonly<{ toolsFor: (open: OpenWedding) => ReturnType<typeof toolsFor>; homeMoments: typeof homeMoments }>;

/** Null when this is no wedding, when its tools are switched off, or when this person may not see it. Then Home is what it was. */
export async function loadHomePicture(open: OpenWedding, reads: Reads = { toolsFor, homeMoments }): Promise<HomePicture | null> {
  if (isDemoMode()) return demoPicture(open, reads);
  const { actorUserId: me, workspaceId } = open;
  const [tools, [reader], rows, config, members, may] = await Promise.all([
    reads.toolsFor(open),
    db.select({ clerkId: users.clerkId, zone: userPreferences.timeZone }).from(users).leftJoin(userPreferences, eq(userPreferences.userId, users.id)).where(eq(users.id, me)).limit(1),
    getTasks(workspaceId),
    readWorkspaceColumnConfig(workspaceId),
    getWorkspaceMemberMeta(workspaceId),
    authorizeStoredProject({ storedProjectId: workspaceId, actorUserId: me, capability: "createOrEditTasks", archivePolicy: "enforce" }),
  ]);
  if (!tools?.door) return null;
  const { first } = tools.door, W = first.W as unknown as Wedding;
  const tasks = homeTasks(rows.filter((row) => row.workspaceId === workspaceId), config, validTimeZone(reader?.zone), new Set(members.map(({ id }) => id)));
  const moments = reader?.clerkId
    ? await inTime(reads.homeMoments({
        readerClerkId: reader.clerkId, projectId: workspaceId, weddingDay: W.day.day, today: W.day.today,
        milestones: tasks.filter((task) => task.milestone).map(({ id, title, due, done }) => ({ id, title, date: due, done })),
      })).catch(() => [])
    : [];
  // A project that is being deleted can still be looked at, and nothing in it changes any more.
  const free = may.ok && (first.can.edit || first.can.why !== "deleting");
  const home: HomeFirst = { tasks: atMost(tasks), columns: homeColumns(config), people: homePeople(members, me, W.day.couple), moments, can: { tick: free, date: free && tools.setDate } };
  return { tools, home, ground: groundOf(W, home, wedding(open)) };
}

/** The demo has its own wedding, its own board, and no Timeline. Nothing in it is saved, so everything can be pressed. */
async function demoPicture(open: OpenWedding, reads: Reads): Promise<HomePicture | null> {
  const [tools, rows, members] = await Promise.all([reads.toolsFor(open), getTasks(open.workspaceId), getWorkspaceMemberMeta(open.workspaceId)]);
  if (!tools?.sample) return null;
  const W = tools.sample as unknown as Wedding;
  const home: HomeFirst = {
    tasks: atMost(homeTasks(rows, null, "UTC", new Set(members.map(({ id }) => id)))), columns: homeColumns(null),
    people: homePeople(members, open.actorUserId, W.day.couple), moments: [], can: { tick: true, date: true },
  };
  return { tools, home, ground: groundOf(W, home, wedding(open)) };
}

const wedding = ({ workspaceId, name }: Open): WeddingRef => ({ id: workspaceId, name });

/** Like the other pages that ask the Timeline: Home doesn't wait for it longer than this. */
function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error("the Timeline took too long")), TIMELINE_DATES_TIMEOUT_MS); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/* ---------- the board ---------- */

export const homeColumns = (config: ColumnConfig | null): HomeColumn[] =>
  withPlainColumnNames(resolveBoardColumns(config)).map(({ key, name, isDone }) => ({ key, name, done: isDone }));

/** The top-level tasks that aren't archived, in the board's order. `zone`: where the reader is. `members`: whom they can have. */
export function homeTasks(rows: readonly Task[], config: ColumnConfig | null, zone: string, members: ReadonlySet<string>): HomeTask[] {
  const columns = homeColumns(config), known = new Set(columns.map(({ key }) => key));
  return rows.filter((row) => !row.parentTaskId && !row.archivedAt).map((row) => {
    const own = effectiveColumnKey(row), done = isTaskDone(row, config), dueAt = row.dueAt ?? null, due = taskDueCalendarDate(row.due, dueAt, zone);
    return {
      id: row.id, title: row.title, note: noteOf(row.description),
      // A column that was deleted since: it is counted where the board can still show it.
      column: known.has(own) ? own : known.has(row.lane) ? row.lane : columns.find((column) => column.done === done)!.key,
      done, due, at: due && dueAt && TIMED.test(row.due ?? "") ? clockIn(dueAt, zone) : null,
      // Somebody who has left the wedding has no task any more.
      who: [...new Set(row.assignees)].filter((id) => members.has(id)),
      milestone: Boolean(row.isMilestone), repeats: Boolean(row.recurrence),
      finished: done && row.completedAt ? calendarDateInTimeZone(row.completedAt, zone) : null,
    };
  });
}

/** With more than Home takes, what is still to be done comes first. */
const atMost = (tasks: readonly HomeTask[]): readonly HomeTask[] =>
  tasks.length <= MOST_TASKS ? tasks : [...tasks.filter(({ done }) => !done), ...tasks.filter(({ done }) => done)].slice(0, MOST_TASKS);

/**
 * "Fri 3pm", "Today 9:30am". A typed day without a time is kept as noon or nine
 * o'clock, and only what the board has written beside it tells the two apart.
 */
const TIMED = /\d{1,2}(?::\d{2})?[ap]m$/;
const clockIn = (at: Date, zone: string) => new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);

/** What is written about a task, line by line and without the signs of a list or a heading. Never cut inside a word. */
function noteOf(text: string | undefined): string | null {
  const plain = (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:#{1,6}|>|[-*+•]|\d{1,2}[.)])\s+/, "").replace(/^\[[ xX]\]\s+/, "").replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
  const letters = [...plain];
  if (letters.length <= NOTE_LETTERS) return plain || null;
  return `${letters.slice(0, NOTE_LETTERS - 1).join("").replace(/\s+\S*$/, "")}…`;
}

/** Which of the couple somebody is goes by the same rule as `me` in the tools. */
export function homePeople(members: readonly WorkspaceMemberMeta[], me: string, [one, two]: Wedding["day"]["couple"]): HomePerson[] {
  const couple = { names: one && two ? ([one, two] as const) : null, called: null, host: null };
  const accounts = members.map(({ id, knownName }) => ({ id, name: knownName?.split(/\s+/)[0] || null }));
  return members.map(({ id, knownName }) => ({ id, first: firstNameOf(knownName) ?? "", me: id === me, couple: placeOf({ couple, accounts }, id) }));
}

/* ---------- the first words ---------- */

type GuestFacts = Readonly<Record<"guests" | "coming" | "yes" | "no" | "waiting" | "notInvited" | "dinnerNow" | "eveningYes" | "dayYes" | "dayOpen", number>>;
type MoneyFacts = Readonly<{ budget: number | null; cost: number; paid: number; leftOver: number | null; over: number; costs: number; allPaid: boolean }>;
const guestRules = G as unknown as Readonly<{ VERSION: number; facts: (S: object) => GuestFacts }>;
const moneyRules = M as unknown as Readonly<{ facts: (S: MoneyPlan) => MoneyFacts; fmt: (cents: number, cur: string) => string }>;

/** Nearer than this a day needs no year. */
const ELEVEN_MONTHS = 335;
/** "2 o'clock", "14:00", "2pm" and "half two" as a clock says it, or null when it is something else. */
const HOURS = ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
function clockOf(text: string | null | undefined): string | null {
  const t = (text ?? "").trim().toLowerCase(), hour = (word: string) => (/^\d+$/.test(word) ? Number(word) : HOURS.lastIndexOf(word));
  const say = (n: number, minutes: string) => (n >= 0 && n < 24 ? `${n % 12 || 12}:${minutes}` : null);
  const digits = /^(\d{1,2})[:.h](\d{2})\b/.exec(t), half = /^half (?:past )?(\w+)/.exec(t);
  if (digits) return say(Number(digits[1]), digits[2]!);
  if (half) return say(hour(half[1]!), "30");
  const whole = /^(\d{1,2}|[a-z]+)(?:\s*(?:o.?clock|pm|am|p\.m\.|a\.m\.))?$/.exec(t);
  return whole ? say(hour(whole[1]!), "00") : null;
}
const nice = (text: string) => text.replace(/'/g, "’").replace(/ {2,}/g, " ").trim();
/** A column's name in the middle of a line, unless it begins with a name or has a capital of its own. */
const inLine = (name: string, people: readonly HomePerson[]) => (people.some(({ first }) => first && name.startsWith(first)) || /\p{Lu}/u.test(name.slice(1)) ? name : name.charAt(0).toLowerCase() + name.slice(1));

/**
 * The large number and the four figures, in the very words the page has for them
 * a moment later: `head` and `foot` in `wedding-tools/home/model.js`. Nothing
 * may change when the page takes over, so home-picture.test.ts runs both over
 * every sample wedding. Every figure is one of the tools' own.
 */
export function groundOf(W: Wedding, home: Pick<HomeFirst, "tasks" | "columns" | "people" | "can">, at: WeddingRef): HomeGround {
  const { day: D, people, room } = W, { today, day } = D, left = day === null ? null : daysBetween(today, day), over = left !== null && left < 0, place = D.place ?? "";
  const g = guestRules.facts({ v: guestRules.VERSION, rev: W.rev, ...D, ...people }), plan = moneyFor(W), m = moneyRules.facts(plan), eu = (cents: number) => moneyRules.fmt(cents, plan.cur);
  const dateOf = (iso: string) => `${formatLongDay(iso).replace(/^\S+ /, "").replace(" ", "\u00a0")}${Math.abs(daysBetween(today, iso)) > ELEVEN_MONTHS ? `\u00a0${iso.slice(0, 4)}` : ""}`;
  type Said = readonly [big: string | number | null, words: string, line: string];

  const sat = new Set(room.tables.flatMap((table) => table.seats).filter((id): id is string => Boolean(id))), two = PAIR.filter((id) => sat.has(id)).length, begun = sat.size > two;
  const dinner = people.households.flatMap((h) => (h.invited === "day" ? h.people.filter((p) => p.reply === "yes") : [])), stands = dinner.filter((p) => !sat.has(p.id)).length, stood = dinner.length - stands + two;
  const tables = room.tables.filter((table) => table.seats.some(Boolean)).length;

  const waits = [
    g.waiting ? `${g.waiting} ${D.replyBy && D.replyBy >= today ? `to answer by ${dateOf(D.replyBy)}` : "still to answer"}` : "",
    g.notInvited ? `${g.notInvited} still to invite` : "",
  ].filter(Boolean).join(", ");
  const guests: Said = !g.guests ? (over ? [null, "No guest list", ""] : [null, "Start the guest list", "It takes a minute"])
    : over ? [g.coming, "came", `${g.dinnerNow} to dinner${g.eveningYes ? `, ${g.eveningYes} in the evening` : ""}`]
    : !g.yes ? [g.guests, "on the list", (people.asking || g.yes + g.no + g.waiting > 0) && waits ? waits : "nobody is asked yet"]
    : [g.coming, "are coming", waits || "everybody has answered"];
  const chairs: Said = over ? (begun ? [stood, "had a chair", `at ${tables} ${tables === 1 ? "table" : "tables"}`] : [null, "No table plan", ""])
    : begun ? (stands ? [stands, stands === 1 ? "needs a chair" : "need a chair", `${stood} ${stood === 1 ? "has" : "have"} one`] : [stood, "have a chair", g.dayOpen ? "everybody who said yes" : "everybody at dinner"])
    : g.dayYes ? [g.dinnerNow, "need a chair", "nobody has one yet"]
    : [null, "Set out the tables", "It can wait for the answers"];
  const paid = m.allPaid ? "everything is paid" : m.paid ? `${eu(m.paid)} is paid` : "nothing is paid yet";
  const money: Said = m.budget === null ? (m.costs ? [eu(m.cost), "so far", m.paid ? `${paid}, no budget yet` : "no budget yet"] : [null, "Set your budget", "Or write down what it costs"])
    : !m.costs ? [eu(m.budget), "to spend", "nothing is written down yet"]
    : m.over ? [eu(m.over), "over", paid]
    : [eu(m.leftOver ?? 0), "left over", paid];
  const done = home.tasks.filter((task) => task.done).length, still = home.tasks.length - done;
  const inColumns = home.columns.filter((column) => !column.done).flatMap(({ key, name }) => {
    const n = home.tasks.filter((task) => !task.done && task.column === key).length;
    return n ? [`${n} ${inLine(name, home.people)}`] : [];
  }).join(", ");
  const tasks: Said = !home.tasks.length ? [null, "Write down a task", "There are none yet"]
    : !done ? [still, still === 1 ? "task" : "tasks", inColumns]
    : [done, done === 1 ? "task done" : "tasks done", inColumns || "nothing left to do"];

  const figure = (id: HomeFigure["id"], page: string, [big, words, line]: Said): HomeFigure => ({ id, big: big === null ? null : `${big}`, words, line: nice(line), href: weddingUrl(at, page) });
  return { head: headOf(), foot: [figure("guests", WEDDING_GUESTS_APP_PATH, guests), figure("chairs", WEDDING_SEATING_APP_PATH, chairs), figure("money", WEDDING_MONEY_APP_PATH, money), figure("tasks", TASKS_VIEW_PATHS.board, tasks)] };

  function headOf(): HomeGround["head"] {
    const say = (big: string | null, words: string, line: string, short: string) => ({ big, words, line: nice(line), short: nice(short) });
    if (day === null || left === null) return say(null, home.can.date ? "When is the day?" : "No day yet", place, "");
    if (left === 0) { const hour = clockOf(D.at); return say(hour ?? "Today", hour ? "the ceremony" : "is the day", place, place); }
    if (over) return say("Married", left === -1 ? "yesterday" : dateOf(day), [place, g.yes ? `${g.coming} people were there` : ""].filter(Boolean).join(", "), place);
    const whole = `${formatLongDay(day).split(" ")[0]} ${dateOf(day)}`;
    return say(`${left}`, left === 1 ? "day to go" : "days to go", [whole, place].filter(Boolean).join(", "), whole);
  }
}
