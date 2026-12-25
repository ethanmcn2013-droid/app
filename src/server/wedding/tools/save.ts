import "server-only";

import { proveProjectCapability, type ProjectGrant } from "@/server/actions/project-authz";
import { opLog } from "@/server/operational-log";
import { projectsBeingDeleted } from "@/server/projects/project-deletion-fence";
import { GuestListError } from "@/server/wedding/guests";
import { provenWrite } from "@/server/wedding/write-guard";
import { parseProjectId } from "@/lib/projects/project-ref";
import type { PullResult, SaveResult, ToolsCan, ToolsDid, ToolsFirst, ToolsHas } from "@/lib/wedding/tools/door";
import { docOf, type Household, type Wedding } from "@/lib/wedding/tools/wedding";
import { faults, remembered, stepsOf, strangers, type Sent } from "./check";
import { firstLinks, keptLinks, linksWanted, withLinks } from "./links";
import { toRows, toWedding, type RowContext, type WeddingRows } from "./rows";
import { alike, asTyped, digest, listed, meeting, mended, MOST, nothingLost, onto, ready, settle, stepped, within, wrong, type Told } from "./rules";
import { firstRunLinks, keptRunLinks, openedIn } from "./run-links";
import { lastSaves, newestAnswers, pageSays, type PageSays } from "./says";
import { doneBy, placeOf, toldTo, type Did } from "./told";
import { isAway, projectSum, readLatest, readStored, readStoredWith, sameRows, writeHouseholdsWith, writeStoredWith, type Stored, type ToolsDatabase } from "./stored";
import { LOOK, unsaved } from "./unsaved";

/**
 * What the wedding tools ask of the server.
 *
 *   openWith(database, person, project)               the wedding a page opens with
 *   saveWith(database, person, project, steps, rev)   changes made since `rev`
 *   pullWith(database, person, project, rev)          what is newer than `rev`
 *
 * Both also take `day`, the short sum of what the project says (`projectSum`):
 * when the page has another one, it gets the whole wedding.
 *
 * A save is one transaction: the rows, the wedding they make, the steps on
 * it, the rules over it, and the rows that differ. Either all of it is kept or
 * nothing is. It takes four trips to the database, however large the wedding:
 * the start with the first proof, the other proofs with all rows, what
 * changed, and the end of the transaction. Opening it takes one, and so does
 * asking whether there is anything new.
 *
 * Two people change one wedding. What a page sends is only what was changed
 * there, so it goes onto whatever the other one has saved in between. Where
 * two changes don't go together the newest press counts, and the page gets the
 * whole wedding back.
 */

const REFUSED = "That couldn’t be saved, so it is as it was before.";

/** What both sides have to agree about: the wedding without what the project says and what the day makes of it. */
const sumOf = ({ day: { couple: _c, called: _n, host: _h, day: _d, today: _t, cur: _m, ...day }, people, money, room }: Wedding): string => digest({ day, people, money, room });
/** The run sheet has a sum of its own. A page from before it says none, and would differ from the server for good. */
const runSumOf = (W: Wedding): string => digest(W.run);

/** What somebody sent can't be kept. What was wrong already, before they touched it, is not held against them. */
function refuse(kind: "shape" | "rules" | "ids", found: readonly string[], before: () => readonly string[]): void {
  if (!found.length) return;
  const old = new Set(before());
  const now = found.filter((x) => !old.has(x));
  if (!now.length) return;
  // How many of which kind, and not what: the words can have a name in them.
  opLog("warn", "wedding_tools", "A change was refused", { kind, faults: now.length });
  throw new GuestListError("invalid", REFUSED);
}

/** Each of the two let go of somebody else in it, and now nobody is left: then it goes with the last of them, as on a page. The same for a family that was taken off the list. It can be anything that was sent, so nothing is taken for granted. */
function peopled(W: Wedding): Wedding {
  const some = <T>(list: T, of: (x: never) => Household | null | undefined): T => (Array.isArray(list) ? (list.filter((x) => { const h = x === null ? null : of(x as never); return !Array.isArray(h?.people) || h.people.length; }) as T) : list);
  if (!W.people) return W;
  const { households, off } = W.people;
  return { ...W, people: { ...W.people, households: some(households, (h: Household) => h), off: some(off, (x: Wedding["people"]["off"][number]) => x.h) } };
}

/**
 * The wedding with these steps in it, settled and whole, or a refusal. `merged`:
 * somebody else has changed it since the page saw it. Then it matters how the
 * page knew what it sends, and which of two answers is the newer one (`says.ts`).
 * `told` gets what came of it that neither of them pressed.
 */
export function changedWedding(W: Wedding, steps: Sent["steps"], merged: boolean, says: PageSays | null = null, newest: (is: Wedding) => Wedding = (is) => is, told: Did[] = []): Wedding {
  const was = asTyped(W);
  const known = says?.known ?? (() => undefined), both: Told[] = [];
  // Everything that is done with what a page sent. The rest depends on how large the wedding is, and that has its own limits.
  const sent = within(MOST, () => {
    const here = merged ? ready(W, steps, known) : W;
    // Also when nobody was in between: an open page from the release before takes a whole list away, and doesn't know that somebody else has put something in it.
    const l = listed(here, merged ? meeting(was, steps, known) : steps, known);
    const given = merged ? peopled(stepped(here, onto(here, l, known))) : stepped(W, l);
    if (!merged && alike(given, was)) return W;
    refuse("shape", faults(given, true), () => faults(was, true));
    return merged ? nothingLost(was, given, l, known, both) : given;
  });
  if (sent === W) return W;
  told.push(...both.map((x) => ({ ...x, both: true as const })));
  if (merged && alike(sent, was)) return W;
  const own = newest(sent);
  const is = remembered(own, W);
  if (!merged) refuse("ids", strangers(is, W), () => []);
  let N: Wedding | null = null;
  try {
    N = settle(is);
  } catch (error) {
    // Its sums can't even be done. Two changes that don't go together can come to that, one alone can't.
    if (!merged) throw error;
  }
  if (!N || ((merged || own !== sent) && wrong(N).length)) N = mended(is, was);
  refuse("rules", wrong(N), () => wrong(W));
  // One of them can mean somebody the other has let go of. Then only what is new in it has to be theirs.
  if (merged) refuse("ids", strangers(N, W, true), () => []);
  refuse("shape", faults(N), () => faults(W));
  return N;
}

/** What the columns can hold. The largest sum any of them can come to is far above every wedding, and `more` has room for far more than one ever says. */
function fits(rows: WeddingRows): boolean {
  const cents = [...rows.costs, ...rows.payments, ...rows.quotes].every((r) => r.amountCents <= 1e11) && rows.sources.every((r) => r.promisedCents <= 1e11 && r.arrivedCents <= 1e11);
  const more = [rows.households, rows.guests, rows.costs, rows.payments, rows.quotes, rows.sources, rows.tables].flat().every((r) => (r.more?.length ?? 0) <= 200_000);
  // The last two as the checks of the table have them, and far more links than anybody ever gives to people.
  return cents && more && (rows.settings?.more?.length ?? 0) <= 2_000_000 && (rows.run?.more?.length ?? 0) <= 600_000 && (rows.run?.live?.length ?? 0) <= 40_000 && rows.runLinks.length <= 500;
}

type Linked = Readonly<{ links: Record<string, string>; opened: Record<string, number | null> }>;
/** Every link that can be shown, by its household, and those to the run sheet with when they were last opened. "" is one that the couple turned off. */
const linksOf = (rows: WeddingRows, c: RowContext): Linked => ({
  links: { ...Object.fromEntries(rows.households.filter((r) => r.replyLinkOffAt !== null && r.replyTokenHash === null).map((r) => [r.id, ""])), ...keptLinks(rows.households), ...keptRunLinks(rows, c) },
  opened: openedIn(rows, c),
});

const hasOf = (rows: WeddingRows): ToolsHas => lastSaves(rows.settings?.recentSaves).all();

type Kept = Readonly<{ rev: number; W?: Wedding; has?: ToolsHas; did?: ToolsDid[]; day?: string }> & Partial<Linked>;
/** The presses up to this one were here already, and the others have to come by themselves. */
type Part = Readonly<{ part: number }>;

async function keep(tx: Parameters<typeof writeStoredWith>[0], stored: Stored, actor: string, sent: Sent, says: PageSays, rev: number, now: number, day: unknown): Promise<Kept | Part> {
  const W = toWedding(stored.rows, stored.context);
  const today = projectSum(stored.context);
  const saves = lastSaves(stored.rows.settings?.recentSaves);
  const told: Did[] = [];
  const everything = (N: Wedding, rows: WeddingRows): Omit<Kept, "rev"> =>
    ({ W: N, has: { ...saves.all(), ...(sent.mark !== null && { [sent.mark.slice(0, 13)]: Math.max(says.nr, saves.of(sent.mark)?.nr ?? 0) }) }, did: toldTo(actor, rev, [...stored.done, ...doneBy(actor, stored.rev + 1, now, told)], stored.context), day: linksWanted(rows.households) ? LINKS_TO_COME : today, ...linksOf(rows, stored.context) });
  const turned = typeof day === "string" && day !== today;
  const differs = (N: Wedding) => (sent.sum !== null && sumOf(N) !== sent.sum) || (says.run !== null && runSumOf(N) !== says.run);
  const had = sent.mark === null ? null : saves.of(sent.mark);
  if (had && had.nr >= says.nr) {
    // All of it has been here. Its answer was lost, or another window has sent it as well. It counts once.
    const kept = linksOf(stored.rows, stored.context);
    return { rev: stored.rev, ...(Object.keys(kept.links).length && kept), ...((turned || (sent.sum === null ? had.rev !== rev + 1 || had.rev !== stored.rev : differs(W))) && everything(W, stored.rows)) };
  }
  // Another window of theirs has sent some of it. The steps are for all of it together, and only the page knows which are the others.
  if (had && had.nr >= says.from) return { part: had.nr };
  // It stands on something that is still on its way.
  if (says.after && !((saves.of(says.after[0])?.nr ?? 0) >= says.after[1])) return { part: says.from - 1 };

  const merged = stored.rev !== rev;
  const stayed = new Set<string>();
  const newest = newestAnswers(stored, W, says.pressed, stayed);
  let answered = false;
  const N = changedWedding(W, sent.steps, merged, says, (is) => { const now = newest(is); answered ||= now !== is; return now; }, told);
  // An answer that didn't count, because a newer one was here, is nothing to tell.
  const counted = says.did.filter((d) => d.part !== "guests" || d.at === null || !stayed.has(d.at));
  // Which sums they typed goes along with the last thing they pressed. What nobody pressed is told to both of them, so not with that.
  const at = says.typed.length ? counted.findLastIndex((d) => !d.both) : -1;
  const did = counted.map((d, i) => (i === at ? { ...d, typed: says.typed } : d));
  const next = N === W && stored.rows.settings ? stored.rows : toRows(N, stored.rows, stored.context, { at: now, by: actor });
  const other = (N: Wedding) => merged || turned || differs(N);
  // What was done and taken back again is written down all the same: another window may still send only the first half of it.
  if (sent.mark === null && sameRows(stored.rows, next)) return { rev: stored.rev, ...(other(W) && everything(W, stored.rows)) };
  const { rows: households, links: replies } = firstLinks(next.households, stored.rows.households, now);
  const { rows, links: sheets } = firstRunLinks(households === next.households ? next : { ...next, households }, stored.rows, stored.context, now);
  const links = { ...replies, ...sheets };
  if (!fits(rows)) throw new GuestListError("limit", REFUSED);

  // What is read out of these rows is the wedding from now on. Should it ever be another one than the page has, the page gets it.
  const back = toWedding(rows, stored.context);
  if (sumOf(back) !== sumOf(N) || runSumOf(back) !== runSumOf(N)) opLog("error", "wedding_tools", "The rows say something else than what was saved", {});
  const is = await writeStoredWith(tx, stored, rows, actor, { now, recentSaves: sent.mark === null ? undefined : saves.with(sent.mark, says.nr, stored.rev + 1), done: doneBy(actor, stored.rev + 1, now, [...did, ...told]) });
  if (!other(back)) return { rev: is, ...(Object.keys(links).length && { links }), ...(Object.keys(sheets).length && { opened: openedIn(rows, stored.context) }) };
  if (!merged && !turned && !answered) opLog("warn", "wedding_tools", "A page had another wedding than its rows", {});
  const all = everything(back, rows);
  return { rev: is, ...all, links: { ...all.links, ...links } };
}

const seconds = (): number => Math.floor(Date.now() / 1000);

/** Changes a page made since `rev`: all of them, or none. The caller has signed the person in. Whether they may is proved here. */
export async function saveWith(database: Pick<ToolsDatabase, "transaction">, actor: string, projectId: string, steps: unknown, rev: unknown, now = seconds(), day: unknown = null): Promise<SaveResult> {
  const sent = Number.isInteger(rev) ? stepsOf(steps) : null;
  if (!sent) return { ok: false, why: "refused", message: REFUSED };
  const says = pageSays(steps, now);
  const done = await provenWrite(database, actor, projectId, (ws, tx) => readStoredWith(tx, ws, actor, now), async (_ws, tx, stored) => {
    if (!stored) throw new GuestListError("not-found", LOOK);
    try {
      return await keep(tx, stored, actor, sent, says, rev as number, now, day);
    } catch (error) {
      if (error instanceof GuestListError || isAway(error)) throw error;
      // It would go wrong in the same way each time they try, and everything after it would wait for good.
      opLog("error", "wedding_tools", "A change could not be worked out", { failureKind: error instanceof Error ? error.name : "unknown" });
      throw new GuestListError("invalid", REFUSED);
    }
  });
  if (!done.ok) return unsaved(done);
  if ("part" in done.value) return { ok: false, why: "part", nr: done.value.part };
  const { rev: is, W, has, did, day: today, links, opened } = done.value;
  return { ok: true, rev: is, ...(W && { W: docOf(W), has, day: today, ...(did?.length && { did }) }), ...(links && { links }), ...(opened && { opened }) };
}

/** A page that has this for its day has some links still to come. No day is it, so with its next look it gets everything. */
const LINKS_TO_COME = "";
/** So long until the links are tried once more. Whoever else is writing is done by then. */
const SHORTLY = 300;

/**
 * A link for every household that has none: once for a wedding from before, and
 * never again. `later`: that couldn't be written now. Then the wedding is there
 * all the same, and the page asks again.
 */
async function allLinks(database: Pick<ToolsDatabase, "transaction">, actor: string, id: string, now: number): Promise<Readonly<{ stored?: Stored; links?: Record<string, string>; later: boolean }>> {
  const write = () => provenWrite(database, actor, id, (ws, tx) => readStoredWith(tx, ws, actor, now), async (_ws, tx, is) => {
    if (!is) return null;
    const linked = withLinks(is.rows.households, now);
    if (linked.fresh.length) await writeHouseholdsWith(tx, is.rows.households, linked.rows);
    return { stored: { ...is, rows: { ...is.rows, households: linked.rows } }, links: linked.links };
  });
  let made = await write();
  if (!made.ok && made.reason === "unavailable") {
    await new Promise((done) => setTimeout(done, SHORTLY));
    made = await write();
  }
  return made.ok ? { ...made.value, later: false } : { later: made.reason === "unavailable" };
}

/** What is newer than `rev`, or null. Also null for somebody who may not see it: a page that is open learns that from its next save. */
export async function pullWith(database: Pick<ToolsDatabase, "select" | "batch" | "transaction">, actor: string, projectId: string, rev: unknown, now = seconds(), day: unknown = null): Promise<PullResult> {
  const id = parseProjectId(projectId);
  if (id === null || !Number.isInteger(rev)) return null;
  const [grant, at] = await Promise.all([proveProjectCapability(actor, id, "open", "defer", database as never), readLatest(database, id, actor, now)]);
  if (!grant.ok || !at || (at.rev === rev && (typeof day !== "string" || day === at.day))) return null;
  const first = await readStored(database, id, actor, now);
  if (!first?.isWedding) return null;
  const edit = grant.capabilities.editWedding;
  const { stored = first, links, later } = edit && day === LINKS_TO_COME && linksWanted(first.rows.households) ? await allLinks(database, actor, id, now) : { later: false };
  if (later && stored.rev === rev) return null;
  const did = toldTo(actor, rev as number, stored.done, stored.context), kept = linksOf(stored.rows, stored.context);
  return { W: docOf(toWedding(stored.rows, stored.context)), rev: stored.rev, has: hasOf(stored.rows), ...(did.length && { did }), day: later ? LINKS_TO_COME : projectSum(stored.context), ...(edit && { ...kept, links: { ...kept.links, ...links } }) };
}

/** Whether they can change it, and if not, why. More than one can hold, and then it is the first of these. That it is completed is never the reason: that is only about its tasks. */
export function canOf({ capabilities, archived }: Pick<ProjectGrant, "capabilities" | "archived">, deleting: boolean): ToolsCan {
  if (capabilities.editWedding && !deleting) return { edit: true };
  if (deleting) return { edit: false, why: "deleting" };
  if (archived) return { edit: false, why: "archived" };
  return { edit: false, why: "look" };
}

/** Why a page that was open already can't change anything any more. Null when it can, and for a stranger: nothing says whether there is such a wedding. */
export async function whyNot(database: Pick<ToolsDatabase, "select">, actor: string, projectId: string): Promise<ToolsCan | null> {
  const id = parseProjectId(projectId);
  if (id === null) return null;
  const [grant, going] = await Promise.all([
    proveProjectCapability(actor, id, "open", "defer", database as never),
    projectsBeingDeleted(database as never, [id]),
  ]);
  const can = grant.ok ? canOf(grant, going.has(id)) : null;
  return can?.edit ? null : can;
}

/** The wedding a page opens with, or null when this person may not see it or it is no wedding. One that is being deleted can still be looked at. */
export async function openWith(database: Pick<ToolsDatabase, "select" | "batch" | "transaction">, actor: string, projectId: string, now = seconds()): Promise<ToolsFirst | null> {
  const id = parseProjectId(projectId);
  if (id === null) return null;
  const [grant, first, going] = await Promise.all([proveProjectCapability(actor, id, "open", "defer", database as never), readStored(database, id, actor, now), projectsBeingDeleted(database as never, [id])]);
  if (!grant.ok || !first?.isWedding) return null;
  const can = canOf(grant, going.has(id)), { edit } = can;
  const { stored = first, links, later } = edit && linksWanted(first.rows.households) ? await allLinks(database, actor, id, now) : { later: false };
  const kept: Linked = edit ? linksOf(stored.rows, stored.context) : { links: {}, opened: {} };
  return {
    W: docOf(toWedding(stored.rows, stored.context)), rev: stored.rev, has: hasOf(stored.rows), day: later ? LINKS_TO_COME : projectSum(stored.context), name: stored.name ?? "", me: placeOf(stored.context, actor), can,
    links: { ...kept.links, ...links }, opened: kept.opened,
  };
}
