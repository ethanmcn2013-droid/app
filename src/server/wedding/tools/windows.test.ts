import assert from "node:assert/strict";
import { before, test } from "node:test";
import type { Page } from "./net.testkit";

/**
 * Several windows of one browser, with `wedding-tools/core/net.js` in each of
 * them: they share what isn't saved yet, any of them sends it, and nothing in it
 * is lost, comes twice or comes back.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/windows.test.ts
 */

let net: typeof import("./net.testkit");
before(async () => { net = await import("./net.testkit"); });

const KEEP = "signal-wedding-1";

test("two windows of one browser: no press is lost and none comes back, in whatever order they are opened and pressed in", async () => {
  const { w, is, families } = await net.start(7);
  const finn = await w.open("finn");
  const orders = (l: readonly string[]): string[][] => (l.length < 2 ? [[...l]] : l.flatMap((x, i) => orders([...l.slice(0, i), ...l.slice(i + 1)]).map((o) => [x, ...o])));
  let [n, windows] = [0, 0];
  // B is opened somewhere in between, and only then something is pressed in it. "undo" takes back whatever was done last, in either window.
  const all = orders(["A writes", "A writes on", "B", "A undoes", "B undoes"]).filter((l) => l.indexOf("A writes") < l.indexOf("A writes on"));
  for (const [k, order] of all.entries()) {
    const disk = new Map<string, string>();
    // How long another window takes to hear of something, and how long they wait between two presses: both at the same moment, before a save goes out, while it is on its way, and after.
    w.lag = [0, 20][k % 2]!;
    const waits = [[0, 0, 0, 0], [100, 100, 100, 100], [450, 100, 450, 100], [2500, 100, 0, 450]][k % 4]!;
    const a = await w.open("mara", disk), should = new Map<string, string | null>();
    let b: Page | null = null;
    const press = (p: Page, text: string) => { const f = families[n++ % families.length]!; net.write(p, f, `${k} ${text}`); should.set(f, `${k} ${text}`); };
    const undo = (p: Page) => {
      const was = p.CORE.core.W;
      p.G.Store.undo();
      for (const f of families) if (net.noteOf(p.CORE.core.W, f) !== net.noteOf(was, f)) should.set(f, net.noteOf(p.CORE.core.W, f));
    };
    for (const [i, what] of order.entries()) {
      if (what === "A writes" || what === "A writes on") press(a, what);
      else if (what === "A undoes") undo(a);
      else { b ??= (windows++, await w.open("mara", disk)); if (what === "B") press(b, "B writes"); else undo(b); }
      await w.run(waits[i] ?? 0);
    }
    if (k % 3 === 0) { await w.run(2 * 20); a.close(k % 2 === 0); }
    await w.run(9000);
    const rows = await is(), at = `${order.join(", ")}, ${waits.join(" ")} ms, lag ${[0, 20][k % 2]}`;
    for (const [f, text] of should) {
      assert.equal(net.noteOf(rows, f), text, `${at}: the rows`);
      for (const p of [a, b]) if (p?.alive) assert.equal(net.noteOf(p.CORE.core.W, f), text, `${at}: ${p === a ? "A" : "B"}`);
    }
    assert.deepEqual([w.nos, a.said, b?.said], [[], [], []], at);
    a.close(true); b?.close(true);
  }
  await w.run(25_000);
  assert.equal(windows, 60);
  net.same([["the rows", await is()], ["finn", finn.CORE.core.still]], [finn], w.nos, "and finn has all of it");
});

test("a press is sent under its own number whichever window sends it, also after a reload, and what comes after it has another one", async () => {
  const { w, is, families } = await net.start(8);
  const disk = new Map<string, string>(), [f, g, h] = families as [string, string, string];
  const line = () => (JSON.parse(disk.get(KEEP)!) as { net: { out: { page: string; nr: number }[] } }).net.out.map((x) => `${x.page} ${x.nr}`);
  w.offline = true;
  const a = await w.open("mara", disk);
  net.write(a, f, "one"); await w.run(500);
  const [one] = line();
  const b = await w.open("mara", disk);
  net.write(b, g, "two"); await w.run(500);
  a.close();
  const again = await w.open("mara", disk);
  net.write(again, h, "three"); await w.run(500);
  const [x, y, z] = line();
  assert.equal(x, one);
  assert.equal(new Set([x, y, z].map((t) => t!.split(" ")[0])).size, 3, "three windows, and one of them was loaded again");
  w.asked.length = 0;
  w.offline = false;
  await w.run(6000);
  const sent = w.asked.flatMap(({ ask }) => (ask.steps ? [ask.steps[0][1]] : [])).map(([page, , more]) => `${page} ${more.nr}`);
  assert.deepEqual([...new Set(sent)], [x, y, z], "in the order they were pressed, whoever sends them");
  const W = await is();
  assert.deepEqual([f, g, h].map((k) => net.noteOf(W, k)), ["one", "two", "three"]);
});

test("a window that is opened a moment after a press has it from the browser: it isn't somebody else's, and can be undone in both", async () => {
  const { w, is, families: [f] } = await net.start(9);
  const disk = new Map<string, string>(), a = await w.open("mara", disk);
  const was = net.noteOf(a.CORE.core.W, f!);
  net.write(a, f!, "one"); await w.run(450);
  const b = await w.open("mara", disk);
  for (let i = 0; i < 6; i++) { b.tell("focus"); await w.run(400); }
  await w.run(5000);
  for (const p of [a, b]) assert.deepEqual([p.CORE.core.back.length, p.theirs.length, net.noteOf(p.CORE.core.W, f!)], [1, 0, "one"]);
  b.G.Store.undo();
  await w.run(3000);
  assert.deepEqual([net.noteOf(a.CORE.core.W, f!), net.noteOf(await is(), f!), a.CORE.core.fwd.length], [was, was, 1]);
});
