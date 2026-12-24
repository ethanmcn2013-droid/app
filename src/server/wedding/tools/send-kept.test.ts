import assert from "node:assert/strict";
import { before, test } from "node:test";
import { sendKept } from "@/lib/wedding/tools/send-kept";
import type { Page } from "./net.testkit";
import type { ToolsDatabase } from "./stored";

/**
 * Logging out on a page without the tools, while something that was pressed in
 * them is still only in this browser: it goes to the server first.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/send-kept.test.ts
 */

let kit: typeof import("./stored.testkit");
let net: typeof import("./net.testkit");
let http: typeof import("./http");
let rules: typeof import("./rules");
before(async () => { [kit, net, http, rules] = await Promise.all([import("./stored.testkit"), import("./net.testkit"), import("./http"), import("./rules")]); });

const BEGINS = "signal-wedding-tools:";
const NAME = `${BEGINS}0a1b2c:signal-wedding-1`;
/** What the browser kept of a window that is closed, under the names the app gives it. */
const storeOf = (p: Page, more: Record<string, string> = {}): Storage => {
  const m = new Map([...[...p.disk].map(([k, v]) => [`${BEGINS}0a1b2c:${k}`, v] as const), ...Object.entries(more)]);
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear() };
};
const costOf = (p: Page, name: string) => p.CORE.core.W.money.costs.find((c) => c.name === name)!.id;
/** The way to the server from any page of the app. `fails`: so many go nowhere first. */
const way = (db: ToolsDatabase, who: string, now: number, fails = 0) => {
  const bodies: { rev: number; steps: unknown[] }[] = [];
  const send = (async (_at: unknown, { body }: { body: string }) => {
    if (fails-- > 0) throw new TypeError("Failed to fetch");
    bodies.push(JSON.parse(body));
    return http.answerTools(net.asPage(body), { database: db, who: async () => who, demo: false, now });
  }) as unknown as typeof fetch;
  return { send, bodies };
};

test("what was pressed without a connection goes out from another page, and it is the wedding they had before them", async () => {
  for (let seed = 1; seed <= 8; seed++) {
    const { db, now, w, is } = await net.start(seed, (["mara", "late", "changed", "building"] as const)[seed % 4]);
    const mara = await w.open("mara");
    await w.run(1000);
    w.offline = true;
    let n = 0;
    while (n < 14) { if ((await w.presses(mara)) !== null) n++; await w.run(700); }
    mara.close();
    const store = storeOf(mara), { send, bodies } = way(db, "mara", now);
    assert.equal(await sendKept(BEGINS, 4000, store, send), true, `${seed}`);
    assert.ok(bodies.length > 5);
    assert.deepEqual([rules.diff(net.bare(mara.CORE.core.W) as never, net.bare(await is()) as never), store.getItem(NAME)], [[], null], `${seed}`);
  }
});

test("it goes on top of what the other one has done since, and the tools would have made the same of it", async () => {
  for (let seed = 21; seed <= 26; seed++) {
    const ends = [];
    for (const tools of [false, true]) {
      const { db, now, w, is, families } = await net.start(seed);
      const [mara, finn] = [await w.open("mara"), await w.open("finn")];
      await w.run(1000);
      w.offline = true;
      net.write(mara, families[1]!, "written in a tunnel");
      mara.wake("money");
      assert.ok(mara.M.Store.change("price", costOf(mara, "Photography"), 123_400));
      mara.close();
      w.offline = false;
      net.write(finn, families[2]!, "written at home");
      finn.wake("money");
      assert.ok(finn.M.Store.change("price", costOf(finn, "Flowers"), 432_100));
      await w.run(9000);
      if (tools) { await w.open("mara", mara.disk); await w.run(9000); } else assert.equal(await sendKept(BEGINS, 4000, storeOf(mara), way(db, "mara", now).send), true);
      const W = await is();
      assert.deepEqual([net.noteOf(W, families[1]!), net.noteOf(W, families[2]!), rules.wrong(W)], ["written in a tunnel", "written at home", []]);
      // The ids are new in each of the two worlds, and everything else is the same.
      ends.push(JSON.stringify(net.bare(W)).replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "id"));
    }
    assert.equal(ends[0], ends[1], `${seed}`);
  }
});

test("a press that was on the server already counts once", async () => {
  const { db, now, w, is, families } = await net.start(31);
  const mara = await w.open("mara");
  await w.run(1000);
  w.weather = { lost: 0, mute: 100, twice: 0, slow: 0 }; // it arrives, and nobody hears of it
  net.write(mara, families[1]!, "said once");
  await w.run(1000);
  net.write(mara, families[2]!, "and once more");
  mara.close(true);
  await w.run(1000);
  const rev = await kit.revisionOf(db, kit.ONE);
  assert.equal(net.noteOf(await is(), families[1]!), "said once");
  const store = storeOf(mara);
  assert.equal(await sendKept(BEGINS, 4000, store, way(db, "mara", now).send), true);
  assert.deepEqual([net.noteOf(await is(), families[2]!), await kit.revisionOf(db, kit.ONE)], ["and once more", rev + 1]);
});

test("without a connection it says so, and everything is still there; a moment later it is saved", async () => {
  const { db, now, w, is, families } = await net.start(41);
  const mara = await w.open("mara");
  await w.run(1000);
  w.offline = true;
  net.write(mara, families[1]!, "not lost");
  mara.close();
  await w.run(100);
  const store = storeOf(mara), kept = store.getItem(NAME);
  assert.equal(await sendKept(BEGINS, 60, store, way(db, "mara", now, 99).send), false);
  assert.deepEqual([store.getItem(NAME), net.noteOf(await is(), families[1]!) === "not lost"], [kept, false]);
  assert.equal(await sendKept(BEGINS, 4000, store, way(db, "mara", now, 1).send), true, "the second try gets through");
  assert.equal(net.noteOf(await is(), families[1]!), "not lost");
});

test("with the tools open they send it themselves, and then nothing is left to send", async () => {
  const { w, families } = await net.start(45);
  const mara = await w.open("mara");
  await w.run(1000);
  net.write(mara, families[1]!, "the last thing before logging out");
  let done: boolean | null = null;
  void mara.CORE.core.net!.all(4000).then((all) => { done = all; });
  await w.run(1000);
  assert.deepEqual([done, (JSON.parse(mara.disk.get("signal-wedding-1")!) as { net: { out: unknown[] } }).net.out], [true, []]);
});

test("nothing is waiting: nothing is sent, and nothing is taken away", async () => {
  const { db, now, w, families } = await net.start(51);
  const mara = await w.open("mara");
  net.write(mara, families[1]!, "saved in time");
  await w.run(6000);
  mara.close();
  const store = storeOf(mara, { [`${BEGINS}0a1b2c:signal-wedding-unread`]: "put aside", [`${BEGINS}out`]: "1", "signal:theme-mode": "dark", [`${BEGINS}ffff:signal-wedding-1`]: "{ not to be read" }), n = store.length, { send, bodies } = way(db, "mara", now);
  assert.equal(await sendKept(BEGINS, 4000, store, send), true);
  assert.deepEqual([bodies.length, store.length], [0, n]);
});

test("one that can't be saved doesn't keep the others back, and somebody who may not change the wedding is told", async () => {
  const { db, now, w, is, families } = await net.start(61);
  const mara = await w.open("mara");
  await w.run(1000);
  w.offline = true;
  for (const [i, h] of families.slice(1, 4).entries()) net.write(mara, h, `note ${i}`);
  mara.close();
  await w.run(100);
  const kept = JSON.parse(mara.disk.get("signal-wedding-1")!) as { net: { out: { steps: unknown[] }[] } };
  kept.net.out[1]!.steps = [[["money", "costs"], "not a list"]];
  mara.disk.set("signal-wedding-1", JSON.stringify(kept));
  const store = storeOf(mara);
  const stranger = way(db, "aoife", now);
  assert.deepEqual([await sendKept(BEGINS, 4000, store, stranger.send), stranger.bodies.length], [false, 1]);
  assert.equal(await sendKept(BEGINS, 4000, store, way(db, "mara", now).send), false);
  const W = await is();
  assert.deepEqual(families.slice(1, 4).map((h) => net.noteOf(W, h)?.startsWith("note ") ?? false), [true, false, true]);
  assert.ok(store.getItem(NAME));
});
