import "server-only";
import { sql } from "drizzle-orm";
import { db } from "./db/timeline-client";

/** The database, or a transaction on it. */
export type LiveShareDatabase = Pick<typeof db, "run">;

export type LiveShareResult<T> =
  | Readonly<{ status: "available"; value: T }>
  | Readonly<{ status: "unavailable" }>;

/**
 * Whether 0003_live_share_photos has run. The application ships before that
 * migration, so nothing may touch `timeline_share_links`, `timeline_guest_news`
 * or `timeline_date_photos` without asking first. Asked every time rather than
 * remembered, so the features appear once the migration lands, without a deploy.
 *
 * Inside a transaction, pass the transaction: asking the outer client there
 * would wait on the writer that is asking.
 */
export async function liveShareSchemaAvailable(
  database: LiveShareDatabase = db,
): Promise<boolean> {
  const { rows } = await database.run(sql`
    SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (
      'timeline_share_links', 'timeline_guest_news', 'timeline_date_photos'
    )
  `);
  return rows.length === 3;
}

/**
 * Run a query on the new tables, or say they are not there yet. A failure in
 * the query itself still throws: an outage must not read as "not migrated".
 */
export async function withLiveShareSchema<T>(
  operation: () => Promise<T>,
  database: LiveShareDatabase = db,
): Promise<LiveShareResult<T>> {
  if (!(await liveShareSchemaAvailable(database))) return { status: "unavailable" };
  return { status: "available", value: await operation() };
}

/**
 * Whether 0004_date_photo_sets has run: `slot` and `sort_order` exist on
 * `timeline_date_photos`. Before it a date holds one photo, and nothing may
 * name either column. Asked every time, like the 0003 check, and false before
 * 0003 too.
 */
export async function datePhotoSetsAvailable(
  database: LiveShareDatabase = db,
): Promise<boolean> {
  const { rows } = await database.run(sql`
    SELECT name FROM pragma_table_info('timeline_date_photos') WHERE name IN ('slot', 'sort_order')
  `);
  return rows.length === 2;
}
