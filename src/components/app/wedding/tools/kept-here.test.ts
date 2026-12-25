import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { hasUnsent } from "@/lib/wedding/tools/send-kept";
import { cameIn, forgetKept, forgetWedding, goesWithClerk, keptFor, savedKept, tellUnsaved } from "./kept-here";

/** A browser's own store, as far as it is asked here: its keys are its own properties. */
class Kept {
  [key: string]: unknown;
  constructor() {
    const mine = { enumerable: false, configurable: true };
    Object.defineProperties(this, {
      getItem: { ...mine, value: (key: string) => (Object.hasOwn(this, key) ? this[key] : null) },
      setItem: { ...mine, value: (key: string, value: string) => { this[key] = String(value); } },
      removeItem: { ...mine, value: (key: string) => { delete this[key]; } },
      length: { ...mine, get: () => Object.keys(this).length },
      key: { ...mine, value: (i: number) => Object.keys(this)[i] ?? null },
    });
  }
}

const real = new Kept() as unknown as Storage;
(globalThis as { window?: unknown }).window = { localStorage: real };

test("each wedding and each person has a place of its own", () => {
  const [mine, partner] = [keptFor("a1"), keptFor("b2")];
  mine.setItem("done", "Nora added");
  assert.equal(mine.getItem("done"), "Nora added");
  assert.equal(partner.getItem("done"), null);
});

test("signing out leaves nothing, and a tab still open keeps nothing more", async () => {
  real.setItem("signal:theme-mode", "dark");
  const [here, otherTab] = [keptFor("a1"), keptFor("a1")];
  here.setItem("done", "Nora added");
  forgetKept();
  here.setItem("done", "written as the page goes");
  otherTab.setItem("done", "written by the other tab");
  assert.deepEqual(Object.keys(real).filter((key) => key.includes("a1")), []);
  assert.equal(real.getItem("signal:theme-mode"), "dark");
  await new Promise((ok) => setTimeout(ok, 5));
  const again = keptFor("a1");
  again.setItem("done", "signed in again");
  assert.equal(again.getItem("done"), "signed in again");
});

/** What the tools keep when something isn't saved yet (`wedding-tools/core/net.js`). */
const waiting = (project: string, n = 1) => JSON.stringify({ net: { project, rev: 3, day: null, out: Array.from({ length: n }, (_, i) => ({ page: "a-page", nr: i + 1, steps: [["people"]] })) } });
const saves = (answer: unknown) => {
  const sent: { project: string }[] = [];
  globalThis.fetch = (async (_: unknown, { body }: { body: string }) => { sent.push(JSON.parse(body) as { project: string }); return Response.json(answer); }) as typeof fetch;
  return sent;
};
const kept = () => Object.keys(real).filter((key) => key.startsWith("signal-wedding-tools:") && key.slice(21).includes(":")).sort();

test("whoever comes in next finds nothing of the others, except what isn't saved yet, and it isn't sent for them", async () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  const [mara, finn] = [keptFor("mara00000001-w1"), keptFor("finn00000002-w1")];
  mara.setItem("done", "Nora added"); mara.setItem("signal-wedding-1", waiting("p1", 2));
  keptFor("mara00000001-w2").setItem("signal-wedding-1", waiting("p2", 0));
  finn.setItem("done", "Finn wrote a note"); finn.setItem("signal-wedding-1", waiting("p1"));
  cameIn("finn00000002");
  assert.deepEqual(kept(), ["signal-wedding-tools:finn00000002-w1:done", "signal-wedding-tools:finn00000002-w1:signal-wedding-1", "signal-wedding-tools:mara00000001-w1:signal-wedding-1"]);

  // He logs out: his goes to the server, and hers isn't his to send.
  const sent = saves({ ok: true, rev: 4 });
  assert.equal(await savedKept(), true);
  assert.deepEqual(sent.map((s) => s.project), ["p1"]);
  forgetKept();
  assert.deepEqual(kept(), ["signal-wedding-tools:mara00000001-w1:signal-wedding-1"]);

  // She comes back, and hers goes when she logs out.
  await new Promise((ok) => setTimeout(ok, 5));
  cameIn("mara00000001");
  sent.length = 0;
  assert.equal(await savedKept(), true);
  assert.deepEqual([sent.map((s) => s.project), kept()], [["p1", "p1"], []]);
});

test("logging out anyway takes what isn't saved, and only what is theirs", async () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  keptFor("mara00000001-w1").setItem("signal-wedding-1", waiting("p1"));
  keptFor("finn00000002-w1").setItem("signal-wedding-1", waiting("p1"));
  saves({ ok: false, why: "denied" });
  assert.equal(await savedKept(), false);
  assert.equal(kept().length, 2);
  forgetKept();
  assert.deepEqual(kept(), ["signal-wedding-tools:mara00000001-w1:signal-wedding-1"]);
});

test("the tools close while somebody waits to be logged out: what is kept says the rest", async () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  keptFor("mara00000001-w1").setItem("signal-wedding-1", waiting("p1"));
  const sent = saves({ ok: true, rev: 4 });
  const closed = tellUnsaved(() => new Promise(() => {})); // their clocks were stopped, so no answer comes
  const [first, second] = [savedKept(), savedKept()];
  closed();
  assert.deepEqual([await first, await second], [true, true]);
  assert.ok(sent.length >= 1 && sent.every((s) => s.project === "p1"));
  // Others that were opened since are asked themselves.
  const again = tellUnsaved(async () => false);
  closed();
  assert.equal(await savedKept(), false);
  again();
});

test("signed out by Clerk's own button, what isn't saved stays and the rest goes", () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  const mara = keptFor("mara00000001-w1");
  mara.setItem("done", "Nora added"); mara.setItem("signal-wedding-1", waiting("p1"));
  let say: (to: { user?: unknown }) => void = () => assert.fail("nobody listens");
  goesWithClerk({ addListener: (heard) => { say = heard; } });
  say({ user: undefined });
  say({ user: { id: "mara" } });
  say({ user: undefined }); // on its way
  assert.equal(kept().length, 2);
  say({ user: null });
  assert.deepEqual(kept(), ["signal-wedding-tools:mara00000001-w1:signal-wedding-1"]);
  mara.setItem("done", "written by a tab that is still open");
  assert.equal(kept().length, 1);
});

test("a deleted wedding goes from this browser, and a tab that still has it open keeps nothing more of it", async () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  const [here, otherTab, other] = [keptFor("mara00000001-w1"), keptFor("mara00000001-w1"), keptFor("mara00000001-w2")];
  here.setItem("done", "Nora added"); here.setItem("signal-wedding-1", waiting("p1", 0)); here.setItem("signal-wedding-unread", waiting("p1", 0));
  other.setItem("done", "Table 3 is round"); other.setItem("signal-wedding-1", waiting("p2", 0));
  const left = ["signal-wedding-tools:mara00000001-w2:done", "signal-wedding-tools:mara00000001-w2:signal-wedding-1"];
  forgetWedding("p1");
  assert.deepEqual(kept(), left);
  // The tools close, and write it down once more on the way out. The other tab does, too.
  here.setItem("signal-wedding-1", waiting("p1", 0)); here.setItem("done", "Nora added");
  otherTab.setItem("done", "Nora added"); otherTab.setItem("signal-wedding-1", waiting("p1", 0));
  assert.deepEqual(kept(), left);
  other.setItem("done", "Table 3 is long");
  assert.equal(other.getItem("done"), "Table 3 is long");
  // A day later nobody has to remember it any more.
  const day = Date.now;
  Date.now = () => day() + 90_000_000;
  try { cameIn("mara00000001"); } finally { Date.now = day; }
  assert.equal(real.getItem("signal-wedding-tools:gone"), null);
  assert.deepEqual(kept(), left);
});

/** The store of the photo, by the name under which it is cleared. */
const PHOTOS = /const PHOTOS = "([^"]+)"/.exec(fs.readFileSync(new URL("./kept-here.ts", import.meta.url), "utf8"))![1]!;

/** The names under which the tools keep something, out of their own files. */
const wordsOfTheTools = (): string[] => {
  const TOOLS = new URL("../../../../../wedding-tools/", import.meta.url), found = new Set<string>();
  for (const dir of ["core", "frame", "home", "guests", "money", "seating", "run"]) {
    const all = fs.readdirSync(new URL(`${dir}/`, TOOLS)).filter((file) => file.endsWith(".js")).map((file) => fs.readFileSync(new URL(`${dir}/${file}`, TOOLS), "utf8")).join("\n");
    // How often a tool failed in this tab is only a number, and it goes with the tab. The photo for the save the date has a store of its own, which is cleared by its name: see the last test here.
    assert.doesNotMatch(all.replace(/sessionStorage\.[gs]etItem\("signal-wedding-net"/g, "").replace(`indexedDB.open("${PHOTOS}"`, ""), /sessionStorage|indexedDB|document\.cookie/, `${dir} keeps something where nobody takes it away`);
    for (const [, name] of all.matchAll(/localStorage\.\w+Item\(([\w".-]+)/g)) {
      const word = name!.startsWith('"') ? name!.slice(1, -1) : new RegExp(`\\b${name} = "([^"]+)"`).exec(all)?.[1];
      assert.ok(word, `${dir} keeps something under ${name}, and this can't see what that is`);
      found.add(word);
    }
  }
  return [...found].sort();
};

test("all that the tools keep is apart for each wedding, goes with it, and only what isn't saved yet is ever sent", async () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  const words = wordsOfTheTools(), copy = "signal-wedding-1", papers = "signal-wedding-papers";
  assert.deepEqual(words, ["guests-v2-mine-1", "guests-v2-ring", "home.last", copy, papers, "signal-wedding-part", "signal-wedding-save-the-date", "signal-wedding-unread"], "the tools keep something new. It is taken away like the others: see that it may be, and write it here");
  const says = (word: string, project: string) => (word === copy ? waiting(project, 0) : word === papers ? '{"venue":false,"sign":true}' : `${word} of ${project}`), under = (keep: string) => words.map((word) => `signal-wedding-tools:${keep}:${word}`).sort();
  const fill = (store: ReturnType<typeof keptFor>, project: string) => { for (const word of words) store.setItem(word, says(word, project)); };
  await new Promise((ok) => setTimeout(ok, 5));
  const [one, two] = [keptFor("mara00000001-w1"), keptFor("mara00000001-w2")];
  fill(one, "p1");
  for (const word of words) assert.equal(two.getItem(word), null, `${word} of one wedding is not there in another`);
  fill(two, "p2");
  for (const word of words) assert.deepEqual([one.getItem(word), two.getItem(word)], [says(word, "p1"), says(word, "p2")], word);

  // Nothing in it waits to be saved. When something does, that alone is sent, and the papers lie as they lay.
  const sent = saves({ ok: true, rev: 4 });
  assert.deepEqual(kept().filter((key) => hasUnsent(real, key)), []);
  assert.deepEqual([await savedKept(), sent.length], [true, 0]);
  one.setItem(copy, waiting("p1"));
  assert.deepEqual(kept().filter((key) => hasUnsent(real, key)), [`signal-wedding-tools:mara00000001-w1:${copy}`]);
  assert.deepEqual([await savedKept(), sent.map((s) => s.project), one.getItem(papers)], [true, ["p1"], says(papers, "p1")]);

  // One of the two is deleted. Whatever a tab that still has it open writes down after that, not even how a paper lies stays.
  one.setItem(copy, waiting("p1", 0));
  forgetWedding("p1");
  assert.deepEqual(kept(), under("mara00000001-w2"));
  for (const word of words) { one.setItem(word, says(word, "p1")); assert.deepEqual(kept(), under("mara00000001-w2"), `${word}, by a tab that still has the wedding`); }

  // Somebody else comes in, and then they log out themselves: nothing of it stays.
  cameIn("finn00000002");
  assert.deepEqual(kept(), []);
  await new Promise((ok) => setTimeout(ok, 5));
  const his = keptFor("finn00000002-w2");
  fill(his, "p2");
  assert.deepEqual(kept(), under("finn00000002-w2"));
  forgetKept();
  fill(his, "p2");
  assert.deepEqual(kept(), []);
});

/** The photo's own store, as far as it is asked here. */
const photosOf = (keys: string[]) => {
  const has = new Set(keys);
  (globalThis as { indexedDB?: unknown }).indexedDB = { open: () => {
    const asked: Record<string, unknown> = {}, all: Record<string, () => void> = {};
    asked.result = { createObjectStore() {}, close() {}, transaction: () => Object.assign(all, { objectStore: () => ({ getAllKeys: () => { const got: Record<string, unknown> = { result: [...has] }; queueMicrotask(() => { (got.onsuccess as () => void)(); all.oncomplete?.(); }); return got; }, delete: (key: string) => { has.delete(key); } }) }) };
    queueMicrotask(() => (asked.onsuccess as () => void)());
    return asked;
  } };
  return async () => { await new Promise((ok) => setTimeout(ok, 5)); return [...has].sort(); };
};

test("the photo for the save the date goes whenever the rest goes", async () => {
  for (const key of Object.keys(real)) real.removeItem(key);
  const left = photosOf(["mara00000001-w1", "mara00000001-w2", "finn00000002-w1"]);
  cameIn("mara00000001");
  assert.deepEqual(await left(), ["mara00000001-w1", "mara00000001-w2"]);
  keptFor("mara00000001-w1").setItem("signal-wedding-1", waiting("p1", 0));
  forgetWedding("p1");
  assert.deepEqual(await left(), ["mara00000001-w2"]);
  forgetKept();
  assert.deepEqual(await left(), []);
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
});
