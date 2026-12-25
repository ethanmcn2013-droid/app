import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, test } from "node:test";
import { eq } from "drizzle-orm";
import { longDate } from "@/lib/projects/completion-metrics";
import type { ToolsFirst } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { projectDriveOperations, weddingHouseholds, workspaces } from "../../db/schema";
import { generateShareSecret, hashShareToken } from "../../share-token";
import type { Instead } from "./net.testkit";

/**
 * `wedding-tools/core/net.js` as it is in the app: the tools' own code in
 * several windows, for two people, on the real server with a database in a
 * file. The clock only goes as fast as the test, and the network loses things.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/net.test.ts
 */

let kit: typeof import("./stored.testkit");
let net: typeof import("./net.testkit");
let rules: typeof import("./rules");
let walk: typeof import("./walk.testkit");
let answer: typeof import("./answer");
before(async () => {
  [kit, net, rules, walk, answer] = await Promise.all([import("./stored.testkit"), import("./net.testkit"), import("./rules"), import("./walk.testkit"), import("./answer")]);
});

const [LATE, OFF, OUT, DONE] = ["Not saved yet. Still trying.", "Not saved yet. It will be as soon as you are back online.", "Not saved yet. Sign in again to save it.", "Everything is saved now."];

test("two people press at the same time while the network loses, doubles and delays: both screens and the rows are the same in the end", async () => {
  let presses = 0;
  for (const [i, name] of walk.SAMPLES.entries()) {
    const { w, is } = await net.start(300 + i, name);
    const pages = [await w.open("mara"), await w.open("finn")];
    w.weather = i % 3 ? net.STORM : net.CALM;
    for (let n = 0; n < 14; n++) {
      const p = pages[w.R() < 0.5 ? 0 : 1]!;
      if (w.R() < 0.15) p.G.Store.undo();
      else if (await w.presses(p)) presses++;
      await w.run(w.R() < 0.5 ? 300 * w.R() : 4000 * w.R());
    }
    w.weather = net.CALM;
    await w.run(90_000);
    net.same([["the rows", await is()], ...pages.map((p) => [p.who, p.CORE.core.still] as const)], pages, w.nos, name);
    for (const p of pages) p.close(true);
  }
  assert.ok(presses > 40, String(presses));
});

test("a page that opened while the links couldn't be written has them a moment later", async () => {
  const { db, w, families, now } = await net.start(77);
  const busy = new Proxy(db, { get: (of, key) => (key === "transaction" ? () => Promise.reject(new Error("SQLITE_BUSY: database is locked")) : Reflect.get(of, key, of)) });
  const first = await (await import("./save")).openWith(busy, "mara", kit.ONE, now);
  assert.deepEqual(first!.links, {});
  const page = await w.open("mara", new Map(), structuredClone(first));
  await w.run(5000);
  assert.deepEqual(Object.keys((page.CORE.core as unknown as { links: object }).links).sort(), [...families].sort());
  const asked = w.asked.length;
  await w.run(300_000);
  assert.ok(w.asked.slice(asked).every(({ ask }) => ask.day), "and it doesn't go on asking for them");
});

test("what isn't saved yet goes out when the page is closed, also behind a save that is on its way", async () => {
  let behind = 0;
  for (let i = 0; i < 12; i++) {
    const { w, is, families: [f, g] } = await net.start(20 + i);
    const disk = new Map<string, string>(), a = await w.open("mara", disk);
    net.write(a, f!, "one"); await w.run(410 + 10 * i);
    net.write(a, g!, "two"); await w.run(5);
    a.close();
    await w.run(3000);
    const there = net.noteOf(await is(), g!) === "two";
    if (there) behind++;
    assert.equal(net.noteOf(await is(), f!), "one");
    // It must not overtake the first. When it would have, it waits here for the next time.
    const again = await w.open("mara", disk);
    await w.run(2000);
    assert.deepEqual([net.noteOf(await is(), g!), net.noteOf(again.CORE.core.W, g!), w.nos], ["two", "two", []]);
    again.close(true);
  }
  assert.ok(behind > 6, `${behind} of 12`);
});

test("a save that is too big to outlive the page isn't sent that way", async () => {
  const { w, is, families } = await net.start(33);
  const a = await w.open("mara");
  for (const f of families.slice(0, 30)) net.write(a, f, "x".repeat(600));
  a.close();
  const [big] = w.asked.filter((x) => x.ask.steps);
  assert.deepEqual([big!.keepalive, big!.size > 20_000], [false, true]);
  await w.run(1000);
  assert.equal(net.noteOf(await is(), families[0]!)?.length, 600);
});

test("after three seconds it says that something isn't saved, and why: broken, offline, or signed out", async () => {
  const { w, is, families } = await net.start(40);
  const a = await w.open("mara");
  let says: Instead = null;
  w.instead = () => says;
  const press = async (text: string, ms: number) => { a.told.length = 0; net.write(a, families[0]!, text); await w.run(ms); return [...a.told]; };

  assert.deepEqual(await press("one", 5000), [], "all is well");
  says = "broken";
  assert.deepEqual(await press("two", 2900), []);
  await w.run(200);
  assert.deepEqual([a.told, a.CORE.core.saved], [[LATE], false]);
  await w.run(60_000);
  assert.deepEqual(a.told, [LATE], "and says it once");
  says = null;
  await w.run(61_000);
  assert.deepEqual([a.told, a.CORE.core.saved, net.noteOf(await is(), families[0]!)], [[LATE, DONE], true, "two"]);

  // Offline for ten minutes, so the next try is a minute away. Back again it goes out at once.
  w.offline = true;
  assert.deepEqual(await press("three", 600_000), [OFF]);
  w.offline = false;
  await w.run(1000);
  assert.deepEqual([a.told, net.noteOf(await is(), families[0]!)], [[OFF, DONE], "three"]);

  // A laptop that wakes up is sent to the sign-in page once, and that proves nothing.
  let times = 1;
  w.instead = () => (times-- > 0 ? "sign in" : null);
  assert.deepEqual(await press("four", 6000), []);
  assert.equal(net.noteOf(await is(), families[0]!), "four");
  times = 1e9;
  assert.deepEqual(await press("five", 10_000), [OUT]);
  times = 0;
  await w.run(61_000);
  assert.deepEqual([a.told, net.noteOf(await is(), families[0]!)], [[OUT, DONE], "five"]);
});

test("when one of several presses can't be saved, only that one is taken back, with a sentence", async () => {
  const { w, is, families: [f, h] } = await net.start(41);
  const a = await w.open("mara");
  const put = (a.CORE.core as unknown as { put(part: string, next: Wedding, how: object): unknown }).put;
  const cost = a.CORE.core.W.money.costs[0]!.id, noteIn = (W: Wedding) => W.money.costs.find((x) => x.id === cost)!.note, was = noteIn(a.CORE.core.W);
  net.write(a, f!, "one");
  const W = a.CORE.core.W;
  // No screen lets anybody do this, and the server doesn't believe the screen.
  assert.ok(put("money", { ...W, money: { ...W.money, costs: W.money.costs.map((x) => (x.id === cost ? { ...x, note: "x".repeat(20_100) } : x)) } }, { text: "A very long note." }));
  net.write(a, h!, "three");
  await w.run(5000);
  const rows = await is();
  assert.deepEqual([net.noteOf(rows, f!), noteIn(rows), net.noteOf(rows, h!)], ["one", was, "three"]);
  assert.deepEqual([noteIn(a.CORE.core.W), a.told], [was, ["That couldn’t be saved, so it is as it was before."]]);
  assert.deepEqual(rules.diff(net.bare(rows), net.bare(a.CORE.core.still)), []);
});

/** What stands beside Undo for as long as nothing can be changed, and where it leads. */
type Shut = { shut(): { text: string; way?: string; then?: string }[]; core: { ways: { reopen?: string }; on(f: (why: { refused?: boolean }) => void): void } };
const shutOf = (p: { CORE: unknown }) => (p.CORE as Shut).shut().map((x) => `${x.way ? `[${x.text}](${x.way})` : x.text}${x.then ?? ""}`).join(" ");

test("when nothing can be changed the page says why from the first moment; that the wedding is completed is no reason", async () => {
  const { db, now, w, is, families: [f] } = await net.start(43), at = new Date((now - 5 * 86_400) * 1000), BOARD = "/mara-and-finn/tasks";
  const set = (values: Partial<typeof workspaces.$inferInsert>) => db.update(workspaces).set(values).where(eq(workspaces.id, kit.ONE));
  const says = async (who: string, first: ToolsFirst | null = null) => { const p = await w.open(who, new Map(), first); (p.CORE as unknown as Shut).core.ways.reopen = BOARD; const said = shutOf(p); await w.run(100); assert.deepEqual(p.told, []); p.close(true); return said; };
  assert.equal(await says("mara"), "");
  const early = await w.open("finn");
  await set({ completedAt: at });
  assert.deepEqual([await says("mara"), await says("finn")], ["", ""]);
  net.write(early, f!, "Written after that"); await w.run(3000);
  assert.deepEqual([net.noteOf(await is(), f!), early.told], ["Written after that", []], "and a page that was open already goes on");
  await set({ archivedAt: at });
  assert.equal(await says("mara"), "Archived. It can only be looked at.");
  await set({ archivedAt: null });
  const mara = await w.open("mara"), told = (can: ToolsFirst["can"]) => says("mara", { ...mara.first, can });
  assert.equal(await told({ edit: false, why: "look" }), "You can look at this wedding, not change it.");
  // The server of the release before says this, with the day the board has, and the way out for whoever can take it.
  const done = { edit: false, why: "completed", on: at.toISOString() } as const;
  assert.equal(await told({ ...done, reopen: true }), `Completed ${longDate(at.toISOString())}. [Reopen it](${BOARD}) to change anything.`);
  assert.equal(await told({ ...done, reopen: false }), `Completed ${longDate(at.toISOString())}. It can only be looked at.`);
  await db.insert(projectDriveOperations).values({ id: "op-3", workspaceId: kit.ONE, operationKind: "project_delete", status: "pending", dedupeKey: "c".repeat(64) });
  assert.equal(await says("mara"), "This wedding is being deleted. It can only be looked at.");
});

test("a wedding they may only look at: nothing can be changed, and a press says nothing that isn't there already", async () => {
  const { db, now, w, is, families: [f, g] } = await net.start(42);
  const [open, seen] = [await w.open("mara"), await w.open("finn")];
  await db.update(workspaces).set({ archivedAt: new Date(now * 1000) }).where(eq(workspaces.id, kit.ONE));
  // The page was open before that. What was pressed is taken back.
  const was = net.noteOf(await is(), f!);
  net.write(open, f!, "one"); await w.run(3000);
  assert.deepEqual([net.noteOf(open.CORE.core.W, f!), net.noteOf(await is(), f!), open.told], [was, was, ["That wasn’t saved."]]);
  assert.equal(shutOf(open), "Archived. It can only be looked at.");
  // And a page that is opened now knows it from the start.
  const later = await w.open("mara");
  let refused = 0;
  (later.CORE as unknown as Shut).core.on((why) => { if (why.refused) refused++; });
  for (const text of ["two", "three"]) { later.wake("guests"); assert.equal(later.G.Store.change("editHousehold", g, { ours: text }), null); await w.run(100); }
  assert.deepEqual([later.told, refused, net.noteOf(later.CORE.core.W, g!)], [[], 2, net.noteOf(await is(), g!)], "each press is told, so that the words can answer it");
  assert.deepEqual([shutOf(later), seen.told, shutOf(seen)], ["Archived. It can only be looked at.", [], ""]);
});

test("Undo takes back what was done here, and never what the other one did", async () => {
  let looked = 0;
  for (let i = 0; i < 4; i++) {
    const { w } = await net.start(500 + i, walk.SAMPLES[i]);
    const pages = [await w.open("mara"), await w.open("finn")], done = new Map<string, number>();
    for (const p of pages) { const core = p.CORE.core as unknown as { put(...a: unknown[]): { when: number; text: string } | null }, put = core.put; core.put = (...a) => { const s = put(...a); if (s) done.set(`${s.when} ${s.text}`, w.time); return s; }; }
    for (let n = 0; n < 16; n++) {
      const p = pages[w.R() < 0.5 ? 0 : 1]!, core = p.CORE.core, step = core.back.filter((h) => !h.quiet).at(-1);
      if (w.R() < 0.3 && step) {
        const since = done.get(`${step.when} ${step.text}`) ?? 0, was = rules.asTyped(core.still);
        p.G.Store.undo();
        const is = rules.asTyped(core.still);
        for (const { D } of p.theirs.filter((t) => t.at > since)) for (const [path] of D) {
          // A field of something that is still there. Chairs and what is counted out of others follow from more than one press.
          if (path[0] === "room" || path.some((k) => typeof k === "string" && /^[-+=#>]$/.test(k)) || /came|answers|told|off/.test(path.slice(1, 5).join(" "))) continue;
          const [before1, after1] = [at(was, path), at(is, path)];
          if (at(is, path.slice(0, -1)) === undefined) continue;
          looked++;
          if (typeof before1 !== "object" || before1 === null) assert.deepEqual(after1, before1, `undo of "${step.text}" changed ${path.join(" ")}`);
          else assert.ok(after1, `undo of "${step.text}" took away ${path.join(" ")}`);
        }
      } else await w.presses(p);
      await w.run(w.R() < 0.5 ? 1500 * w.R() : 6000 * w.R());
    }
    for (const p of pages) p.close(true);
  }
  assert.ok(looked > 4, String(looked));
});
const at = (W: unknown, path: readonly (string | number)[]): unknown => path.reduce<unknown>((x, k) => (Array.isArray(x) ? (typeof k === "number" ? x[k] : x.find((y) => y?.id === k)) : (x as Record<string, unknown> | undefined)?.[k]), W);

test("a page they go back to is as old as it was then, and has everything a moment later", async () => {
  const { w, is, families: [f, g] } = await net.start(43);
  const disk = new Map<string, string>(), a = await w.open("mara", disk), old: ToolsFirst = a.first, finn = await w.open("finn");
  net.write(a, f!, "one"); await w.run(2500);
  net.write(finn, g!, "his"); await w.run(2500);
  a.close(); await w.run(1000);
  const again = await w.open("mara", disk, old);
  assert.equal(net.noteOf(again.CORE.core.W, f!), "one", "what was done here is there at once");
  await w.run(1000);
  net.same([["the rows", await is()], ["mara", again.CORE.core.still]], [again], w.nos, "and what he did a second later");
  assert.deepEqual([again.told, again.CORE.core.back.length], [[], 1]);
});

test("a guest answers by their link: the open page says who it was, and Undo never takes it back", async () => {
  const { db, w, families: [f] } = await net.start(44);
  const a = await w.open("mara"), heard: { kind: string; op?: string; part?: string | null; text: string | null }[] = [];
  (a.CORE.core as unknown as { on(f: (why: (typeof heard)[number]) => void): void }).on((why) => { if (why.kind === "other") heard.push(why); });
  const h = a.CORE.core.W.people.households.find((x) => x.sent && x.id !== f && x.people.every((p) => !p.reply))!, secret = generateShareSecret();
  await db.update(weddingHouseholds).set({ replyTokenHash: hashShareToken(secret) }).where(eq(weddingHouseholds.id, h.id));
  net.write(a, f!, "one"); await w.run(3000);
  assert.ok((await answer.answerByLink(db, secret, () => ({ say: { answers: { [h.people[0]!.id]: "yes" } }, value: null }))).ok);
  await w.run(25_000);
  assert.deepEqual(heard.map((x) => [x.part, x.op]), [["guests", "send"]]);
  assert.match(heard[0]!.text!, new RegExp(h.people[0]!.first!));
  a.G.Store.undo(); await w.run(3000);
  assert.equal(a.CORE.core.W.people.households.find((x) => x.id === h.id)!.people[0]!.reply, "yes");
});

test("a family's link is turned off, and made anew: what was pressed before goes first, the other page hears of it, and nothing pressed meanwhile is lost", async () => {
  const had = [process.env.PROVIDER_TOKEN_KEY, process.env.PROVIDER_TOKEN_KEY_VERSION];
  const set = ([key, version]: readonly (string | undefined)[]) => { for (const [k, v] of [["PROVIDER_TOKEN_KEY", key], ["PROVIDER_TOKEN_KEY_VERSION", version]] as const) if (v === undefined) delete process.env[k]; else process.env[k] = v; };
  set([randomBytes(32).toString("base64"), "1"]);
  try {
    const links = await import("./links");
    const { db, w, is, families } = await net.start(47), [f, g] = [families[0]!, families[1]!];
    const pages = [await w.open("mara"), await w.open("finn")], [a, finn] = [pages[0]!, pages[1]!];
    const core = (p: typeof a) => p.CORE.core as unknown as { links: Record<string, string>; net: { link(id: string, what: "off" | "new"): Promise<boolean> } };
    const whose = async (address: string) => (await links.findLinkWith(db, address.split("/").at(-1)!))?.householdId ?? null;
    const press = (what: "off" | "new") => { const to: { done: boolean | null } = { done: null }; void core(a).net.link(f, what).then((x) => { to.done = x; }); return to; };
    await w.run(1000);
    const first = core(a).links[f]!;
    assert.equal(await whose(first), f);

    net.write(a, f, "just before");
    const off = press("off");
    await w.run(3000);
    assert.deepEqual([off.done, core(a).links[f], await whose(first), net.noteOf(await is(), f)], [true, "", null, "just before"]);
    await w.run(21_000);
    assert.equal(core(finn).links[f], "");

    net.write(finn, g, "meanwhile");
    const anew = press("new");
    net.write(a, f, "right after");
    await w.run(25_000);
    const second = core(a).links[f]!;
    assert.deepEqual([anew.done, second !== first, await whose(second), core(finn).links[f]], [true, true, f, second]);

    // Without a connection it isn't done, and the page says so.
    w.offline = true;
    const none = press("off");
    await w.run(20_000);
    assert.deepEqual([none.done, core(a).links[f]], [false, second]);
    w.offline = false;
    await w.run(25_000);
    const W = await is();
    assert.deepEqual([net.noteOf(W, f), net.noteOf(W, g), await whose(second)], ["right after", "meanwhile", f]);
    net.same([["the rows", W], ...pages.map((p) => [p.who, p.CORE.core.W] as const)], pages, w.nos, "links");
  } finally {
    set(had);
  }
});

test("what the other one does is seen within twenty seconds, and within four while both of them are at it", async () => {
  const { w, families } = await net.start(45);
  const [a, finn] = [await w.open("mara"), await w.open("finn")];
  const wait = async (text: string, most: number) => { net.write(finn, families[0]!, text); for (let ms = 0; ms < most; ms += 250) { await w.run(250); if (net.noteOf(a.CORE.core.W, families[0]!) === text) return; } assert.fail(`${text} wasn't there after ${most} ms`); };
  await w.run(7000);
  await wait("one", 21_500);
  for (const text of ["two", "three", "four"]) { await w.run(3000); await wait(text, 5500); }
  a.page.doc.hidden = true;
  const n = w.asked.length;
  await w.run(180_000);
  assert.ok(w.asked.slice(n).every((x) => x.page !== 0), "nobody looks while the page isn't seen");
});

test("the tools are closed and the app goes on: what is on its way still gets there, and it says whether there is anything new", async () => {
  const { w, is, families: [f] } = await net.start(46);
  const a = await w.open("mara"), b = await w.open("finn");
  await w.run(1000);
  let said: boolean | null = null;
  void b.CORE.core.net!.left().then((x) => { said = x; });
  await w.run(100);
  assert.equal(said, false, "nothing was done");
  net.write(a, f!, "one");
  void a.CORE.core.net!.left().then((x) => { said = x; });
  assert.equal(said, false);
  await w.run(1000);
  assert.deepEqual([said, net.noteOf(await is(), f!)], [true, "one"]);
});

test("before somebody logs out they are told whether everything is saved", async () => {
  const { w, families: [f] } = await net.start(47);
  const a = await w.open("mara"), ask = async () => { let said: boolean | null = null; void a.CORE.core.net!.all(4000).then((x) => { said = x; }); await w.run(5000); return said; };
  net.write(a, f!, "one");
  assert.equal(await ask(), true);
  w.offline = true;
  net.write(a, f!, "two");
  assert.equal(await ask(), false);
});
