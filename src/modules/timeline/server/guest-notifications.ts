import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { and, asc, eq, gt, gte, isNotNull, isNull, lt, lte, or, sql } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./db/timeline-schema";
import { liveShareSchemaAvailable } from "./live-share-schema";
import { calendarDateInTimeZone, endOfCalendarDayInZone } from "../lib/audience-timeline";
import { NEWS_VIEW_LABEL } from "../lib/guest-news-message";
import { validateMaster3ProjectSettings } from "../lib/master3-presentation";

type Database = LibSQLDatabase<typeof schema>;
type Executor = Pick<Database, "select" | "insert" | "update" | "run">;
type Kind = typeof schema.timelineGuestDeliveries.$inferSelect.kind;
type Recipient = { subscription: typeof schema.timelineGuestSubscriptions.$inferSelect;
  publication: typeof schema.timelinePublications.$inferSelect };
export type GuestNotificationMessage = Readonly<{ to: string; subject: string; text: string; html: string }>;
export type GuestNotificationTransport = Readonly<{ configured: boolean;
  send(message: GuestNotificationMessage): Promise<{ state: "sent" | "failed" | "unknown"; providerMessageId?: string }> }>;
export type GuestNotificationLinks = Readonly<{ deliveryLink(input: {
  subscriptionId: string; purpose: "view" | "unsubscribe"; expiresAt: Date;
}): string }>;
export type GuestNotificationAuthorization = (input: {
  subscriptionId: string; publicationId: string; shareTokenHash: string; now: Date;
}) => Promise<boolean>;
const { timelineGuestSubscriptions: subscriptions, timelineGuestDeliveries: deliveries,
  timelinePublications: publications, audienceShares: shares, timelinePublicationItems: items,
  timelinePublicationPresentation: presentations, timelineGuestNews: news } = schema;
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const reminderKinds = new Set<Kind>(["final30", "final7", "final1", "foryou7", "postfinal7"]);
/** Every delivery of one event shares this; only the follower differs. */
const keyPrefix = (publicationId: string, kind: Kind, event: string) =>
  `${digest(["timeline.guest.delivery.v1", publicationId, kind, event])}:`;
const keyFor = (subscriptionId: string, publicationId: string, kind: Kind, event: string) =>
  `${keyPrefix(publicationId, kind, event)}${subscriptionId}`;

type News = typeof news.$inferSelect;
type NewsRef = Pick<News, "id" | "publicationId" | "kind">;
/** `update` has no news behind it, so a row of that kind can never go out. */
const newsDeliveryKind = (kind: News["kind"]): Kind => kind === "date" ? "date_change" : "photos";
const newsPrefix = (row: NewsRef) => keyPrefix(row.publicationId, newsDeliveryKind(row.kind), `news:${row.id}`);
/** The deliveries made for one piece of news. */
export function newsDeliveries(row: NewsRef) {
  const prefix = newsPrefix(row);
  // ";" follows ":", so this is a prefix match the unique index can answer.
  return and(gte(deliveries.dedupeKey, prefix), lt(deliveries.dedupeKey, `${prefix.slice(0, -1)};`))!;
}

async function recipients(executor: Executor, now: Date, publicationId: string, subscriptionId: string): Promise<Recipient[]> {
  return executor.select({ subscription: subscriptions, publication: publications }).from(subscriptions)
    .innerJoin(publications, eq(publications.id, subscriptions.publicationId))
    .innerJoin(shares, and(eq(shares.publicationId, publications.id), eq(shares.tokenHash, subscriptions.shareTokenHash)))
    .where(and(eq(subscriptions.state, "confirmed"), isNotNull(subscriptions.confirmedAt),
      eq(subscriptions.deliveryState, "sent"), eq(publications.state, "published"), eq(shares.state, "active"),
      or(isNull(shares.expiresAt), gt(shares.expiresAt, now)), eq(publications.id, publicationId), eq(subscriptions.id, subscriptionId))).limit(1);
}

// SQL fan-out keeps a large confirmed audience complete without loading emails
// or silently truncating followers. The unique key makes every rerun inert.
async function insertReminder(executor: Executor, input: { publicationId: string; kind: Kind; event: string; dueAt: Date; now: Date }) {
  const prefix = keyPrefix(input.publicationId, input.kind, input.event);
  const nowSeconds = seconds(input.now), dueSeconds = seconds(input.dueAt);
  const result = await executor.run(sql`INSERT INTO timeline_guest_deliveries
    (id,subscription_id,publication_id,kind,dedupe_key,due_at,status,created_at)
    SELECT lower(hex(randomblob(16))),s.id,s.publication_id,${input.kind},${prefix}||s.id,${dueSeconds},'pending',${nowSeconds}
    ${confirmedFollowers(input.publicationId, nowSeconds)} AND s.confirmed_at<=${dueSeconds} ON CONFLICT(dedupe_key) DO NOTHING`);
  return result.rowsAffected;
}

const seconds = (date: Date) => Math.floor(date.getTime() / 1000);
const confirmedFollowers = (publicationId: string, nowSeconds: number) => sql`
    FROM timeline_guest_subscriptions s JOIN timeline_publications p ON p.id=s.publication_id
    JOIN audience_shares a ON a.publication_id=p.id AND a.token_hash=s.share_token_hash
    WHERE p.id=${publicationId} AND p.state='published' AND s.state='confirmed' AND s.confirmed_at IS NOT NULL
      AND s.delivery_state='sent' AND a.state='active' AND (a.expires_at IS NULL OR a.expires_at>${nowSeconds})`;

/**
 * Who a piece of news would reach now: one place per address, even for someone
 * who followed through two links. A wedding's photos reach each person once, ever.
 */
async function newsAudience(executor: Executor, row: Pick<News, "publicationId" | "kind">, now: Date) {
  const [publication] = await executor.select().from(publications).where(eq(publications.id, row.publicationId));
  const once = row.kind === "photos" && publication && (await weddingAfterFinal(executor, publication, now)).wedding;
  return sql`${confirmedFollowers(row.publicationId, seconds(now))}
      AND (${!once} OR NOT EXISTS (SELECT 1 FROM timeline_guest_deliveries old
        JOIN timeline_guest_subscriptions told ON told.id=old.subscription_id
        WHERE told.email_hash=s.email_hash AND old.publication_id=p.id AND old.kind='photos'
          AND (old.status IN ('sending','sent','unknown') OR (old.status='pending' AND EXISTS (
            SELECT 1 FROM timeline_guest_news pressed WHERE pressed.publication_id=p.id AND pressed.kind='photos'
              AND pressed.state='sent' AND pressed.sent_at=old.created_at)))))`;
}

export async function countNewsRecipients(executor: Executor, row: Pick<News, "publicationId" | "kind">, now: Date): Promise<number> {
  const { rows } = await executor.run(sql`SELECT count(DISTINCT s.email_hash) AS n ${await newsAudience(executor, row, now)}`);
  return Number(rows[0]?.n ?? 0);
}

/** One delivery per follower. Call only from the owner's press, in the transaction that marks the news sent. */
export async function queueNewsDeliveries(executor: Executor, row: NewsRef, now: Date): Promise<number> {
  const at = seconds(now);
  const result = await executor.run(sql`INSERT INTO timeline_guest_deliveries
    (id,subscription_id,publication_id,kind,dedupe_key,due_at,status,created_at)
    SELECT lower(hex(randomblob(16))),min(s.id),${row.publicationId},${newsDeliveryKind(row.kind)},${newsPrefix(row)}||min(s.id),${at},'pending',${at}
    ${await newsAudience(executor, row, now)} GROUP BY s.email_hash ON CONFLICT(dedupe_key) DO NOTHING`);
  return result.rowsAffected;
}

/**
 * What the page says now about a piece of news, or null when guests can no
 * longer see it or the page has finished sending updates. Read from the page
 * itself, so news about a date that has gone private is never offered or sent.
 */
export async function readNewsSubject(executor: Executor, row: Pick<News, "publicationId" | "kind" | "nodeId">, now: Date):
  Promise<Readonly<{ title: string; date: string | null; planName: string; today: string }> | null> {
  const [publication] = await executor.select().from(publications)
    .where(and(eq(publications.id, row.publicationId), eq(publications.state, "published")));
  if (!publication) return null;
  const policy = await weddingAfterFinal(executor, publication, now);
  const base = { planName: publication.label, today: calendarDateInTimeZone(now, publication.timezone) };
  if (row.kind === "photos")
    return policy.photos && (!policy.wedding || policy.after) ? { ...base, title: publication.label, date: null } : null;
  if (policy.after) return null;
  const [item] = await executor.select().from(items)
    .where(and(eq(items.publicationId, publication.id), eq(items.sourceRelation, row.nodeId))).limit(1);
  if (!item?.calendarDate || item.state === "cancelled" || item.unpublishedAt !== null) return null;
  return { ...base, title: item.title, date: item.calendarDate };
}

/** The pressed news a delivery belongs to. Without one it was queued before sending became the owner's choice. */
async function pressedNews(executor: Executor, delivery: typeof deliveries.$inferSelect): Promise<News | null> {
  if (!await liveShareSchemaAvailable(executor)) return null;
  const sent = await executor.select().from(news)
    .where(and(eq(news.publicationId, delivery.publicationId), eq(news.state, "sent")));
  return sent.find(row => row.subject && row.body && `${newsPrefix(row)}${delivery.subscriptionId}` === delivery.dedupeKey) ?? null;
}

function dayOffset(day: string, offset: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day) throw new TypeError("Invalid reminder date");
  const result = new Date(`${day}T12:00:00Z`); result.setUTCDate(result.getUTCDate() + offset);
  return result.toISOString().slice(0, 10);
}
async function weddingAfterFinal(executor: Executor, publication: Recipient["publication"], now: Date) {
  const [snapshot] = await executor.select().from(presentations).where(eq(presentations.publicationId, publication.id));
  const settings = validateMaster3ProjectSettings(snapshot?.settingsJson ?? {});
  const wedding = publication.audienceKind === "couple" || settings.presentation?.market === "wedding";
  const photos = Boolean(settings.presentation?.photosUrl);
  if (!wedding) return { wedding, after: false, photos };
  const publicItems = (await executor.select().from(items).where(eq(items.publicationId, publication.id)))
    .filter(item => item.state !== "cancelled" && item.unpublishedAt === null);
  const explicit = publicItems.find(item => settings.items?.[item.publicId]?.final === true);
  // As in `reminders`: with the wedding day hidden, no other date stands in for it.
  const final = explicit ? explicit.calendarDate : publication.primaryDate;
  return { wedding, after: Boolean(final && calendarDateInTimeZone(now, publication.timezone) > final), photos };
}

/**
 * How long a reminder that missed its day can still go out. Shorter than the
 * gap between one day's reminders, so a late one never meets the next.
 */
const LATE_DAYS = 3;
/** `day` is when it is due; `date` is the day it counts down to. */
type Reminder = { kind: Kind; event: string; day: string; date: string; dueAt: Date };
const canStillGo = (spec: Reminder, today: string) => today <= dayOffset(spec.day, LATE_DAYS) && today <= spec.date;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
async function reminders(executor: Executor, publication: Recipient["publication"]): Promise<Reminder[]> {
  const [snapshot] = await executor.select().from(presentations).where(eq(presentations.publicationId, publication.id));
  const settings = validateMaster3ProjectSettings(snapshot?.settingsJson ?? {});
  const publicItems = (await executor.select().from(items).where(eq(items.publicationId, publication.id)))
    .filter(item => item.state !== "cancelled" && item.unpublishedAt === null);
  const explicitFinal = publicItems.filter(item => settings.items?.[item.publicId]?.final === true);
  if (explicitFinal.length > 1) throw new TypeError("Ambiguous final reminder");
  const dated = publicItems.filter(item => item.calendarDate).sort((a, b) =>
    a.calendarDate!.localeCompare(b.calendarDate!) || a.sortOrder - b.sortOrder || a.publicId.localeCompare(b.publicId));
  // A wedding or an opening counts down to its own day. Hidden or taken off, nothing stands in for it.
  const market = settings.presentation?.market;
  const namesItsDay = publication.audienceKind === "couple" || market === "wedding" || market === "launch";
  const final = explicitFinal.length ? { id: explicitFinal[0].publicId, date: explicitFinal[0].calendarDate }
    : publication.primaryDate ? { id: "primary", date: publication.primaryDate }
      : dated.length && !namesItsDay ? { id: dated[dated.length - 1].publicId, date: dated[dated.length - 1].calendarDate } : null;
  const result: Reminder[] = [];
  const add = (kind: Kind, id: string, date: string, days: number) => {
    const day = dayOffset(date, -days), previous = dayOffset(day, -1);
    result.push({ kind, event: digest([id, date]), day, date,
      dueAt: new Date(endOfCalendarDayInZone(previous, publication.timezone).getTime() + 1) });
  };
  if (final?.date) for (const days of [30, 7, 1]) add(`final${days}` as Kind, final.id, final.date, days);
  const postFinalMarket = market === "launch" || market === "school";
  for (const item of dated) {
    if (item.state === "covered") continue;
    // One week-before reminder per item/date: post-final takes precedence over
    // For you when both rules describe the same launch or school event.
    if (postFinalMarket && final?.date && item.calendarDate! > final.date) {
      add("postfinal7", item.publicId, item.calendarDate!, 7);
    } else if (settings.items?.[item.publicId]?.forYou === true) {
      add("foryou7", item.publicId, item.calendarDate!, 7);
    }
  }
  return result;
}

/** Durable schedules. One that missed its day is caught up for a few days, and its email gives the true day count. */
export async function scheduleGuestReminders(database: Database, now = new Date()) {
  return database.transaction(async tx => {
    const published = await tx.select().from(publications).where(eq(publications.state, "published")).orderBy(asc(publications.id));
    let inserted = 0, unavailablePublications = 0;
    for (const publication of published) {
      let specs: Reminder[], today: string;
      try {
        today = calendarDateInTimeZone(now, publication.timezone);
        if ((await weddingAfterFinal(tx, publication, now)).after) continue;
        specs = await reminders(tx, publication);
      }
      catch { unavailablePublications++; continue; }
      for (const reminder of specs) if (canStillGo(reminder, today))
        inserted += await insertReminder(tx, { publicationId: publication.id, kind: reminder.kind,
          event: reminder.event, dueAt: reminder.dueAt, now });
    }
    return { inserted, unavailablePublications };
  }, { behavior: "immediate" });
}

const escape = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
function compose(recipient: Recipient, links: GuestNotificationLinks, now: Date,
  content: Readonly<{ subject: string; paragraphs: readonly string[]; viewLabel: string }>): GuestNotificationMessage {
  const expiresAt = new Date(now.getTime() + 365 * 86_400_000);
  const view = links.deliveryLink({ subscriptionId: recipient.subscription.id, purpose: "view", expiresAt });
  const unsubscribe = links.deliveryLink({ subscriptionId: recipient.subscription.id, purpose: "unsubscribe", expiresAt });
  for (const link of [view, unsubscribe]) { const url = new URL(link); if (url.protocol !== "https:" || url.username || url.password) throw new Error("guest_link_unavailable"); }
  return { to: recipient.subscription.email, subject: content.subject,
    text: `${content.paragraphs.join("\n\n")}\n\n${content.viewLabel}: ${view}\nUnsubscribe: ${unsubscribe}`,
    html: `${content.paragraphs.map(line => `<p>${escape(line)}</p>`).join("")}<p><a href="${escape(view)}">${escape(content.viewLabel)}</a></p><p><a href="${escape(unsubscribe)}">Unsubscribe</a></p>` };
}
/** The words under every news email, and under its preview. */
/** The subject and body the owner approved, stored at their press. Only the follower's own links are added. */
const newsMessage = (recipient: Recipient, row: News, links: GuestNotificationLinks, now: Date) =>
  compose(recipient, links, now, { subject: row.subject!, paragraphs: [row.body!], viewLabel: NEWS_VIEW_LABEL });
const DAY_WORDS = ["today", "one day away", "two days away", "three days away", "four days away", "five days away", "six days away", "seven days away"];
function reminderMessage(recipient: Recipient, kind: Kind, daysAway: number, links: GuestNotificationLinks, now: Date) {
  const label = recipient.publication.label.replace(/[\r\n]/g, " ").slice(0, 240);
  const summary = kind === "postfinal7" ? `An upcoming timeline event is ${DAY_WORDS[daysAway]}.`
    : kind === "foryou7" ? `An item marked For you is ${DAY_WORDS[daysAway]}.`
      : `The final date is ${daysAway === 0 ? "today" : `${daysAway} day${daysAway === 1 ? "" : "s"} away`}.`;
  return compose(recipient, links, now, { subject: `${label} · Timeline update`, paragraphs: [label, summary], viewLabel: "View timeline" });
}

/** Required real transport gate: the existing no-key dev shim is never a successful delivery. */
export async function createGuestNotificationTransport(port?: {
  emailConfigured: boolean; resend: unknown | null;
  sendEmail(input: GuestNotificationMessage): Promise<{ ok: boolean; id?: string }>;
}): Promise<GuestNotificationTransport> {
  const email = port ?? await import("@/server/email");
  const configured = email.emailConfigured && email.resend !== null;
  return { configured, async send(input) {
    if (!configured) return { state: "failed" };
    const result = await email.sendEmail(input);
    return result.ok && result.id && result.id !== "dev-no-resend" ? { state: "sent", providerMessageId: result.id } : { state: "unknown" };
  } };
}

/** Claim commits before any physical send. Sending/unknown rows are never automatically retried. */
export async function dispatchDueGuestNotifications(input: { database: Database; transport: GuestNotificationTransport;
  links: GuestNotificationLinks; authorize: GuestNotificationAuthorization; now?: Date; clock?: () => Date; limit?: number;
  /** Only this news. Without it, everything that is due. */ news?: NewsRef;
  /** Least time between two emails, so a long list stays under the provider's rate. */ gapMs?: number }) {
  const clock = input.clock ?? (input.now ? () => new Date(input.now!.getTime()) : () => new Date());
  const { database, transport, links } = input, now = clock(), limit = input.limit ?? 20;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50 || !Number.isFinite(now.getTime())) throw new TypeError("Invalid dispatch bound");
  const result = { sent: 0, failed: 0, unknown: 0, suppressed: 0, due: 0, configured: transport.configured };
  if (!transport.configured) return result;
  // A process lost after its durable claim cannot authorize a replacement send.
  await database.update(deliveries).set({ status: "unknown", lastErrorCode: "interrupted_claim" })
    .where(and(eq(deliveries.status, "sending"), lte(deliveries.claimedAt, new Date(now.getTime() - 10 * 60_000))));
  const due = await database.select({ id: deliveries.id }).from(deliveries)
    .where(and(eq(deliveries.status, "pending"), lte(deliveries.dueAt, now),
      input.news ? newsDeliveries(input.news) : undefined)).orderBy(asc(deliveries.dueAt), asc(deliveries.id)).limit(limit);
  result.due = due.length;
  let lastSend = 0;
  for (const row of due) {
    const wait = lastSend + (input.gapMs ?? 0) - Date.now();
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    const attemptId = randomUUID();
    const claimed = await database.transaction(tx => tx.update(deliveries).set({ status: "sending", attemptId, claimedAt: clock() })
      .where(and(eq(deliveries.id, row.id), eq(deliveries.status, "pending"))).returning(), { behavior: "immediate" });
    if (!claimed.length) continue;
    try {
      const candidate = (await recipients(database, clock(), claimed[0].publicationId, claimed[0].subscriptionId))[0];
      // The source-authority resolver can read a different product database;
      // do not recursively use its global Timeline connection inside our writer.
      const authorized = candidate && await input.authorize({ subscriptionId: candidate.subscription.id,
        publicationId: candidate.publication.id, shareTokenHash: candidate.subscription.shareTokenHash, now: clock() });
      // The final writer lock serializes an already-committed unsubscribe against dispatch.
      // The earlier claim remains durable even if this transaction/process is lost.
      const state = await database.transaction(async tx => {
        const delivery = claimed[0];
        const dispatchNow = clock();
        const recipient = (await recipients(tx, dispatchNow, delivery.publicationId, delivery.subscriptionId))[0];
        let allowed = recipient !== undefined && (reminderKinds.has(delivery.kind) ||
          recipient.subscription.confirmedAt!.getTime() <= delivery.createdAt.getTime());
        let daysAway = 0;
        if (recipient && reminderKinds.has(delivery.kind)) {
          const today = calendarDateInTimeZone(dispatchNow, recipient.publication.timezone);
          const spec = (await reminders(tx, recipient.publication)).find(spec => spec.kind === delivery.kind &&
            spec.day <= today && canStillGo(spec, today) && keyFor(recipient.subscription.id, recipient.publication.id, spec.kind, spec.event) === delivery.dedupeKey);
          allowed = spec !== undefined;
          if (spec) daysAway = daysBetween(today, spec.date);
        }
        if (!recipient || !allowed || !authorized) {
          await tx.update(deliveries).set({ status: "suppressed", lastErrorCode: "recipient_unavailable" }).where(eq(deliveries.id, row.id));
          return "suppressed" as const;
        }
        const pressed = reminderKinds.has(delivery.kind) ? null : await pressedNews(tx, delivery);
        if (!pressed && !reminderKinds.has(delivery.kind)) {
          await tx.update(deliveries).set({ status: "suppressed", lastErrorCode: "not_pressed" }).where(eq(deliveries.id, row.id));
          return "suppressed" as const;
        }
        if (pressed) {
          // The date may have moved again, or gone private, since the press.
          const subject = await readNewsSubject(tx, pressed, dispatchNow);
          if (!subject || subject.date !== pressed.toDate) {
            await tx.update(deliveries).set({ status: "suppressed", lastErrorCode: "news_out_of_date" }).where(eq(deliveries.id, row.id));
            return "suppressed" as const;
          }
        } else if ((await weddingAfterFinal(tx, recipient.publication, dispatchNow)).after) {
          await tx.update(deliveries).set({ status: "suppressed", lastErrorCode: "wedding_updates_finished" }).where(eq(deliveries.id, row.id));
          return "suppressed" as const;
        }
        const payload = pressed ? newsMessage(recipient, pressed, links, dispatchNow)
          : reminderMessage(recipient, delivery.kind, daysAway, links, dispatchNow);
        lastSend = Date.now();
        let outcome: Awaited<ReturnType<GuestNotificationTransport["send"]>>;
        try { outcome = await transport.send(payload); } catch { outcome = { state: "unknown" }; }
        const sent = outcome.state === "sent" && typeof outcome.providerMessageId === "string" &&
          outcome.providerMessageId.trim().length > 0 && outcome.providerMessageId.length <= 256 && outcome.providerMessageId !== "dev-no-resend";
        const status = sent ? "sent" : outcome.state === "failed" ? "failed" : "unknown";
        await tx.update(deliveries).set({ status, providerMessageId: sent ? outcome.providerMessageId : null,
          sentAt: sent ? clock() : null, failedAt: status === "failed" ? clock() : null,
          lastErrorCode: sent ? null : status === "failed" ? "provider_rejected" : "delivery_unconfirmed" })
          .where(and(eq(deliveries.id, row.id), eq(deliveries.attemptId, attemptId)));
        return status;
      }, { behavior: "immediate" });
      result[state]++;
    } catch {
      // Never replay a claim after a lost provider/result transaction.
      await database.update(deliveries).set({ status: "unknown", lastErrorCode: "dispatch_unconfirmed" })
        .where(and(eq(deliveries.id, row.id), eq(deliveries.attemptId, attemptId), eq(deliveries.status, "sending")));
      result.unknown++;
    }
  }
  return result;
}

/** Batches until nothing is due or the deadline passes. What is left stays pending for the next run. */
export async function drainGuestNotifications(input: Omit<Parameters<typeof dispatchDueGuestNotifications>[0], "now" | "limit"> & { deadline: Date }) {
  const limit = 20, clock = input.clock ?? (() => new Date());
  const total = { sent: 0, failed: 0, unknown: 0, suppressed: 0, configured: input.transport.configured, drained: !input.transport.configured };
  while (!total.drained && clock() < input.deadline) {
    const batch = await dispatchDueGuestNotifications({ ...input, limit });
    for (const key of ["sent", "failed", "unknown", "suppressed"] as const) total[key] += batch[key];
    total.drained = batch.due < limit;
  }
  return total;
}
