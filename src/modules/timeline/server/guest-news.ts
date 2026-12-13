import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import { opLog } from "@/server/operational-log";
import type * as schema from "./db/timeline-schema";
import {
  timelineGuestDeliveries,
  timelineGuestNews,
  timelinePublications,
  type GuestNewsKind,
} from "./db/timeline-schema";
import {
  countNewsRecipients,
  drainGuestNotifications,
  NEWS_VIEW_LABEL,
  newsDeliveries,
  queueNewsDeliveries,
  readNewsSubject,
} from "./guest-notifications";
import { liveShareSchemaAvailable } from "./live-share-schema";

/**
 * Telling followers something, which only the owner can do.
 *
 * A row in `timeline_guest_news` is an offer. Opening one sends nothing.
 * `sendNews` is the only thing that queues an email, it runs only from the
 * owner's press, and the dispatcher refuses any delivery it did not queue.
 *
 * Callers must already have proved that the signed-in user owns
 * `workspaceSlug`. Nothing here returns who the followers are.
 */

type TimelineDatabase = LibSQLDatabase<typeof schema>;
type Executor = Pick<TimelineDatabase, "select" | "insert" | "update" | "delete" | "run">;
type News = typeof timelineGuestNews.$inferSelect;

/** News about the whole page, in the column that holds a date's node id. */
const WHOLE_PAGE = "";

/** One offer, with the exact email it would send. For the owner only. */
export type GuestNewsOffer = Readonly<{
  id: string;
  kind: GuestNewsKind;
  /** Null for news about the whole page. */
  nodeId: string | null;
  title: string;
  fromDate: string | null;
  toDate: string | null;
  /** The new date as the email says it, such as "13 August". Null for photos. */
  toDay: string | null;
  recipientCount: number;
  subject: string;
  body: string;
  /** The link under the body. Each email also ends with its own "Unsubscribe" link. */
  linkLabel: string;
  /** Names this exact email and count. Pass it back to send, so nothing else can go. */
  key: string;
}>;

// ── The message ────────────────────────────────────────────────────────────

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();

function formatDay(date: string, withYear: boolean): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "long", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

/** The only place news is worded: the preview, the stored copy and the email are all this. */
export function newsMessage(input: Readonly<{
  kind: GuestNewsKind;
  planName: string;
  title: string;
  fromDate: string | null;
  toDate: string | null;
  /** Today on the page's calendar. A year is named only when it is not this one. */
  today: string;
}>): Readonly<{ subject: string; body: string; toDay: string | null }> {
  const plan = oneLine(input.planName);
  if (input.kind === "photos" || !input.toDate) {
    return { subject: `${plan}: the photos are here`, body: `The photos from ${plan} are ready to see.`, toDay: null };
  }
  const title = oneLine(input.title);
  const [from, to, now] = [input.fromDate, input.toDate, input.today].map((date) => date?.slice(0, 4));
  const toDay = formatDay(input.toDate, to !== now || Boolean(from && from !== to));
  const moved = input.fromDate
    ? `${title} moved from ${formatDay(input.fromDate, from !== to)} to ${toDay}.`
    : `${title} is now ${toDay}.`;
  return { subject: `${title} is now ${toDay}`, body: `${plan} has a new date. ${moved}`, toDay };
}

// ── Opening an offer ───────────────────────────────────────────────────────

/**
 * Dates guests can see have moved. Each opens an offer, updates the one
 * already open, or closes it when the date is back where it was, so an undo
 * leaves nothing. Runs in the transaction that moved them on the page.
 */
export async function recordDateMoves(
  tx: Executor,
  publicationId: string,
  moves: ReadonlyArray<Readonly<{ nodeId: string; title: string; fromDate: string | null; toDate: string | null }>>,
  now: Date,
): Promise<void> {
  if (moves.length === 0 || !(await liveShareSchemaAvailable(tx))) return;
  let followers: number | undefined;
  for (const { nodeId, title, fromDate, toDate } of moves) {
    const about = and(
      eq(timelineGuestNews.publicationId, publicationId),
      eq(timelineGuestNews.nodeId, nodeId),
      eq(timelineGuestNews.kind, "date"),
    );
    const [open] = await tx.select().from(timelineGuestNews).where(and(about, eq(timelineGuestNews.state, "open")));
    if (open) {
      if (toDate === open.fromDate) await tx.delete(timelineGuestNews).where(eq(timelineGuestNews.id, open.id));
      else await tx.update(timelineGuestNews).set({ title, toDate }).where(eq(timelineGuestNews.id, open.id));
      continue;
    }
    if (!toDate) continue;
    // Counts nobody unless the page is shared.
    followers ??= await countNewsRecipients(tx, { publicationId, kind: "date" }, now);
    if (followers === 0) return;
    // Undoing a move the owner chose not to mention is not news either.
    const [last] = await tx.select().from(timelineGuestNews)
      .where(and(about, ne(timelineGuestNews.state, "open")))
      .orderBy(desc(timelineGuestNews.createdAt), desc(sql`rowid`)).limit(1);
    if (last?.state === "dismissed" && last.fromDate === toDate && last.toDate === fromDate) continue;
    await tx.insert(timelineGuestNews).values({ id: randomUUID(), publicationId, nodeId, kind: "date", title, fromDate, toDate, createdAt: now });
  }
}

/**
 * The page has a photo album it did not have before. For a wedding the offer
 * waits, unseen, until the day has passed.
 */
export async function recordPhotoAlbum(tx: Executor, publicationId: string, now: Date): Promise<void> {
  if (!(await liveShareSchemaAvailable(tx))) return;
  const [page] = await tx.select({ label: timelinePublications.label }).from(timelinePublications)
    .where(and(eq(timelinePublications.id, publicationId), eq(timelinePublications.state, "published")));
  if (!page) return;
  await tx.insert(timelineGuestNews)
    .values({ id: randomUUID(), publicationId, nodeId: WHOLE_PAGE, kind: "photos", title: page.label, createdAt: now })
    .onConflictDoNothing();
}

// ── Reading ────────────────────────────────────────────────────────────────

/** The offer as it stands, or null when there is nobody to tell or nothing true to say. */
async function offerOf(executor: Executor, row: News, now: Date): Promise<GuestNewsOffer | null> {
  const subject = await readNewsSubject(executor, row, now);
  if (!subject || (row.kind === "date" && subject.date === row.fromDate)) return null;
  const recipientCount = await countNewsRecipients(executor, row, now);
  if (recipientCount === 0) return null;
  const message = newsMessage({ ...subject, kind: row.kind, fromDate: row.fromDate, toDate: subject.date });
  return {
    id: row.id,
    kind: row.kind,
    nodeId: row.nodeId === WHOLE_PAGE ? null : row.nodeId,
    title: subject.title,
    fromDate: row.fromDate,
    toDate: subject.date,
    ...message,
    recipientCount,
    linkLabel: NEWS_VIEW_LABEL,
    key: createHash("sha256").update(JSON.stringify([row.id, message.subject, message.body, recipientCount])).digest("hex"),
  };
}

const ownedNews = async (executor: Executor, workspaceSlug: string, newsId: string): Promise<News | null> => {
  if (!(await liveShareSchemaAvailable(executor))) return null;
  const [row] = await executor.select({ news: timelineGuestNews }).from(timelineGuestNews)
    .innerJoin(timelinePublications, eq(timelinePublications.id, timelineGuestNews.publicationId))
    .where(and(eq(timelineGuestNews.id, newsId), eq(timelinePublications.workspaceSlug, workspaceSlug)));
  return row?.news ?? null;
};

/** Open offers for one page, newest first. Empty before the migration. */
export async function listNews(
  input: Readonly<{ workspaceSlug: string; publicationId: string }>,
  database: TimelineDatabase,
  now = new Date(),
): Promise<GuestNewsOffer[]> {
  if (!(await liveShareSchemaAvailable(database))) return [];
  const rows = await database.select({ news: timelineGuestNews }).from(timelineGuestNews)
    .innerJoin(timelinePublications, eq(timelinePublications.id, timelineGuestNews.publicationId))
    .where(and(
      eq(timelinePublications.id, input.publicationId),
      eq(timelinePublications.workspaceSlug, input.workspaceSlug),
      eq(timelineGuestNews.state, "open"),
    ))
    .orderBy(desc(timelineGuestNews.createdAt), desc(sql`${timelineGuestNews}.rowid`));
  const offers: GuestNewsOffer[] = [];
  for (const { news } of rows) {
    const offer = await offerOf(database, news, now);
    if (offer) offers.push(offer);
  }
  return offers;
}

/** "See the email": exactly what would be sent if the owner pressed now. Null when the offer has gone. */
export async function previewNews(
  input: Readonly<{ workspaceSlug: string; newsId: string }>,
  database: TimelineDatabase,
  now = new Date(),
): Promise<GuestNewsOffer | null> {
  const row = await ownedNews(database, input.workspaceSlug, input.newsId);
  return row?.state === "open" ? offerOf(database, row, now) : null;
}

// ── The press ──────────────────────────────────────────────────────────────

export type SendNewsResult =
  /** `queued` is false when an earlier press had already sent it. */
  | Readonly<{ status: "sent"; recipientCount: number; queued: boolean }>
  /** The email or the number of people is no longer what the owner saw. Nothing was sent: show this and ask again. */
  | Readonly<{ status: "changed"; offer: GuestNewsOffer }>
  | Readonly<{ status: "gone" }>;

/** The owner's press. Queues one email for each person following, once, however often it is pressed. */
export async function sendNews(
  input: Readonly<{ workspaceSlug: string; newsId: string; seenKey: string }>,
  database: TimelineDatabase,
  now = new Date(),
): Promise<SendNewsResult> {
  return database.transaction(async (tx): Promise<SendNewsResult> => {
    const row = await ownedNews(tx, input.workspaceSlug, input.newsId);
    if (row?.state === "sent") return { status: "sent", recipientCount: row.recipientCount ?? 0, queued: false };
    const offer = row?.state === "open" ? await offerOf(tx, row, now) : null;
    if (!row || !offer) return { status: "gone" };
    if (offer.key !== input.seenKey) return { status: "changed", offer };
    const { title, toDate, subject, body } = offer;
    const recipientCount = await queueNewsDeliveries(tx, row, now);
    await tx.update(timelineGuestNews)
      .set({ state: "sent", sentAt: now, title, toDate, subject, body, recipientCount })
      .where(and(eq(timelineGuestNews.id, row.id), eq(timelineGuestNews.state, "open")));
    return { status: "sent", recipientCount, queued: true };
  }, { behavior: "immediate" });
}

/** "Not now". The next move of the same date is a new offer. */
export async function dismissNews(
  input: Readonly<{ workspaceSlug: string; newsId: string }>,
  database: TimelineDatabase,
): Promise<void> {
  const row = await ownedNews(database, input.workspaceSlug, input.newsId);
  if (!row) return;
  await database.update(timelineGuestNews).set({ state: "dismissed" })
    .where(and(eq(timelineGuestNews.id, row.id), eq(timelineGuestNews.state, "open")));
}

export type GuestNewsProgress = Readonly<{
  recipientCount: number;
  sent: number;
  /** Refused, or the provider never confirmed it. Not tried again, because it may have arrived. */
  notSent: number;
  /** Stopped following, or the news stopped being true, before their email went. */
  skipped: number;
  /** Still to go. Zero means finished. */
  waiting: number;
}>;

/** How a sent email is getting on, for "Sent to 40. 2 did not go through." Null when it was not sent. */
export async function readNewsProgress(
  input: Readonly<{ workspaceSlug: string; newsId: string }>,
  database: TimelineDatabase,
): Promise<GuestNewsProgress | null> {
  const row = await ownedNews(database, input.workspaceSlug, input.newsId);
  if (row?.state !== "sent") return null;
  const counts = await database
    .select({ status: timelineGuestDeliveries.status, n: sql<number>`count(*)` })
    .from(timelineGuestDeliveries)
    .where(newsDeliveries(row))
    .groupBy(timelineGuestDeliveries.status);
  const of = (...statuses: string[]) =>
    counts.filter(({ status }) => statuses.includes(status)).reduce((total, { n }) => total + Number(n), 0);
  return {
    recipientCount: row.recipientCount ?? 0,
    sent: of("sent"),
    notSent: of("failed", "unknown"),
    skipped: of("suppressed"),
    waiting: of("pending", "sending"),
  };
}

// ── For pages and actions ──────────────────────────────────────────────────

/**
 * The offers a page shows beside its shared page. Empty when there are none,
 * in review mode, before the migration, or when this server cannot send email.
 * Never throws: the Timeline must open without it.
 */
export async function readGuestNews(
  workspaceSlug: string,
  publicationId: string | null | undefined,
): Promise<readonly GuestNewsOffer[]> {
  if (!publicationId) return [];
  try {
    const { guestDelivery } = await import("./guest-delivery");
    const delivery = await guestDelivery();
    return delivery ? await listNews({ workspaceSlug, publicationId }, delivery.database) : [];
  } catch (error) {
    logFailure("offers not read", error);
    return [];
  }
}

/** Send what one press queued, now. Anything left over goes with the daily run. Never throws. */
export async function dispatchNews(workspaceSlug: string, newsId: string): Promise<void> {
  const deadline = new Date(Date.now() + 240_000);
  try {
    const { guestDelivery } = await import("./guest-delivery");
    const delivery = await guestDelivery();
    const news = delivery && (await ownedNews(delivery.database, workspaceSlug, newsId));
    if (news) await drainGuestNotifications({ ...delivery, news, deadline });
  } catch (error) {
    logFailure("news not finished", error);
  }
}

/** A database error's message carries the values it was given, so only its kind is logged. */
function logFailure(what: string, error: unknown) {
  opLog("error", "timeline-guest-news", what, { error: error instanceof Error ? error.name : "unknown" });
}
