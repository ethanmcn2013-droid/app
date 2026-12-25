import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import type { Step } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { eraseAccountData } from "@/server/account-erasure";
import { exportAccountData } from "@/server/account-export";
import * as schema from "@/server/db/schema";
import { updateWeddingDate } from "@/server/db/sponsored-wedding-date";
import { writeProjectCurrencyWith } from "@/server/projects/project-currency";
import { deleteProjectRowsInTransaction } from "@/server/projects/project-deletion-rows";
import { generateShareSecret, hashShareToken } from "@/server/share-token";
import { readCalendarEntriesWith } from "./calendar";
import { exportedRow } from "./exported";
import { readFiguresWith } from "./figures";
import { homeWedding } from "./home";
import { example } from "./tools/example.testkit";
import { replyLinkWith, turnOffReplyLinkWith } from "./tools/links";
import { toWedding, type WeddingRows } from "./tools/rows";
import * as rules from "./tools/rules";
import { openWith, pullWith, saveWith } from "./tools/save";
import type { ToolsDatabase } from "./tools/stored";
import { asProject, ONE, putWedding, seeded, storedOf, TWO, weddingIn } from "./tools/stored.testkit";

/**
 * What reads, changes, takes along or removes a wedding's rows without being
 * one of the four tools: Home, the Calendar, Settings, the export, deleting the
 * project, deleting an account. All of them on a wedding with the rows that are
 * easy to trip over: a payment without a day, a guest without a name, tables that have no
 * number of their own, a family that is off the list, every kind of reply link,
 * a run sheet that two people have.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/around.contract.test.ts
 */

const KEYS = ["PROVIDER_TOKEN_KEY", "PROVIDER_TOKEN_KEY_VERSION", "PROVIDER_TOKEN_KEY_RETIRED"] as const;
const had = KEYS.map((name) => process.env[name]);
before(() => { for (const name of KEYS) delete process.env[name]; process.env.PROVIDER_TOKEN_KEY = randomBytes(32).toString("base64"); });
after(() => KEYS.forEach((name, i) => { if (had[i] === undefined) delete process.env[name]; else process.env[name] = had[i]; }));

/** Every table that is a wedding's, by the name it has in the export and the one it has in the tools. */
const TABLES = {
  weddingSettings: "settings", weddingHouseholds: "households", weddingGuests: "guests", weddingCosts: "costs", weddingPayments: "payments",
  weddingQuotes: "quotes", weddingSources: "sources", weddingTables: "tables", weddingSeats: "seats", weddingSeatRules: "rules",
  weddingRun: "run", weddingRunLinks: "runLinks",
} as const satisfies Record<string, keyof WeddingRows>;
type Name = keyof typeof TABLES;
const NAMES = Object.keys(TABLES) as Name[];

const counted = async (db: ToolsDatabase, ws: string): Promise<Record<string, number>> =>
  Object.fromEntries(await Promise.all(NAMES.map(async (name) => [name, (await db.select().from(schema[name]).where(eq(schema[name].workspaceId, ws))).length] as const)));
const NOTHING = Object.fromEntries(NAMES.map((name) => [name, 0]));

/** The first bill that is still open loses its day, as it does when nobody knows yet when it is due. */
function withoutADay(W: Wedding): Wedding {
  let done = false;
  const costs = W.money.costs.map((c) => (done || c.state !== "agreed" ? c : { ...c, pays: c.pays.map((p) => {
    if (done || p.paid || !p.due) return p;
    done = true;
    return { ...p, due: null };
  }) }));
  assert.ok(done);
  const N = rules.settle({ ...W, money: { ...W.money, costs } });
  assert.deepEqual(rules.wrong(N), []);
  return N;
}

async function wedding(name: Parameters<typeof example>[0] = "mara") {
  const { db, cleanup } = await seeded();
  after(cleanup);
  const W = withoutADay(example(name));
  const now = Date.parse(`${W.day.today}T12:00:00Z`) / 1000;
  await asProject(db, ONE, W);
  await putWedding(db, ONE, W, now);
  await putWedding(db, TWO, example("building"), now);
  // The links to a run sheet are made with the save that gives it to somebody.
  const guest = W.people.households.flatMap((h) => h.people).find((p) => p.first && p.last)!;
  await saved(db, now, (was) => ({ ...was, run: { ...was.run, list: [{ id: "drinks", note: "By the lake" }], given: [{ id: guest.id, name: guest.first!, on: W.day.today }, { id: "couple:1", name: "Finn", on: W.day.today }] } }));
  return { db, now, W: await weddingIn(db, ONE, "mara", now) };
}

/** What Mara does on a page, saved the way a page does. */
async function saved(db: ToolsDatabase, now: number, change: (was: Wedding) => Wedding | null): Promise<void> {
  const open = await openWith(db, "mara", ONE, now);
  assert.ok(open);
  const was = await weddingIn(db, ONE, "mara", now);
  const is = change(was);
  assert.ok(is);
  const doc = ({ rev: _, ...rest }: Wedding) => rest;
  const { couple: _c, called: _n, host: _h, day: _d, today: _t, cur: _m, ...day } = is.day;
  const steps: Step[] = [[["mark"], [crypto.randomUUID(), rules.digest({ day, people: is.people, money: is.money, room: is.room })]], ...rules.diff(doc(rules.asTyped(was)), doc(rules.asTyped(is)))];
  assert.ok((await saveWith(db, "mara", ONE, steps, open.rev, now)).ok);
}
/** Takes a family off the list: its links go with it. */
const takenOff = (db: ToolsDatabase, now: number, id: string): Promise<void> => saved(db, now, (was) => rules.changed(was, "removeHousehold", id));

test("Home and the Calendar bear a payment without a day, a guest without a name and a table without a number", async () => {
  const { db, now, W } = await wedding();
  assert.ok(W.people.households.some((h) => h.people.some((p) => !p.first)) && W.room.tables.every((t) => t.no === undefined));
  const f = await readFiguresWith(db, ONE, "mara", now);
  assert.ok(f?.money.undated);
  const card = homeWedding(f, { id: ONE, name: "Mara & Finn" }, { setDate: true });
  assert.ok(card.steps.length > 0 && card.steps.every((s) => s.text && s.href.includes("/")), JSON.stringify(card));
  const entries = (await readCalendarEntriesWith(db as never, "finn", ONE, now)).filter((e) => e.kind === "payment");
  assert.equal(entries.length, f.money.toPay.length - 1, "what has no day is on no day");
  assert.ok(entries.every((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.title && e.aside));
});

test("a linked venue is asked for until the number has been sent to it, whatever they noted down in Guests", async (t) => {
  const { db, W } = await wedding();
  const before = process.env.VENUE_CONSOLE_ENABLED;
  t.after(() => { if (before === undefined) delete process.env.VENUE_CONSOLE_ENABLED; else process.env.VENUE_CONSOLE_ENABLED = before; });
  process.env.VENUE_CONSOLE_ENABLED = "1";
  // Three days before the venue needs it.
  const now = Date.parse(`${W.day.finalBy}T12:00:00Z`) / 1000 - 3 * 86400;
  const asked = async () => {
    const f = await readFiguresWith(db, ONE, "mara", now);
    const home = homeWedding(f!, { id: ONE, name: "Mara & Finn" }, { setDate: true }).steps.map((s) => s.text).find((text) => /final number|what has changed/.test(text)) ?? null;
    return { home, calendar: (await readCalendarEntriesWith(db as never, "finn", ONE, now)).some((e) => e.kind === "numbers") };
  };
  const number = { home: `Give ${W.day.place} your final number`, calendar: true }, nothing = { home: null, calendar: false };
  assert.deepEqual(await asked(), number);

  const noted = rules.changed(await weddingIn(db, ONE, "mara", now), "tell");
  assert.ok(noted?.people.told?.final);
  await putWedding(db, ONE, noted, now);
  assert.deepEqual(await asked(), nothing, "no linked venue: they told theirs themselves");

  const plan = `op_${"a".repeat(24)}`, venue = `org_${"d".repeat(24)}`;
  await db.insert(schema.organisations).values({ id: venue, sponsorId: "invented", slug: "invented", name: "An invented venue", environment: "internal_test", allowance: 1, eligibilityKind: "pilot", eligibilityStartsAt: now, eligibilityEndsAt: now + 1, joinedOn: W.day.today, createdAt: now, updatedAt: now });
  await db.insert(schema.organisationPlans).values({ id: plan, organisationId: venue, requestKey: "invented-plan", issuanceId: `vi-${"b".repeat(32)}`, licenceCodeId: `vlc-${"c".repeat(32)}`, nameA: "Mara", nameB: "Finn", createdAt: now });
  await db.insert(schema.organisationPlanLinks).values({ planId: plan, workspaceId: ONE, createdAt: now });
  assert.deepEqual(await asked(), number, "the linked venue has nothing yet");
  const send = (sentCount: number) => db.update(schema.organisationPlans).set({ sentCount, sentOn: W.day.finalBy }).where(eq(schema.organisationPlans.id, plan));
  const { adults, children } = noted.people.told;
  await send(adults + children);
  assert.deepEqual(await asked(), nothing);
  await send(adults + children + 1);
  assert.deepEqual(await asked(), { home: `Tell ${W.day.place} what has changed`, calendar: true });

  // Without the venue console the tools know of no linked venue, and neither do these two.
  process.env.VENUE_CONSOLE_ENABLED = "0";
  assert.deepEqual(await asked(), nothing);
});

test("Home bears a wedding nobody has said anything about", async () => {
  const { db, cleanup } = await seeded();
  after(cleanup);
  const f = await readFiguresWith(db, TWO, "aoife");
  assert.ok(f);
  assert.equal(homeWedding(f, { id: TWO, name: "Aoife’s wedding" }, { setDate: true }).steps.length > 0, true);
  assert.deepEqual(await readCalendarEntriesWith(db as never, "aoife", TWO), []);
});

test("a tool that is open hears of a new date and another currency, which are set elsewhere", async () => {
  const { db, now } = await wedding();
  const open = await openWith(db, "finn", ONE, now);
  assert.equal(await pullWith(db, "finn", ONE, open!.rev, now), null);
  assert.ok((await updateWeddingDate(db, { actorUserId: "mara", projectId: ONE, weddingDate: "2027-07-03" }, new Date(now * 1000))).ok);
  const dated = await pullWith(db, "finn", ONE, open!.rev, now);
  assert.equal(dated?.W.day.day, "2027-07-03");
  await db.transaction((tx) => writeProjectCurrencyWith(tx, ONE, "GBP"));
  const pounds = await pullWith(db, "finn", ONE, dated!.rev, now);
  assert.equal(pounds?.W.day.cur, "GBP");
  assert.equal(await pullWith(db, "finn", ONE, pounds!.rev, now), null);
});

test("the export has all of a wedding, so that it can be made out of the file again, and nothing of a link that opens a page", async () => {
  const { db, now, W } = await wedding();
  const [live, anew, older, off, gone] = W.people.households.map((h) => h.id) as [string, string, string, string, string];
  const secrets = new Set<string>();
  const households = () => db.select().from(schema.weddingHouseholds).where(eq(schema.weddingHouseholds.workspaceId, ONE));
  /** Every code and every sealed copy there has been, whatever became of it. */
  const remember = async () => {
    for (const row of await households()) for (const s of [row.replyTokenHash, row.replyTokenSealed, row.replyTokenHashBefore]) if (s) secrets.add(s);
    for (const row of await db.select().from(schema.weddingRunLinks)) for (const s of [row.tokenHash, row.tokenSealed]) { assert.ok(s); secrets.add(s); }
  };
  const opened = await openWith(db, "mara", ONE, now);
  for (const address of Object.values(opened!.links)) secrets.add(address.split("/").at(-1)!);
  await remember();
  secrets.add((await replyLinkWith(db, ONE, anew, true))!.secret);
  await db.update(schema.weddingHouseholds).set({ replyTokenHashBefore: hashShareToken(generateShareSecret()) }).where(eq(schema.weddingHouseholds.id, older));
  await remember();
  await turnOffReplyLinkWith(db, ONE, off);
  await takenOff(db, now, gone);
  await remember();
  assert.ok((await households()).find((h) => h.id === live)?.replyTokenSealed && secrets.size > 2 * W.people.households.length);

  const file = JSON.stringify(await exportAccountData(db, "mara"));
  for (const secret of secrets) assert.ok(!file.includes(secret), "a code, or a sealed copy of one, is in the file");
  assert.ok(!/replyToken|tokenHash|tokenSealed|recentSaves/.test(file));

  const stored = await storedOf(db, ONE, "mara", now);
  const own = (JSON.parse(file) as { ownedWorkspaces: Record<Name, Record<string, unknown>[]> }).ownedWorkspaces;
  /** The rows out of the file, in the order the tools read theirs. */
  const out = (name: Name, rows: readonly object[]) => {
    const of = (row: object) => { const { id, personId } = row as Record<string, unknown>; return String(id ?? personId ?? name); };
    const by = new Map(own[name].filter((row) => row.workspaceId === ONE).map((row) => [of(row), row]));
    assert.equal(by.size, rows.length, name);
    return rows.map((row) => {
      const is = by.get(of(row));
      assert.ok(is, name);
      const inJson = ["more", "live"].filter((k) => k in is);
      for (const k of inJson) assert.ok(typeof is[k] === "object", `${name}: ${k} is JSON, not text`);
      return { ...is, ...Object.fromEntries(inJson.map((k) => [k, is[k] && JSON.stringify(is[k])])) };
    });
  };
  const again = Object.fromEntries(NAMES.map((name) => {
    const key = TABLES[name];
    return [key, key === "settings" || key === "run" ? out(name, [stored.rows[key]!])[0] : out(name, stored.rows[key])];
  })) as unknown as WeddingRows;
  assert.ok(again.settings && again.run && again.runLinks.length === 2 && again.guests.length > 50 && again.seats.length > 0 && again.payments.length > 5);
  assert.deepEqual(toWedding(again, stored.context), toWedding(stored.rows, stored.context));
  // Finn plans this wedding and doesn't own it. It is Mara's to take home.
  assert.ok(!JSON.stringify(await exportAccountData(db, "finn")).includes(live));
});

test("a link that is put away with its family, wherever that is, stays out of the export too", () => {
  const link = { replyTokenHash: "a".repeat(64), replyTokenSealed: "sealed", replyTokenHashBefore: "b".repeat(64), replyLinkAt: 1 };
  assert.deepEqual(exportedRow({ id: "wh-1", ...link, recentSaves: "[]", more: JSON.stringify({ off: [{ name: "Byrne", ...link }], kept: { "wh-2": link } }) }),
    { id: "wh-1", replyLinkAt: 1, more: { off: [{ name: "Byrne", replyLinkAt: 1 }], kept: { "wh-2": { replyLinkAt: 1 } } } });
  assert.deepEqual(exportedRow({ id: "wg-1", more: null }), { id: "wg-1", more: null });
});

test("deleting the project removes every row of the wedding, and none of another", async () => {
  const { db, now, W } = await wedding();
  await openWith(db, "mara", ONE, now);
  await takenOff(db, now, W.people.households[0]!.id);
  const [mine, others] = await Promise.all([counted(db, ONE), counted(db, TWO)]);
  assert.ok(NAMES.every((name) => mine[name]! > 0 || name === "weddingSeatRules"), JSON.stringify(mine));
  await db.transaction(async (tx) => { await deleteProjectRowsInTransaction(tx, ONE); });
  assert.deepEqual([await counted(db, ONE), await counted(db, TWO)], [NOTHING, others]);
});

test("an account that is deleted takes its own wedding along, and leaves the one it helped with as it is", async () => {
  const { db, now, W } = await wedding();
  const others = await counted(db, TWO);
  // Finn goes. Mara opens the same wedding afterwards, and only what he looked after is nobody's.
  await eraseAccountData(db, "finn");
  const { people, money, room, run } = await weddingIn(db, ONE, "mara", now);
  const households = W.people.households.map((h) => ({ ...h, care: h.care === 1 ? null : h.care }));
  assert.deepEqual({ people, money, room, run }, { people: { ...W.people, households }, money: W.money, room: W.room, run: W.run });
  assert.ok(await readFiguresWith(db, ONE, "mara", now));
  await eraseAccountData(db, "mara");
  assert.deepEqual([await counted(db, ONE), await counted(db, TWO)], [NOTHING, others]);
});
