import assert from "node:assert/strict";
import { before, test } from "node:test";
import { eq } from "drizzle-orm";
import type { Step } from "@/lib/wedding/tools/door";
import type { Cost, Household, Person, Wedding } from "@/lib/wedding/tools/wedding";
import { weddingHouseholds } from "../../db/schema";
import { generateShareSecret, hashShareToken } from "../../share-token";
import type { Say } from "./answer";
import type { Page } from "./net.testkit";
import { asTyped, diff } from "./rules";

/**
 * Two people press at nearly the same time, or one of them was offline for an
 * hour. Whatever they do, nobody they invited gets lost, no payment, no sum of
 * the budget, and no answer a guest gave.
 *
 * Both windows have the tools' own code, and the server is the real one on a
 * database in a file (`net.testkit.ts`). Invented people.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/two-at-once.test.ts
 */

let net: typeof import("./net.testkit");
let answer: typeof import("./answer");
let changedWedding: typeof import("./save").changedWedding;
before(async () => { [net, answer, { changedWedding }] = await Promise.all([import("./net.testkit"), import("./answer"), import("./save")]); });

const HOUR = 3_600_000;
/** By then every open page has asked whether there is anything new, also one that nobody has touched for a while. */
const HEARD = 70_000;
/** By then a press is saved. The other one still hasn't heard of it, most of the time. */
const SAVED = 1500;
type Press = (p: Page) => void;
type Both = Awaited<ReturnType<typeof two>>;

/** Mara and Finn have the same wedding open, and have heard everything there is. */
async function two(seed: number, begin: Press = () => {}, name?: Parameters<typeof net.start>[1]) {
  const s = await net.start(seed, name);
  const { w, is } = s;
  const mara = await w.open("mara"), finn = await w.open("finn");
  begin(mara);
  await w.run(HEARD);
  /** Nobody waits for anything, and both pages have what is in the rows. */
  const all = async (at: string): Promise<Wedding> => {
    const W = await is();
    net.same([["the rows", W], ["mara", mara.CORE.core.still], ["finn", finn.CORE.core.still]], [mara, finn], w.nos, at);
    return W;
  };
  /** Neither has heard of the other one's when they press. `late`: the second one was offline, and it comes in an hour later. */
  const press = async (first: Press, second: Press, late: boolean, at: string, between = 100): Promise<Wedding> => {
    if (late) { finn.nav.onLine = false; second(finn); await w.run(1000); first(mara); await w.run(HOUR); finn.nav.onLine = true; finn.tell("online"); }
    else { first(mara); await w.run(between); second(finn); }
    await w.run(HEARD);
    return all(at);
  };
  return { ...s, mara, finn, all, press };
}

/** A guest writes from their own page, at the time it is in the test. */
async function byLink({ db, now, w }: Both, household: string, say: Say): Promise<void> {
  const secret = generateShareSecret(), real = Date.now;
  await db.update(weddingHouseholds).set({ replyTokenHash: hashShareToken(secret) }).where(eq(weddingHouseholds.id, household));
  Date.now = () => now * 1000 + Math.round(w.time);
  try {
    const done = await answer.answerByLink(db, secret, () => ({ say, value: null }));
    assert.ok(done.ok && done.changed, "what they wrote is in");
  } finally { Date.now = real; }
}

/* ---------- who is on which invitation ---------- */

const guests = (op: string, ...a: unknown[]): Press => (p) => { p.wake("guests"); assert.ok(p.G.Store.change(op, ...a), `${op}: nothing has changed`); };
const undo: Press = (p) => { p.wake("guests"); p.G.Store.undo(); };
/** An invitation with these on it, by their first names. */
const invite = (...names: string[]): Press => guests("addHousehold", { people: names.map((first) => ({ first })) });
const houseOf = (W: Wedding, first: string): Household => W.people.households.find((h) => h.people.some((p) => p.first === first)) ?? assert.fail(`${first} is not on the list`);
const personOf = (W: Wedding, first: string): Person => houseOf(W, first).people.find((p) => p.first === first)!;
/** Who shares an invitation with somebody. Or they are off the list, or nowhere at all. */
const where = (W: Wedding, first: string): string => {
  const h = W.people.households.find((x) => x.people.some((p) => p.first === first));
  if (h) return h.people.map((p) => p.first || "a guest").sort().join(" ");
  return W.people.off.some((x) => x.h.people.some((p) => p.first === first)) ? "off the list" : "nowhere";
};
const all = (W: Wedding, names: readonly string[]) => names.map((n) => where(W, n));
/** Each takes back what they did, one after the other. */
const back = async ({ w, mara, finn, all }: Both, at: string): Promise<Wedding> => { for (const p of [mara, finn]) { undo(p); await w.run(HEARD); } return all(at); };

test("both change who shares an invitation: nobody is gone, in whatever order it comes in, and Undo takes nobody away", async () => {
  const begin: Press = (p) => { for (const name of ["Abel", "Berta", "Delia", "Enda", "Cosmo", "Gus", "Hilda"]) invite(name)(p); };
  const to = (who: string, whom: string): Press => (p) => guests("moveTo", personOf(p.CORE.core.W, who).id, houseOf(p.CORE.core.W, whom).id)(p);
  const cases: [string, Press, Press, Record<string, string>][] = [
    ["each moves one to the other", to("Abel", "Berta"), to("Berta", "Abel"), { Abel: "Abel Berta", Berta: "Abel Berta" }],
    ["one comes to somebody who goes on to a third", to("Cosmo", "Delia"), to("Delia", "Enda"), { Cosmo: "Cosmo", Delia: "Enda Delia", Enda: "Enda Delia" }],
    ["and the other way round", to("Delia", "Enda"), to("Cosmo", "Delia"), { Cosmo: "Cosmo", Delia: "Delia Enda", Enda: "Delia Enda" }],
    ["somebody new is written on an invitation that is just being emptied", (p) => guests("addPerson", houseOf(p.CORE.core.W, "Gus").id, { first: "Ada" })(p), to("Gus", "Hilda"), { Ada: "Ada", Gus: "Hilda Gus" }],
    ["and on one that has just been", to("Gus", "Hilda"), (p) => guests("addPerson", houseOf(p.CORE.core.W, "Gus").id, { first: "Ada" })(p), { Ada: "Ada", Gus: "Gus Hilda" }],
  ];
  for (const [i, [at, first, second, expected]] of cases.entries()) for (const late of [false, true]) {
    const s = await two(700 + i, begin), names = Object.keys(expected);
    const W = await s.press(first, second, late, at);
    assert.deepEqual(names.map((n) => [n, where(W, n)]), names.map((n) => [n, expected[n]!.split(" ").sort().join(" ")]), `${at}${late ? ", an hour later" : ""}`);
    for (const n of names) assert.equal(houseOf(W, n).name.split(/, | and /).sort().join(" "), where(W, n), `${at}: the invitation says who is on it`);
    const undone = await back(s, `${at}, and back`);
    assert.deepEqual(names.filter((n) => n !== "Ada").map((n) => where(undone, n)), names.filter((n) => n !== "Ada"), `${at}: both have taken it back`);
  }
});

test("both take people of one family off the list: everybody can be put back, with everything about them", async () => {
  const family = ["Iris", "Jonas", "Klara", "Linus"];
  const begin: Press = (p) => {
    invite(...family)(p); invite("Moya", "Nils")(p); invite("Otto")(p); invite("Petra")(p);
    const id = (n: string) => personOf(p.CORE.core.W, n).id;
    guests("editPerson", id("Jonas"), { allergy: "sesame" })(p); guests("reply", id("Klara"), "yes")(p); guests("pair", id("Moya"), id("Nils"))(p);
  };
  const off = (who: string): Press => (p) => guests("removePerson", personOf(p.CORE.core.W, who).id)(p);
  const cases: [string, Press, Press, string[]][] = [
    ["one of the family, and then all of it", off("Iris"), (p) => guests("removeHousehold", houseOf(p.CORE.core.W, "Iris").id)(p), family],
    ["all of the family, and then one of it", (p) => guests("removeHousehold", houseOf(p.CORE.core.W, "Iris").id)(p), off("Iris"), family],
    ["one of a couple, and then the other one", off("Moya"), off("Nils"), ["Moya", "Nils"]],
    ["both the same one", off("Moya"), off("Moya"), ["Moya"]],
    ["somebody who has just been moved", (p) => guests("moveTo", personOf(p.CORE.core.W, "Otto").id, houseOf(p.CORE.core.W, "Petra").id)(p), off("Otto"), ["Otto"]],
  ];
  for (const [i, [at, first, second, gone]] of cases.entries()) for (const late of [false, true]) {
    const s = await two(720 + i, begin);
    const W = await s.press(first, second, late, at);
    assert.deepEqual(all(W, gone), gone.map(() => "off the list"), at);
    for (let n = 0; n < gone.length && s.mara.CORE.core.W.people.off.length; n++) { guests("putBack", s.mara.CORE.core.W.people.off.length - 1)(s.mara); await s.w.run(3000); }
    await s.w.run(HEARD);
    const again = await s.all(`${at}, put back`);
    assert.deepEqual(all(again, gone), gone.map(() => (gone.length > 1 ? [...gone].sort().join(" ") : gone[0] === "Otto" ? "Otto Petra" : "Moya Nils")), `${at}: put back`);
    if (gone === family) assert.deepEqual([personOf(again, "Jonas").allergy, personOf(again, "Klara").reply], ["sesame", "yes"], at);
  }
});

test("somebody who was moved in the meantime is still on the list when the other one takes older steps back", async () => {
  for (const [i, family] of [["Edda", "Bela"], ["Bela"], ["Bela", "a guest"]].entries()) {
    const names = family.filter((n) => n !== "a guest"), others = ["Anke", "Arvid"];
    const { mara, finn, w, all: both } = await two(742 + i, (p) => {
      for (const l of [names, others]) {
        invite(...l)(p);
        if (l === names && family.length > names.length) guests("addPerson", houseOf(p.CORE.core.W, "Bela").id, { first: "", child: false })(p);
        guests("removeHousehold", houseOf(p.CORE.core.W, l[0]!).id)(p);
      }
    });
    // Mara puts them back, and then the others. Finn moves Bela to those.
    for (const first of [names[0]!, "Anke"]) guests("putBack", mara.CORE.core.W.people.off.findIndex((x) => x.h.people.some((p) => p.first === first)))(mara);
    await w.run(HEARD);
    guests("moveTo", personOf(finn.CORE.core.W, "Bela").id, houseOf(finn.CORE.core.W, "Anke").id)(finn);
    await w.run(HEARD);
    const bela = family.filter((n) => n !== "Edda"), everybody = ["Bela", ...others, ...(family.includes("Edda") ? ["Edda"] : [])];
    // She takes back the one and then the other. Bela is where Finn has put her, whoever isn't on that invitation any more.
    for (const at of ["one step", "two steps"]) {
      undo(mara); await w.run(HEARD);
      const W = await both(at);
      assert.deepEqual(all(W, everybody), [[...bela].sort().join(" "), "off the list", "off the list", ...(family.includes("Edda") ? [at === "one step" ? "Edda" : "off the list"] : [])], `${family}: ${at} back`);
      assert.ok(!W.people.off.some((x) => x.h.people.some((p) => p.first === "Bela")), "and she isn't off it as well");
    }
    for (let n = 0; n < 2; n++) { mara.wake("guests"); mara.G.Store.redo(); await w.run(HEARD); }
    assert.deepEqual(all(await both("and done again"), everybody), [...[0, 1, 2].map(() => [...bela, ...others].sort().join(" ")), ...(family.includes("Edda") ? ["Edda"] : [])], `${family}: and done again`);
  }
});

test("a guest whom both move while a save is still on its way is on the list or off it, however many steps are taken back", async () => {
  for (const between of [0, 250, 500, 600, 700, 800]) {
    const s = await two(749, (p) => {
      for (const l of [["Edda", "Bela"], ["Anke", "Arvid"]]) { invite(...l)(p); guests("removeHousehold", houseOf(p.CORE.core.W, l[0]!).id)(p); }
      invite("Carsten")(p);
    });
    const { mara, w } = s, to = (whom: string): Press => (p) => guests("moveTo", personOf(p.CORE.core.W, "Bela").id, houseOf(p.CORE.core.W, whom).id)(p);
    for (const first of ["Edda", "Anke"]) guests("putBack", mara.CORE.core.W.people.off.findIndex((x) => x.h.people.some((p) => p.first === first)))(mara);
    await w.run(HEARD);
    // Mara's first press goes off without her knowing of Finn's, and she has pressed again before the answer to it is here.
    to("Anke")(s.finn); await w.run(SAVED);
    guests("editPerson", personOf(mara.CORE.core.W, "Carsten").id, { allergy: "kiwi" })(mara); await w.run(between); to("Carsten")(mara);
    await w.run(HEARD);
    const at = [where(await s.all("both have moved her"), "Bela")];
    for (let n = 0; n < 4; n++) { undo(mara); await w.run(HEARD); at.push(where(await s.all(`${n + 1} back`), "Bela")); }
    assert.ok(at[0] === "Bela Carsten" && !at.includes("nowhere"), `${between} ms: ${at.join(", ")}`);
    assert.deepEqual(all(await s.is(), ["Edda", "Anke", "Arvid", "Carsten"]), ["off the list", "off the list", "off the list", "Carsten"], `${between} ms`);
  }
});

test("a guest writes a note while they are moved to somebody else's invitation: the couple still have it", async () => {
  for (const late of [false, true]) {
    const s = await two(740, (p) => { invite("Abel")(p); invite("Berta")(p); });
    const W = await s.is(), { id } = houseOf(W, "Abel"), to = houseOf(W, "Berta").id;
    if (late) s.finn.nav.onLine = false;
    guests("moveTo", personOf(W, "Abel").id, to)(s.finn);
    await byLink(s, id, { note: "We land on Friday at nine." });
    if (late) { await s.w.run(HOUR); s.finn.nav.onLine = true; s.finn.tell("online"); }
    await s.w.run(HEARD);
    const is = await s.all("the note");
    assert.equal(where(is, "Abel"), "Abel Berta");
    assert.match(houseOf(is, "Abel").ours ?? "", /We land on Friday at nine\./);
  }
});

test("what one writes about somebody is still there when the other one takes the whole family off, or moves them, at the same moment", async () => {
  const begin: Press = (p) => { invite("Iris", "Jonas")(p); invite("Otto")(p); invite("Petra")(p); };
  const writes: Press = (p) => { const W = p.CORE.core.W; guests("editPerson", personOf(W, "Jonas").id, { allergy: "sesame" })(p); guests("editPerson", personOf(W, "Otto").id, { needs: "a ramp" })(p); };
  const shuffles: Press = (p) => { const W = p.CORE.core.W; guests("moveTo", personOf(W, "Otto").id, houseOf(W, "Petra").id)(p); guests("removeHousehold", houseOf(W, "Iris").id)(p); };
  const typed = (W: Wedding) => [W.people.off.flatMap((x) => x.h.people).find((p) => p.first === "Jonas")?.allergy, personOf(W, "Otto").needs];
  for (const [first, second] of [[writes, shuffles], [shuffles, writes]] as const) for (const late of [false, true]) {
    const s = await two(745, begin);
    assert.deepEqual(typed(await s.press(first, second, late, "what was typed")), ["sesame", "a ramp"]);
  }
  // Both put the same one back, and one of them goes on: writes something down, and moves them.
  const s = await two(746, (p) => { invite("Iris")(p); invite("Petra")(p); guests("removePerson", personOf(p.CORE.core.W, "Iris").id)(p); }), back: Press = (p) => guests("putBack", p.CORE.core.W.people.off.length - 1)(p);
  back(s.mara);
  guests("editPerson", personOf(s.mara.CORE.core.W, "Iris").id, { allergy: "sesame" })(s.mara);
  guests("moveTo", personOf(s.mara.CORE.core.W, "Iris").id, houseOf(s.mara.CORE.core.W, "Petra").id)(s.mara);
  await s.w.run(100);
  back(s.finn);
  await s.w.run(HEARD);
  assert.equal(personOf(await s.all("back twice"), "Iris").allergy, "sesame");
});

/** Whatever comes to two people who shuffle a few small invitations at the same time, with Undo in between, and one of them offline now and then. */
test("whatever two of them do to a few invitations at the same time, whoever was invited is on the list or off it", async () => {
  for (const seed of [751, 752, 753]) {
    const s = await two(seed, (p) => { invite("Abel", "Berta", "Cosmo")(p); invite("Delia", "Enda")(p); invite("Gus")(p); invite("Hilda")(p); });
    const { w } = s, { R } = w, any = <T>(l: readonly T[]): T => l[Math.floor(R() * l.length)]!, names = ["Abel", "Berta", "Cosmo", "Delia", "Enda", "Gus", "Hilda"];
    const some = (p: Page) => {
      p.wake("guests");
      const { households, off } = p.CORE.core.W.people, near = households.filter((h) => h.people.some((x) => names.includes(x.first))), i = off.findIndex((x) => x.h.people.some((q) => names.includes(q.first)));
      const h = near.length ? any(near) : null, other = any(near.filter((x) => x !== h)), who = h && any(h.people).id, does = any(["moveTo", "moveTo", "moveTo", "new", "removePerson", "removeHousehold", "addPerson", "putBack", "putBack", "undo", "undo", "redo"]);
      if (does === "undo") p.G.Store.undo(); else if (does === "redo") p.G.Store.redo(); else if (does === "putBack") { if (i >= 0) p.G.Store.change("putBack", i); }
      else if (h && does === "moveTo") { if (other) p.G.Store.change("moveTo", who, other.id); } else if (h && does === "new") p.G.Store.change("moveTo", who, "new");
      else if (h) p.G.Store.change(does, does === "removePerson" ? who : h.id, ...(does === "addPerson" ? [{ first: any(["Otto", ""]) }] : []));
    };
    // From here on, and not before they were invited.
    for (const p of [s.mara, s.finn]) p.CORE.core.drop();
    for (let n = 0; n < 14; n++) {
      const [a, b] = R() < 0.5 ? [s.mara, s.finn] : [s.finn, s.mara], away = R() < 0.3;
      if (away) b.nav.onLine = false;
      some(a); await w.run(400 * R()); some(b); if (R() < 0.5) some(b);
      if (away) { await w.run(20_000); b.nav.onLine = true; b.tell("online"); }
      await w.run(R() < 0.3 ? 1000 * R() : HEARD);
      const W = await s.is();
      for (const [at, X] of [["the rows", W], ["mara", s.mara.CORE.core.W], ["finn", s.finn.CORE.core.W]] as const) assert.deepEqual(names.filter((x) => where(X, x) === "nowhere"), [], `${seed}, round ${n}: ${at}`);
    }
    await w.run(200_000);
    await s.all(`${seed}, in the end`);
  }
});

/* ---------- what a guest has answered ---------- */

/** Adults who were asked and haven't answered, each with a family of their own. */
const unanswered = (W: Wedding) => W.people.households.filter((h) => h.sent && h.invited === "day").flatMap((h) => h.people.filter((p) => !p.reply && !p.plusOf && !p.child && p.first).slice(0, 1).map((p) => ({ family: h.id, id: p.id })));
const personIn = (W: Wedding, id: string): Person => W.people.households.flatMap((h) => h.people).find((p) => p.id === id) ?? assert.fail("on the list");
const answerIn = (W: Wedding, id: string) => { for (const h of W.people.households) for (const p of h.people) if (p.id === id) return [p.reply, p.how, h.came.at(-1)?.said.includes(id) ?? false]; return assert.fail("on the list"); };

test("an answer that was pressed offline never takes the place of a newer one from the guest: not the second press, and not when the wedding was closed in between", async () => {
  // Four guests, and a press for each of them. Then the guests answer themselves.
  const s = await two(780), { w, mara, finn } = s, four = unanswered(await s.is()).slice(0, 4);
  assert.equal(four.length, 4);
  mara.nav.onLine = false;
  for (const g of four) { guests("reply", g.id, "yes")(mara); await w.run(20_000); }
  await w.run(HOUR);
  const say = ["no", "no", "yes", "no"] as const;
  for (const [i, g] of four.entries()) { await byLink(s, g.family, { answers: { [g.id]: say[i]! } }); await w.run(60_000); }
  mara.nav.onLine = true;
  mara.tell("online");
  await w.run(HEARD);
  const W = await s.all("the tab stayed open");
  assert.deepEqual(four.map((g) => answerIn(W, g.id)), say.map((x) => [x, "link", true]));
  // Nobody is told of an answer that didn't count, and Undo doesn't bring it back.
  assert.ok(!finn.heard.some((h) => /mara: .*coming/i.test(h.line) && !h.line.includes(personIn(W, four[2]!.id).first!)), finn.heard.map((h) => h.line).join(" | "));
  for (let n = 0; n < 4; n++) undo(mara);
  await w.run(HEARD);
  const U = await s.all("she takes back all four");
  assert.deepEqual(four.map((g) => answerIn(U, g.id)), say.map((x) => [x, "link", true]));

  // The wedding is closed before it can be saved, and opened again after the guest has answered. Or the other one of the two has.
  for (const theirs of ["the guest", "Finn"]) {
    const t = await two(781), disk = new Map<string, string>(), [g] = unanswered(await t.is());
    const phone = await t.w.open("mara", disk);
    await t.w.run(1000);
    phone.nav.onLine = false;
    guests("reply", g!.id, "yes")(phone);
    money("rename", costOf(phone.CORE.core.W, "Cake").id, "The cake")(phone);
    await t.w.run(3000);
    phone.close();
    await t.w.run(HOUR);
    if (theirs === "Finn") guests("reply", g!.id, "no")(t.finn); else await byLink(t, g!.family, { answers: { [g!.id]: "no" } });
    await t.w.run(HOUR);
    const again = await t.w.open("mara", disk);
    await t.w.run(HEARD);
    const N = await t.all(`closed, and ${theirs} answered`);
    assert.deepEqual(answerIn(N, g!.id), theirs === "Finn" ? ["no", "told", false] : ["no", "link", true], theirs);
    assert.equal(answerIn(again.CORE.core.W, g!.id)[0], "no", `${theirs}: on her own screen as well`);
    assert.ok(costOf(N, "The cake"), "and what else she did is there");
  }
});

test("an answer that is pressed after the guest's own counts, and what the guest had said stands behind it", async () => {
  const s = await two(782), [g] = unanswered(await s.is());
  await byLink(s, g!.family, { answers: { [g!.id]: "no" } });
  await s.w.run(HEARD);
  guests("reply", g!.id, "yes")(s.mara);
  await s.w.run(HEARD);
  const p = personIn(await s.all("she knew of it"), g!.id);
  assert.deepEqual([p.reply, p.how, p.before?.reply], ["yes", "told", "no"]);
});

test("somebody who is taken off the list just as the other one changes their answer can be put back, with that answer", async () => {
  const about = (op: string, ...a: unknown[]): Press => (p) => guests(op, personOf(p.CORE.core.W, "Ursel").id, ...a)(p), family = (op: string, ...a: unknown[]): Press => (p) => guests(op, houseOf(p.CORE.core.W, "Ursel").id, ...a)(p);
  const cases: [string, Press, (string | null)[]][] = [
    ["she can't come after all", about("reply", "no"), ["no", "yes"]],
    ["her answer is taken back", about("takeBack"), [null, "yes"]],
    ["both of theirs are", family("takeBackAll"), [null, null]],
    ["they are invited for the evening only", family("move", "evening"), [null, null]],
  ];
  for (const [i, [what, change, expected]] of cases.entries()) for (const off of [about("removePerson"), family("removeHousehold")]) for (const late of [false, true]) {
    const s = await two(790 + i, (p) => { invite("Ursel", "Viktor")(p); family("invited")(p); }), W0 = await s.is(), h = houseOf(W0, "Ursel"), at = `${what}${late ? ", an hour later" : ""}`;
    await byLink(s, h.id, { answers: Object.fromEntries(h.people.map((p) => [p.id, "yes" as const])) });
    await s.w.run(HEARD);
    await s.press(off, change, late, at);
    for (let n = 0; n < 2 && s.mara.CORE.core.W.people.off.length; n++) guests("putBack", s.mara.CORE.core.W.people.off.length - 1)(s.mara);
    await s.w.run(HEARD);
    const W = await s.all(`${at}, put back`);
    assert.deepEqual(["Ursel", "Viktor"].map((n) => personOf(W, n).reply), expected, at);
  }
});

test("a copy that was kept wrong before this was mended can be put back too, and a press that the rules refuse says so", async () => {
  const s = await two(798, (p) => { invite("Ursel", "Viktor")(p); guests("invited", houseOf(p.CORE.core.W, "Ursel").id)(p); }), { mara, w } = s, h = houseOf(await s.is(), "Ursel");
  // One of the presses on her page does something else here.
  const rules = (mara.G as unknown as { CHANGE: Record<string, (S: { off: { h: Household }[]; households: Household[] }) => string> }).CHANGE, other = (await s.is()).people.households.find((x) => x.id !== h.id && x.care === null)!;
  await byLink(s, h.id, { answers: { [h.people[0]!.id]: "yes" } });
  await w.run(HEARD);
  guests("removeHousehold", h.id)(mara);
  // As the release before left it: she has another answer, and it still says that it came from her page.
  rules.care = (S) => { Object.assign(S.off[0]!.h.people[0]!, { reply: "no", how: "told" }); return "Done."; };
  guests("care", other.id, 0)(mara);
  await w.run(HEARD);
  guests("putBack", 0)(mara);
  await w.run(HEARD);
  assert.equal(personOf(await s.all("put back"), "Ursel").reply, "no");

  rules.care = (S) => { S.households[0]!.people[0]!.how = "told"; S.households[0]!.people[0]!.reply = null; return "Done."; };
  const said = mara.told.length;
  assert.equal(mara.G.Store.change("care", other.id, 0), null);
  assert.equal(mara.told.length, said + 1);
  assert.ok(mara.said.splice(0).length, "and the console says which rule it was");
});

/* ---------- what has been paid ---------- */

const money = (op: string, ...a: unknown[]): Press => (p) => { p.wake("money"); assert.ok(p.M.Store.change(op, ...a), `${op} ${JSON.stringify(a)}: nothing has changed`); };
const costOf = (W: Wedding, name: string): Cost => W.money.costs.find((c) => c.name === name) ?? assert.fail(`${name} is not on the list`);
const giverOf = (W: Wedding, name: string) => W.money.people.find((p) => p.name === name);
/** One thing done to a cost, by its name. */
const on = (name: string, op: string, ...a: unknown[]): Press => (p) => money(op, costOf(p.CORE.core.W, name).id, ...a)(p);
const open = (c: Cost) => c.pays.filter((p) => !p.paid);
/** The next payment of a cost, or the last one. */
const next = (W: Wedding, name: string): string => (open(costOf(W, name)).find((p) => !p.rest) ?? open(costOf(W, name))[0] ?? assert.fail(`${name}: all of it is paid`)).id;
const tick = (name: string): Press => (p) => money("payNow", next(p.CORE.core.W, name))(p);
const each = (...l: Press[]): Press => (p) => { for (const f of l) f(p); };
/** What a cost comes to, null when it has no price, what has been paid for it, and what is still to pay. */
const paidFor = (W: Wedding, name: string) => { const c = costOf(W, name); return [c.state, c.open ? null : c.amount, c.pays.filter((p) => p.paid).map((p) => p.amount), open(c).map((p) => (p.rest ? "the rest" : p.amount))]; };

test("what one of them has paid is still there, whatever the other one does to that cost at the same moment", async () => {
  const pays: Press = each(
    tick("Photography"), tick("Outfits"), tick("Flowers"), tick("Ceremony"), tick("Venue hire"), tick("Dinner and drinks"),
    on("Transport", "paidIn", { amount: 60_000 }), on("Cake", "paidIn", { amount: 45_000, name: "Aunt Rose" }), on("Music", "paidIn", { amount: 50_000 }),
  );
  const changes: Press = each(
    on("Photography", "price", 60_000), on("Outfits", "bill", { label: "Fitting", amount: 75_000, due: "2026-09-01" }), on("Flowers", "price", null), (p) => money("dropBill", next(p.CORE.core.W, "Ceremony"))(p), on("Venue hire", "off", 150_000),
    on("Dinner and drinks", "bill", { amount: 100_000, due: "2026-08-01" }), on("Transport", "off"), on("Cake", "price", 30_000), on("Music", "price", null),
  );
  const expected = {
    Photography: ["agreed", 90_000, [45_000, 45_000], []], // it can't cost less than what has been paid
    Outfits: ["agreed", 175_000, [100_000, 75_000], []], // the bill was for what is paid by now
    Flowers: ["agreed", null, [30_000, 90_000], []],
    Ceremony: ["agreed", 70_000, [35_000, 35_000], []],
    "Venue hire": ["agreed", 450_000, [150_000, 300_000], []], // nobody can say what they keep of money they didn't know of
    "Dinner and drinks": ["agreed", null, [643_000], []],
    Transport: ["agreed", 60_000, [60_000], []],
    Cake: ["agreed", 45_000, [45_000], []],
    Music: ["agreed", null, [50_000], []],
  };
  const names = Object.keys(expected);
  for (const [i, [first, second]] of ([[pays, changes], [changes, pays]] as const).entries()) for (const late of [false, true]) {
    const s = await two(760 + i), at = `${i ? "changed, and then paid" : "paid, and then changed"}${late ? ", an hour later" : ""}`;
    const W = await s.press(first, second, late, at);
    const is = Object.fromEntries(names.map((n) => [n, paidFor(W, n)])), dinner = costOf(W, "Dinner and drinks");
    if (dinner.head) is["Dinner and drinks"]![1] = null; // for each guest, so there is no sum to look at
    assert.deepEqual(is, expected, at);
    // Whose money it was, and on what day.
    assert.deepEqual(costOf(W, "Cake").pays[0]!.parts, [{ from: giverOf(W, "Aunt Rose")?.id, amount: 45_000 }], at);
    for (const n of names) for (const p of costOf(W, n).pays) assert.ok(p.paid && p.paid <= W.day.today && p.parts.reduce((m, x) => m + x.amount, 0) === p.amount, `${at}: ${n}`);
    assert.deepEqual((W.money.gone ?? []).map((g) => g.c.name), [], `${at}: nothing is on the list and off it`);
  }
});

test("when a press doesn't count because something has been paid, both read the same about it, and nobody that it was done", async () => {
  const presses: [string, Press, unknown][] = [
    ["Venue hire", on("Venue hire", "off", 150_000), ["agreed", 450_000, [150_000, 300_000], []]],
    ["Photography", on("Photography", "price", 60_000), ["agreed", 90_000, [45_000, 45_000], []]],
  ];
  const told = ({ mara, finn }: Both, name: string, at: string) => {
    const [his, hers] = [finn, mara].map((p) => p.heard.map((h) => h.line.split(/(?<=\.) /)[0]!).filter((x) => x.includes(name))), l = [...his!, ...hers!]; // the first sentence. Behind it stands how much more or less that is
    assert.ok(his!.length, `${at}: he hears why it isn't as he pressed it`);
    assert.equal(new Set(l).size, 1, `${at}: ${l.join(" | ")}`);
  };
  for (const [name, doesnt, expected] of presses) {
    for (const turned of [false, true]) for (const late of [false, true]) {
      const s = await two(768), at = `${name}${turned ? ", paid afterwards" : ""}${late ? ", an hour later" : ""}`;
      // It is Finn's press that doesn't count, whoever comes first.
      if (!turned) await s.press(tick(name), doesnt, late, at);
      else { if (late) s.mara.nav.onLine = false; doesnt(s.finn); await s.w.run(100); tick(name)(s.mara); await s.w.run(late ? HOUR : HEARD); s.mara.nav.onLine = true; s.mara.tell("online"); await s.w.run(HEARD); }
      assert.deepEqual(paidFor(await s.all(at), name), expected, at);
      told(s, name, at);
    }
    // He presses it just as an answer is on its way to him that has the payment in it. Then it is his page that puts the two together.
    const s = await two(769), at = `${name}, on his page`;
    let once = false;
    s.w.spy = (who, body) => { if (who === "finn" && !once && /"steps"/.test(body)) { once = true; doesnt(s.finn); } };
    tick(name)(s.mara);
    await s.w.run(1000);
    on("Music", "rename", "Band")(s.finn);
    await s.w.run(HEARD);
    assert.ok(once);
    assert.deepEqual(paidFor(await s.all(at), name), expected, at);
    told(s, name, at);
  }
});

test("both pay at the same moment: the same bill once, and everything else as well", async () => {
  for (const late of [false, true]) {
    const s = await two(764);
    const W = await s.press(each(tick("Photography"), on("Transport", "paidIn", { amount: 20_000 })), each(tick("Photography"), on("Transport", "paidIn", { amount: 10_000, name: "Granny" })), late, "both pay");
    assert.deepEqual(paidFor(W, "Photography"), ["agreed", 180_000, [45_000, 45_000], ["the rest"]]);
    assert.deepEqual([costOf(W, "Transport").amount, costOf(W, "Transport").pays.filter((p) => p.paid).map((p) => p.amount).sort()], [60_000, [10_000, 20_000]]);
    // One of them takes back what they did, and the other one's stays.
    for (let n = 0; n < 2; n++) undo(s.mara);
    await s.w.run(HEARD);
    assert.deepEqual(costOf(await s.all("taken back"), "Transport").pays.filter((p) => p.paid).map((p) => p.amount), [10_000]);
  }
});

test("one of them moves a family to the evening, or back, without having heard what somebody in it has just said: it comes out as if they had", async () => {
  /** What is said while he doesn't know of it: by the guests on their own page, or written down by Mara. Before that both have said yes, or nobody has said anything. */
  type Said = (s: Both, family: () => Household) => Promise<void>;
  const theirs = (say: Record<string, "yes" | "no">): Said => async (s, family) => { const h = family(); await byLink(s, h.id, { answers: Object.fromEntries(Object.entries(say).map(([n, v]) => [h.people.find((p) => p.first === n)!.id, v])) }); };
  const hers = (say: Record<string, "yes" | "no">): Said => async (s, family) => { for (const [n, v] of Object.entries(say)) guests("reply", family().people.find((p) => p.first === n)!.id, v)(s.mara); await s.w.run(SAVED); };
  const cases: [string, boolean, Said, Record<string, string | null>][] = [
    ["both say no after all", true, theirs({ Edda: "no", Bela: "no" }), { Edda: "no", Bela: "no" }],
    ["one of them says no", true, theirs({ Edda: "no" }), { Edda: "no", Bela: null }],
    ["Mara writes down that they can't come", true, hers({ Edda: "no", Bela: "no" }), { Edda: "no", Bela: "no" }],
    ["one says yes to the whole day, for the first time", false, theirs({ Edda: "yes" }), { Edda: null, Bela: null }],
  ];
  const to = (when: string): Press => (p) => guests("move", houseOf(p.CORE.core.W, "Edda").id, when)(p);
  const shape = (h: Household) => ({ invited: h.invited, aside: h.was && Object.keys(h.was.said).map((id) => h.people.find((p) => p.id === id)?.first).sort(), people: h.people.map((p) => [p.first, p.reply, p.how, p.on, p.before?.reply ?? null]), said: h.came.flatMap((c) => c.said).map((id) => h.people.find((p) => p.id === id)?.first).sort() });
  for (const [i, [what, answered, said, evening]] of cases.entries()) {
    const after = new Map<string, unknown>();
    // The first one is what it has to come to: he has heard it all before he presses.
    for (const way of ["heard", "not heard", "offline", "said after he pressed"]) for (const then of ["", "Undo", "the whole day again"]) {
      const s = await two(790 + i, (p) => { invite("Edda", "Bela")(p); guests("invited", houseOf(p.CORE.core.W, "Edda").id)(p); }), { finn, w } = s, family = () => houseOf(s.mara.CORE.core.W, "Edda");
      if (answered) { await byLink(s, family().id, { answers: Object.fromEntries(family().people.map((p) => [p.id, "yes"])) }); await w.run(HEARD); }
      if (way === "offline" || way === "said after he pressed") { finn.nav.onLine = false; if (way !== "offline") to("evening")(finn); await w.run(1000); }
      await said(s, family); await w.run(way === "heard" ? HEARD : 100);
      if (way !== "said after he pressed") to("evening")(finn);
      if (!finn.nav.onLine) { await w.run(HOUR); finn.nav.onLine = true; finn.tell("online"); }
      await w.run(HEARD);
      const W = await s.all(`${what}, ${way}`), h = houseOf(W, "Edda"), at = `${what}, ${way}`;
      assert.deepEqual([h.invited, Object.fromEntries(h.people.map((p) => [p.first, p.reply]))], ["evening", evening], at);
      if (then) { (then === "Undo" ? undo : to("day"))(finn); await w.run(HEARD); }
      const is = shape(houseOf(await s.all(`${at}, ${then}`), "Edda"));
      if (way === "heard") after.set(then, is); else assert.deepEqual(is, after.get(then), `${at}, ${then}`);
    }
    // He takes it back before he has heard what they have said since.
    for (const back of [undo, to("day")]) {
      const s = await two(795 + i, (p) => { invite("Edda", "Bela")(p); guests("invited", houseOf(p.CORE.core.W, "Edda").id)(p); }), { finn, w } = s, family = () => houseOf(s.mara.CORE.core.W, "Edda");
      if (answered) { await byLink(s, family().id, { answers: Object.fromEntries(family().people.map((p) => [p.id, "yes"])) }); await w.run(HEARD); }
      to("evening")(finn); await w.run(HEARD);
      await said(s, family); await w.run(100);
      back(finn); await w.run(HEARD);
      const h = houseOf(await s.all(`${what}, and he takes it back`), "Edda");
      const said1 = Object.fromEntries(h.people.map((p) => [p.first, p.reply]));
      assert.deepEqual([h.invited, said1], ["day", !answered ? { Edda: "yes", Bela: null } : { Edda: "no", Bela: evening.Bela === null ? "yes" : "no" }], `${what}, and he takes it back`);
    }
  }
});

/** The one does something, the other one something like it, and then the one presses Undo: when both have heard of everything, when neither has, and when one of them was offline for an hour. Either can be the first. */
const WAYS = ["both have heard", "at once", "the other one offline", "the one offline"] as const;
async function undone(seed: number, begin: Press, first: Press, then: Press, look: (W: Wedding, at: string) => void, after: (W: Wedding, at: string) => void, ways: readonly (typeof WAYS)[number][] = WAYS): Promise<void> {
  for (const turned of [false, true]) for (const way of ways) {
    const s = await two(seed, begin), { w } = s, [one, other] = turned ? [s.finn, s.mara] : [s.mara, s.finn], at = `${turned ? "Finn" : "Mara"} first, ${way}`;
    first(one); await w.run(HEARD);
    if (way === "both have heard") { then(other); await w.run(HEARD); undo(one); }
    else if (way === "at once") { then(other); await w.run(100); undo(one); }
    else {
      const [away, here, does, then2]: [Page, Page, Press, Press] = way === "the other one offline" ? [other, one, then, undo] : [one, other, undo, then];
      away.nav.onLine = false; does(away); await w.run(1000); then2(here); await w.run(HOUR); away.nav.onLine = true; away.tell("online");
    }
    await w.run(HEARD);
    look(await s.all(at), at);
    undo(other); await w.run(HEARD);
    after(await s.all(`${at}, and the other one as well`), at);
  }
}

test("one takes back the first cost that was taken off the list: the other one's is still there to be put back, with what was paid for it", async () => {
  const names = (W: Wedding) => (W.money.gone ?? []).map((g) => g.c.name), music = (c: Cost | undefined) => [c?.note, c?.pays.filter((p) => p.paid).map((p) => p.amount)];
  await undone(767, each(on("Music", "paidIn", { amount: 50_000 }), on("Music", "detail", "note", "Ask for the first dance.")), on("Cake", "off"), on("Music", "off", 0), (W, at) => {
    assert.deepEqual([names(W), costOf(W, "Cake").amount], [["Music"], 45_000], at);
    assert.deepEqual(music(W.money.gone![0]!.c), ["Ask for the first dance.", [50_000]], at);
  }, (W, at) => assert.deepEqual([names(W), music(costOf(W, "Music")), costOf(W, "Cake").amount], [[], ["Ask for the first dance.", [50_000]], 45_000], at));
});

test("one takes back whom they added to an invitation that has gone out: whoever the other one added still has to be asked", async () => {
  const add = (first: string): Press => (p) => guests("addPerson", houseOf(p.CORE.core.W, "Abel").id, { first })(p), waiting = (W: Wedding) => { const h = houseOf(W, "Abel"); return [where(W, "Abel"), (h.newIn ?? []).map((id) => h.people.find((p) => p.id === id)?.first ?? "nobody").join()]; };
  await undone(768, (p) => { invite("Abel")(p); guests("invited", houseOf(p.CORE.core.W, "Abel").id)(p); }, add("Ada"), add("Berta"),
    (W, at) => assert.deepEqual(waiting(W), ["Abel Berta", "Berta"], at), (W, at) => assert.deepEqual(waiting(W), ["Abel", ""], at));
});

test("one takes back the price for each person that they were the first to give: what the other one has made of it stays", async () => {
  await undone(769, () => {}, on("Cake", "heads", 900, 400), on("Cake", "heads", 1000, 400),
    (W, at) => assert.deepEqual(costOf(W, "Cake").head, { adult: 1000, child: 400 }, at), (W, at) => assert.ok(costOf(W, "Cake").amount, at), ["both have heard"]);
});

test("each takes a cost off the list, the first there is: both of them can be put back", async () => {
  for (const late of [false, true]) {
    const s = await two(766);
    const W = await s.press(on("Cake", "off"), each(on("Music", "detail", "note", "Ask for the first dance."), on("Music", "off")), late, "both take one off");
    assert.deepEqual((W.money.gone ?? []).map((g) => g.c.name).sort(), ["Cake", "Music"]);
    for (const { c } of W.money.gone!) money("putBack", c.id)(s.mara);
    await s.w.run(HEARD);
    const again = await s.all("both are back");
    assert.deepEqual([costOf(again, "Cake").amount, costOf(again, "Music").amount, costOf(again, "Music").note], [45_000, 220_000, "Ask for the first dance."]);
  }
});

/* ---------- the budget ---------- */

/** In euro: the budget, what the two of them give themselves, and by name what each of the others gives, and what of it is still to come. */
const budgetIn = (W: Wedding): Record<string, unknown> => {
  const { budget, people, costs } = W.money, euro = (n: number) => n / 100;
  const paid = (id: string) => costs.flatMap((c) => c.pays.filter((p) => p.paid).flatMap((p) => p.parts)).filter((x) => x.from === id).reduce((n, x) => n + x.amount, 0);
  const others = people.slice(1).map((p) => ({ p, gives: Math.max(p.promised ?? 0, paid(p.id)) })), all = others.reduce((n, x) => n + x.gives, 0);
  const come = people.flatMap((p, i) => p.gifts.filter((g) => !g.on).map((g) => [`${i ? p.name : "own"}, ${g.due ?? "some day"}`, euro(g.amount)]));
  return { budget: budget === null ? null : euro(budget), own: budget === null ? null : euro(budget - all), ...Object.fromEntries(others.map(({ p, gives }) => [p.name, euro(gives)])), ...Object.fromEntries(come) };
};
const undoMoney: Press = (p) => { p.wake("money"); p.M.Store.undo(); };
const euro = (n: number): number => n * 100;
const from = (name: string, amount: number, more: object = {}): Press => money("moneyIn", { amount: euro(amount), name, ...more });
const ownMoney = (amount: number, more: object = {}): Press => money("moneyIn", { amount: euro(amount), ...more });
const giver = (name: string, op: string, ...a: unknown[]): Press => (p) => money(op, giverOf(p.CORE.core.W, name)?.id, ...a)(p);

test("both add to the budget or take something out of it at the same moment: both sums are in it, and Undo takes back one of them", async () => {
  const mam = "Mara's mam", parents = "Finn's parents", day = "2026-09-01";
  /** What the first one does, what the second one does, and what is different then. */
  const cases: [string, Press, Press, Record<string, unknown>][] = [
    ["from two more people", from("Aunt Rose", 1000), from("Granny", 500), { budget: 26_000, "Aunt Rose": 1000, Granny: 500 }],
    ["their own money", ownMoney(1000), ownMoney(500), { budget: 26_000, own: 19_000 }],
    ["something less", money("moneyOut", { amount: euro(1000) }), money("moneyOut", { amount: euro(500) }), { budget: 23_000, own: 16_000 }],
    ["from the same person", from(mam, 1000), from(mam, 500), { budget: 26_000, [mam]: 5500 }],
    ["from the same person, on the same day", from(mam, 1000, { come: true, due: day }), from(mam, 500, { come: true, due: day }), { budget: 26_000, [mam]: 5500, [`${mam}, ${day}`]: 1500 }],
    ["it was in the budget already", from("Aunt Rose", 1000, { part: true }), ownMoney(500), { budget: 25_000, own: 17_000, "Aunt Rose": 1000 }],
    ["all of it, and then something more", money("setBudget", euro(30_000)), from("Aunt Rose", 1000), { budget: 31_000, own: 23_000, "Aunt Rose": 1000 }],
    ["all that they have themselves, and then something more", money("weGive", euro(20_000)), ownMoney(500), { budget: 27_500, own: 20_500 }],
    ["all that somebody gives, and then something more", giver(mam, "gives", euro(5000)), from(mam, 500), { budget: 26_000, [mam]: 5500 }],
    ["somebody who has just been taken off the list", giver(parents, "unhelp"), from(parents, 300, { come: true, due: day }), { budget: 21_800, [parents]: 300, [`${parents}, ${day}`]: 300 }],
  ];
  for (const late of [false, true]) {
    const s = await two(790), before = budgetIn(await s.is());
    for (const [what, first, second, more] of cases) {
      const at = `${what}${late ? ", an hour later" : ""}`;
      assert.deepEqual(budgetIn(await s.press(first, second, late, at, SAVED)), { ...before, ...more }, at);
      undoMoney(s.finn);
      await s.w.run(HEARD);
      undoMoney(s.mara);
      await s.w.run(HEARD);
      assert.deepEqual(budgetIn(await s.all(`${at}, and both take it back`)), before, `${at}, and both take it back`);
    }
  }
});

test("a sum that somebody types for all of it is the last word, also when the other one has just added something", async () => {
  const mam = "Mara's mam";
  const cases: [string, Press, Press, Record<string, unknown>][] = [
    ["the budget", from("Aunt Rose", 1000), money("setBudget", euro(30_000)), { budget: 30_000, own: 22_000, "Aunt Rose": 1000 }],
    ["their own", ownMoney(500), money("weGive", euro(20_000)), { budget: 27_000, own: 20_000 }],
    ["what one of the others gives", from(mam, 500), giver(mam, "gives", euro(5000)), { budget: 25_500, [mam]: 5000 }],
    ["how much of it is here", giver(mam, "gives", euro(9000)), giver(mam, "hereIs", euro(3000)), { budget: 29_500, [mam]: 9000, [`${mam}, some day`]: 6000 }],
  ];
  for (const [i, [what, first, second, more]] of cases.entries()) for (const late of [false, true]) {
    const s = await two(800 + i), before = budgetIn(await s.is()), at = `${what}${late ? ", an hour later" : ""}`;
    assert.deepEqual(budgetIn(await s.press(first, second, late, at, SAVED)), { ...before, ...more }, at);
  }
});

test("a wedding with no money in it yet: each types the first sum, and both are there", async () => {
  for (const late of [false, true]) {
    const s = await two(810, undefined, "empty"), at = late ? "an hour later" : "at once";
    const W = await s.press(ownMoney(10_000), from("Mam and Dad", 5000), late, at);
    assert.deepEqual(budgetIn(W), { budget: 15_000, own: 10_000, "Mam and Dad": 5000 }, at);
  }
});

/* ---------- the same thing, made by both ---------- */

test("both fill in the same line of a new wedding: it is there once, and has what each of them filled in", async () => {
  const cake = (o: object): Press => money("fillIn", "Cake", { amount: null, ...o }), cakes = (W: Wedding) => W.money.costs.filter((c) => c.name === "Cake");
  const cases: [string, Press, Press, object, number[]][] = [
    ["the same price", cake({ amount: 45_000 }), cake({ amount: 45_000 }), { amount: 45_000 }, []],
    ["what it costs, and who makes it", cake({ amount: 45_000 }), cake({ who: "The bakery" }), { amount: 45_000, who: "The bakery" }, []],
    ["who makes it, and what it costs", cake({ who: "The bakery" }), cake({ amount: 45_000 }), { amount: 45_000, who: "The bakery" }, []],
    ["two prices: the newer one counts", cake({ amount: 45_000 }), cake({ amount: 50_000 }), { amount: 50_000 }, []],
    ["each has paid some of it", cake({ amount: 45_000, paid: 10_000 }), cake({ amount: 45_000, paid: 5000 }), { amount: 45_000 }, [5000, 10_000]],
  ];
  for (const [i, [what, first, second, expected, paid]] of cases.entries()) for (const late of [false, true]) {
    const s = await two(820 + i, undefined, "empty"), at = `${what}${late ? ", an hour later" : ""}`;
    const W = await s.press(first, second, late, at), l = cakes(W);
    assert.equal(l.length, 1, at);
    assert.deepEqual(Object.fromEntries(Object.keys(expected).map((k) => [k, l[0]![k as keyof Cost]])), expected, at);
    assert.deepEqual(l[0]!.pays.filter((p) => p.paid).map((p) => p.amount).sort((a, b) => a - b), paid, at);
    assert.ok(W.money.people.length <= 1, `${at}: their own money is one line`);
  }
});

const MAM = "Mara's mam", PARENTS = "Finn's parents", AS_IT_WAS = { budget: 24_500, own: 17_500, [MAM]: 4000, [PARENTS]: 3000, [`${PARENTS}, 2026-09-01`]: 3000 };

test("somebody gives something, and has paid for something with it: that is one sum, also for a page that only hears of both later", async () => {
  const gives = from("Aunt Rose", 1000), pays = on("Flowers", "paidIn", { amount: euro(450), name: "Aunt Rose" }), is = { ...AS_IT_WAS, budget: 25_500, "Aunt Rose": 1000 };
  // Mara has changed something and is away. Finn does the one, and a while later the other. Then she takes hers back.
  const s = await two(840, on("Music", "price", euro(2000)));
  await s.w.run(HEARD); s.mara.nav.onLine = false;
  gives(s.finn); await s.w.run(HEARD); pays(s.finn); await s.w.run(HOUR);
  s.mara.nav.onLine = true; s.mara.tell("online"); await s.w.run(HEARD);
  assert.deepEqual(budgetIn(await s.all("she has heard of both")), is);
  undoMoney(s.mara); await s.w.run(HEARD);
  assert.deepEqual(budgetIn(await s.all("and takes hers back")), is);
  // He has done both offline, and she has done something in the meantime.
  const o = await two(841); o.finn.nav.onLine = false;
  gives(o.finn); await o.w.run(HEARD); pays(o.finn); on("Music", "price", euro(2000))(o.mara); await o.w.run(HOUR);
  o.finn.nav.onLine = true; o.finn.tell("online"); await o.w.run(HEARD);
  assert.deepEqual(budgetIn(await o.all("he did both offline")), is);
  undoMoney(o.finn); await o.w.run(HEARD);
  assert.deepEqual(budgetIn(await o.all("he takes the payment back")), is);
  undoMoney(o.finn); await o.w.run(HEARD);
  assert.deepEqual(budgetIn(await o.all("and what she gives")), AS_IT_WAS);
});

test("the day on which money comes is changed twice while somebody is offline: the last one counts", async () => {
  const some = { ...AS_IT_WAS, budget: 26_500, "Aunt Rose": 2000 }, comesOn = (day: string): Press => (p) => money("comesOn", giverOf(p.CORE.core.W, "Aunt Rose")!.gifts.find((g) => !g.on)!.id, day)(p);
  const s = await two(842, from("Aunt Rose", 2000, { come: true }));
  assert.deepEqual(budgetIn(await s.all("no day yet")), { ...some, "Aunt Rose, some day": 2000 });
  s.finn.nav.onLine = false;
  comesOn("2026-09-01")(s.finn); await s.w.run(HEARD); comesOn("2026-10-01")(s.finn); on("Music", "price", euro(2000))(s.mara); await s.w.run(HOUR);
  s.finn.nav.onLine = true; s.finn.tell("online"); await s.w.run(HEARD);
  assert.deepEqual(budgetIn(await s.all("he is back")), { ...some, "Aunt Rose, 2026-10-01": 2000 });
  undoMoney(s.finn); undoMoney(s.finn); await s.w.run(HEARD);
  assert.deepEqual(budgetIn(await s.all("he takes both back")), { ...some, "Aunt Rose, some day": 2000 });
});

test("both type the same sum, or one of them says that somebody gives nothing after all: the last one counts, and Undo of the other one never makes a sum that nobody has typed", async () => {
  const budget = (n: number) => money("setBudget", euro(n)), own = (n: number) => money("weGive", euro(n)), gives = (who: string, n: number) => giver(who, "gives", euro(n)), none = giver(PARENTS, "unhelp"), day = `${PARENTS}, 2026-09-01`;
  const { [PARENTS]: _gives, [day]: _come, ...without } = { ...AS_IT_WAS, budget: 21_500 };
  const cases: [string, Press, Press, Record<string, unknown>][] = [
    ["the budget", budget(25_000), budget(26_000), { ...AS_IT_WAS, budget: 26_000, own: 19_000 }],
    ["the budget, and their own money", budget(25_000), own(19_500), { ...AS_IT_WAS, budget: 26_500, own: 19_500 }],
    ["their own money", own(18_000), own(16_000), { ...AS_IT_WAS, budget: 23_000, own: 16_000 }],
    ["what her mam gives", gives(MAM, 5000), gives(MAM, 6000), { ...AS_IT_WAS, budget: 26_500, [MAM]: 6000 }],
    ["what his parents give, and then nothing", gives(PARENTS, 3500), none, without],
    ["nothing from his parents, and then something", none, (p) => { if (giverOf(p.CORE.core.W, PARENTS)) gives(PARENTS, 3500)(p); else from(PARENTS, 3500, { come: true, due: "2026-09-01" })(p); }, { ...AS_IT_WAS, budget: 25_000, [PARENTS]: 3500, [day]: 3500 }],
  ];
  for (const [i, [what, first, then, is]] of cases.entries()) for (const way of ["heard", "at once", "an hour later"]) {
    const s = await two(844 + i), at = `${what}, ${way}`;
    first(s.mara);
    if (way === "an hour later") { s.finn.nav.onLine = false; then(s.finn); await s.w.run(HOUR); s.finn.nav.onLine = true; s.finn.tell("online"); }
    else { await s.w.run(way === "heard" ? HEARD : SAVED); then(s.finn); }
    await s.w.run(HEARD);
    assert.deepEqual(budgetIn(await s.all(at)), is, at);
    undoMoney(s.mara); await s.w.run(HEARD);
    assert.deepEqual(budgetIn(await s.all(`${at}: she presses Undo`)), is, `${at}: she presses Undo`);
    s.mara.M.Store.redo(); await s.w.run(HEARD);
    assert.deepEqual(budgetIn(await s.all(`${at}: and Redo`)), is, `${at}: and Redo`);
  }
  // She has taken hers back already when he types his. Redo doesn't bring hers again, and what she did before it can still be taken back.
  const s = await two(850, each(from("Aunt Rose", 1000), budget(26_000)));
  undoMoney(s.mara); await s.w.run(HEARD); budget(27_000)(s.finn); await s.w.run(HEARD); s.mara.M.Store.redo(); await s.w.run(HEARD);
  assert.deepEqual(budgetIn(await s.all("Redo")), { ...AS_IT_WAS, budget: 27_000, own: 19_000, "Aunt Rose": 1000 });
  undoMoney(s.mara); await s.w.run(HEARD);
  assert.deepEqual(budgetIn(await s.all("Undo of what she did before")), { ...AS_IT_WAS, budget: 27_000, own: 20_000 });
});

test("she types a sum and closes the page, and an hour later he types another one: when she opens it again, Undo doesn't touch his", async () => {
  const here = (W: Wedding, name: string) => (giverOf(W, name)?.gifts ?? []).reduce((n, g) => n + (g.on ? g.amount : 0), 0) / 100;
  const cases: [string, Press, Press, Record<string, unknown>][] = [
    ["the budget", money("setBudget", euro(25_000)), money("setBudget", euro(26_000)), { budget: 26_000, own: 19_000 }],
    ["their own money", money("weGive", euro(18_000)), money("weGive", euro(19_000)), { budget: 26_000, own: 19_000 }],
    ["what her mam gives", giver(MAM, "gives", euro(5000)), giver(MAM, "gives", euro(6000)), { budget: 26_500, [MAM]: 6000 }],
    ["how much of her mam's is here", giver(MAM, "hereIs", euro(3500)), giver(MAM, "hereIs", euro(3000)), { [`${MAM}, some day`]: 1000 }],
    ["the budget, and he only adds something", money("setBudget", euro(25_000)), from("Aunt Rose", 1000), { budget: 25_500, "Aunt Rose": 1000 }],
  ];
  for (const [i, [what, first, then, undone]] of cases.entries()) {
    const s = await net.start(870 + i), disk = new Map<string, string>(), finn = await s.w.open("finn");
    let mara = await s.w.open("mara", disk);
    first(mara); await s.w.run(HEARD); mara.close(); await s.w.run(1000);
    then(finn); await s.w.run(HOUR);
    mara = await s.w.open("mara", disk); await s.w.run(HEARD);
    undoMoney(mara); await s.w.run(HEARD);
    const W = await s.is(); net.same([["the rows", W], ["mara", mara.CORE.core.still], ["finn", finn.CORE.core.still]], [mara, finn], s.w.nos, what);
    assert.deepEqual(budgetIn(W), { ...AS_IT_WAS, ...undone }, what);
    if (what.startsWith("how much")) assert.equal(here(W, MAM), 3000, what);
  }
});

test("a sum that was paid by mistake and isn't any more, while the other one does something else: nothing more is here than before", async () => {
  const venue = (p: Parameters<Press>[0]) => costOf(p.CORE.core.W, "Venue hire"), mistake: Press = (p) => {
    on("Venue hire", "paidIn", { amount: euro(1000), from: giverOf(p.CORE.core.W, PARENTS)!.id })(p);
    money("notPaid", venue(p).pays.findLast((x) => x.paid && x.amount === euro(1000))!.id)(p);
  };
  for (const late of [true, false]) {
    const s = await two(880), W = await s.press(on("Music", "price", euro(990), false), mistake, late, "a price, and a mistake");
    assert.deepEqual(budgetIn(W), AS_IT_WAS, late ? "offline" : "at once");
  }
});

test("one changes the day on which money comes and takes that back, offline: the day that the other one has set meanwhile stays", async () => {
  const day = (on: string): Press => (p) => { p.wake("money"); p.M.Store.change("comesOn", giverOf(p.CORE.core.W, "Aunt Rose")!.gifts.find((g) => !g.on)!.id, on); };
  const s = await two(881, from("Aunt Rose", 2000, { come: true, due: "2026-08-15" }));
  await s.press(day("2026-10-01"), each(day("2026-09-10"), undoMoney), true, "both");
  assert.equal(budgetIn(await s.is())["Aunt Rose, 2026-10-01"], 2000);
});

test("somebody has paid more than they give, and then something of their own is added, offline: nothing of it gets lost", async () => {
  const s = await two(882, money("weGive", 0)), rose: Press = (p) => on("Venue hire", "paidIn", { amount: euro(1500), from: giverOf(p.CORE.core.W, "Aunt Rose")!.id })(p);
  const his = each(from("Aunt Rose", 1000), rose, money("moneyIn", { amount: euro(500) }));
  const W = await s.press(on("Music", "price", euro(990), false), his, true, "both");
  assert.deepEqual([budgetIn(W).budget, budgetIn(W).own, budgetIn(W)["Aunt Rose"]], [9000, 500, 1500]);
});

test("one takes somebody off the list, and the other one writes that they have paid something: with Undo it is as much as before", async () => {
  for (const late of [true, false]) {
    const s = await two(883), at = late ? "offline" : "at once", paid: Press = (p) => on("Venue hire", "paidIn", { amount: euro(700), from: giverOf(p.CORE.core.W, PARENTS)!.id })(p);
    const W = await s.press(paid, giver(PARENTS, "unhelp"), late, at);
    assert.deepEqual([budgetIn(W).budget, budgetIn(W).own, budgetIn(W)[PARENTS]], [22_200, 17_500, 700], at);
    undoMoney(s.finn); await s.w.run(HEARD);
    const back = budgetIn(await s.all(`${at}, and he presses Undo`));
    assert.deepEqual([back.budget, back.own, back[PARENTS]], [24_500, 17_500, 3000], `${at}, and he presses Undo`);
  }
});

test("one says how much of their own money is here, and the other one, offline, what it is in all: with Undo of that, what is here stays", async () => {
  const s = await two(898);
  s.finn.nav.onLine = false; money("weGive", euro(21_639))(s.finn); await s.w.run(1000);
  giver("Our savings", "hereIs", euro(7253))(s.mara); await s.w.run(HOUR);
  s.finn.nav.onLine = true; s.finn.tell("online"); await s.w.run(HEARD);
  const here = async (at: string) => { const { budget, people } = (await s.all(at)).money, l = people[0]!.gifts, all = (on: boolean) => l.reduce((n, g) => n + (!!g.on === on ? g.amount : 0), 0) / 100; return { budget: budget! / 100, here: all(true), come: all(false) }; };
  assert.deepEqual(await here("both"), { budget: 28_639, here: 7253, come: 14_386 });
  undoMoney(s.finn); await s.w.run(HEARD);
  assert.deepEqual(await here("he presses Undo"), { budget: 24_500, here: 7253, come: 10_247 });
});

test("one says who has paid for something, and the other one takes back something else: what is still to come from them stays as they said", async () => {
  const s = await two(899), paidOne = (W: Wedding) => costOf(W, "Outfits").pays.find((p) => p.paid)!.id;
  on("Cake", "rename", "The cake")(s.finn); await s.w.run(HEARD);
  money("payer", paidOne(s.mara.CORE.core.W), giverOf(s.mara.CORE.core.W, PARENTS)!.id)(s.mara); await s.w.run(HEARD);
  undoMoney(s.finn); await s.w.run(HEARD);
  assert.deepEqual(budgetIn(await s.all("he takes back a name")), AS_IT_WAS);
});

test("one adds something or takes something out, and then the other one types what it is in all: that stays when the first one presses Undo", async () => {
  const budget = money("setBudget", euro(26_000)), rose = from("Aunt Rose", 1000), out = money("moneyOut", { amount: euro(500) });
  const cases: [string, Press, Press, Record<string, unknown>, Record<string, unknown>][] = [
    ["something out, and the budget", out, budget, { budget: 26_000, own: 19_000 }, { budget: 26_000, own: 19_000 }],
    ["Aunt Rose, and the budget", rose, budget, { budget: 26_000, own: 18_000, "Aunt Rose": 1000 }, { budget: 26_000, own: 19_000 }],
    ["Aunt Rose, and their own money", rose, money("weGive", euro(19_000)), { budget: 27_000, own: 19_000, "Aunt Rose": 1000 }, { budget: 26_000, own: 19_000 }],
    ["more from her mam, and what she gives", from(MAM, 500), giver(MAM, "gives", euro(6000)), { budget: 26_500, [MAM]: 6000 }, { budget: 26_500, [MAM]: 6000 }],
    ["less from his parents, and how much of theirs is here", giver(PARENTS, "gives", euro(1600)), giver(PARENTS, "hereIs", euro(2900)), { budget: 24_400, [PARENTS]: 2900, [`${PARENTS}, 2026-09-01`]: undefined }, { [`${PARENTS}, 2026-09-01`]: 100 }],
    ["the budget, and how much of her mam's is here", budget, giver(MAM, "hereIs", euro(2800)), { budget: 26_000, own: 19_000, [`${MAM}, some day`]: 1200 }, { [`${MAM}, some day`]: 1200 }],
  ];
  for (const [i, [what, first, then, both, undone]] of cases.entries()) for (const way of ["heard", "at once", "an hour later"]) {
    const s = await two(890 + i), at = `${what}, ${way}`;
    first(s.mara);
    if (way === "an hour later") { s.finn.nav.onLine = false; then(s.finn); await s.w.run(HOUR); s.finn.nav.onLine = true; s.finn.tell("online"); }
    else { await s.w.run(way === "heard" ? HEARD : SAVED); then(s.finn); }
    await s.w.run(HEARD);
    const is = (o: object) => JSON.parse(JSON.stringify({ ...AS_IT_WAS, ...o })) as unknown;
    if (way === "heard" && what.startsWith("less")) continue; // then he can't say that more is here than they give
    assert.deepEqual(budgetIn(await s.all(at)), is(both), at);
    undoMoney(s.mara); await s.w.run(HEARD);
    assert.deepEqual(budgetIn(await s.all(`${at}, and she presses Undo`)), is(undone), `${at}, and she presses Undo`);
  }
});

test("one gives a cost to somebody else and the first ones keep something, the other one corrects what was paid to them: it is said once, with the first ones", async () => {
  const swap = on("Flowers", "swap", { who: "Petal & Co", amount: euro(1500), kept: euro(245) }), paidOne = (W: Wedding) => W.money.costs.filter((c) => c.name === "Flowers").flatMap((c) => c.pays).find((p) => p.paid)!.id;
  const lines = (W: Wedding) => W.money.costs.filter((c) => c.name === "Flowers").map((c) => ({ who: c.who, state: c.state, kept: c.kept ?? null, paid: c.pays.filter((p) => p.paid).map((p) => [p.paid, p.amount, p.parts.map((x) => [W.money.people.find((y) => y.id === x.from)?.name, x.amount])]), back: (c.backTo ?? []).map((x) => [W.money.people.find((y) => y.id === x.from)?.name, x.amount]) }));
  for (const [i, [what, correct]] of ([
    ["the day", (p: Page) => money("payDay", paidOne(p.CORE.core.W), "2026-05-01")(p)],
    ["who paid", (p: Page) => money("payer", paidOne(p.CORE.core.W), null, "Aunt Rose")(p)],
    ["how much", (p: Page) => money("paySum", paidOne(p.CORE.core.W), euro(320))(p)],
  ] as [string, Press][]).entries()) {
    // As it comes out when the one has heard of the other: first what was paid, and then somebody else.
    const s = await two(860 + i); correct(s.finn); await s.w.run(HEARD); swap(s.mara); await s.w.run(HEARD);
    const after = await s.all(what), is = lines(after), sums = budgetIn(after);
    assert.deepEqual(is.map((c) => [c.who, c.state, c.kept, c.paid.length]), [["Petal & Co", "agreed", null, 0], ["Wild Stem", "cancelled", euro(245), 1]], what);
    const n = await two(863); swap(n.mara); await n.w.run(HEARD); const only = await n.all("nothing corrected"), alone = [lines(only), budgetIn(only)];
    for (const turned of [false, true]) for (const late of [false, true]) {
      const o = await two(864 + i), way = `${what}, ${turned ? "corrected first" : "somebody else first"}${late ? ", an hour later" : ""}`, W = await o.press(turned ? (p) => correct(p) : swap, turned ? swap : correct, late, way, SAVED);
      assert.deepEqual([lines(W), budgetIn(W)], [is, sums], way);
      // Whoever corrected it takes that back, and then it is with them as it was.
      undoMoney(turned ? o.mara : o.finn); await o.w.run(HEARD);
      const U = await o.all(`${way}, and Undo`);
      assert.deepEqual([lines(U), budgetIn(U)], alone, `${way}, and Undo`);
    }
  }
});

test("both change what a cost is, in different ways: the last price counts, as a whole", async () => {
  const price = (name: string, n: number | null) => on(name, "price", n === null ? null : euro(n)), heads = (n: number) => on("Dinner and drinks", "heads", euro(n), euro(40)), is = (c: Cost) => ({ price: c.open ? null : c.head ? "for each" : c.amount, each: c.head?.adult ?? null, state: c.state, paid: c.pays.filter((p) => p.paid).reduce((n, p) => n + p.amount, 0) });
  const flowers = { each: null, state: "agreed", paid: euro(300) }, dinner = { state: "agreed", paid: euro(1000) };
  const cases: [string, string, Press, Press, unknown][] = [
    ["no price, and then one", "Flowers", price("Flowers", null), price("Flowers", 1500), { ...flowers, price: euro(1500) }],
    ["one, and then no price", "Flowers", price("Flowers", 1500), price("Flowers", null), { ...flowers, price: null }],
    ["one for all of it, and then for each person", "Dinner and drinks", price("Dinner and drinks", 9000), heads(90), { ...dinner, price: "for each", each: euro(90) }],
    ["for each person, and then one for all of it", "Dinner and drinks", heads(90), price("Dinner and drinks", 9000), { ...dinner, price: euro(9000), each: null }],
    ["no price, and then for each person", "Dinner and drinks", price("Dinner and drinks", null), heads(90), { ...dinner, price: "for each", each: euro(90) }],
  ];
  for (const [i, [what, name, first, then, after]] of cases.entries()) for (const late of [false, true]) {
    // Something is paid already, and it is Finn who has paid it, so what Mara takes back can only be her price.
    const s = await two(870 + i), at = `${what}${late ? ", an hour later" : ""}`; on("Dinner and drinks", "paidIn", { amount: euro(1000) })(s.finn); await s.w.run(HEARD);
    assert.deepEqual(is(costOf(await s.press(first, then, late, at, SAVED), name)), after, at);
    undoMoney(s.mara); await s.w.run(HEARD);
    assert.deepEqual(is(costOf(await s.all(`${at}, and she takes hers back`), name)), after, `${at}, and she takes hers back`);
  }
});

test("one pays something for a cost that has no price yet, and the other one says what it costs: both are there, whoever is first", async () => {
  const pays = on("Transport", "paidIn", { amount: euro(300) }), price = on("Transport", "price", euro(900)), is = (c: Cost) => [c.state, c.open ? null : c.amount, c.pays.filter((p) => p.paid).map((p) => p.amount)];
  for (const [i, [what, first, then]] of ([["paid first", pays, price], ["the price first", price, pays]] as [string, Press, Press][]).entries()) for (const late of [false, true]) {
    const s = await two(884 + i, on("Transport", "price", null)), at = `${what}${late ? ", an hour later" : ""}`;
    assert.deepEqual(is(costOf(await s.press(first, then, late, at, SAVED), "Transport")), ["agreed", euro(900), [euro(300)]], at);
    // Whoever has typed the price takes it back. What was paid stays paid.
    undoMoney(first === price ? s.mara : s.finn); await s.w.run(HEARD);
    assert.deepEqual(is(costOf(await s.all(`${at}, and Undo of the price`), "Transport")), ["agreed", null, [euro(300)]], `${at}, and Undo of the price`);
  }
});

test("somebody has paid before their money came, and both add to the budget: no more of it has come than before", async () => {
  // Finn's parents have paid 1,000 of the 3,000 that they give, so 2,000 are still to come.
  const day = `${PARENTS}, 2026-09-01`, pays = on("Venue hire", "paidIn", { amount: euro(1000), name: PARENTS }), toCome = { ...AS_IT_WAS, [day]: 2000 };
  for (const [i, [what, first, then, more]] of ([
    ["both add something", from("Aunt Rose", 1000), ownMoney(500), { budget: 26_000, own: 18_000, "Aunt Rose": 1000 }],
    ["one of them types a sum", giver(MAM, "gives", euro(5000)), ownMoney(500), { budget: 26_000, own: 18_000, [MAM]: 5000 }],
  ] as [string, Press, Press, Record<string, unknown>][]).entries()) for (const late of [false, true]) {
    const s = await two(880 + i, pays), at = `${what}${late ? ", an hour later" : ""}`;
    assert.deepEqual(budgetIn(await s.press(first, then, late, at, SAVED)), { ...toCome, ...more }, at);
    undoMoney(s.finn); await s.w.run(HEARD); undoMoney(s.mara); await s.w.run(HEARD);
    const { [day]: come, ...rest } = budgetIn(await s.all(`${at}, and both take it back`)), { [day]: _, ...before } = AS_IT_WAS;
    assert.deepEqual([rest, [2000, 3000].includes(come as number)], [before, true], `${at}, and both take it back: ${String(come)}`); // 3,000 with 1,000 paid is 2,000 to come as well
  }
});

test("an open page from the release before gives a cost to somebody else: what was paid to the first ones comes back, or stays with them", async () => {
  for (const kept of [0, 50_000]) {
    const s = await two(851), W0 = asTyped(await s.is());
    on("Venue hire", "swap", { who: "The Old Mill", amount: euro(4000), kept })(s.finn);
    on("Venue hire", "detail", "note", "Ask about the garden.")(s.mara);
    const [hers, his] = [s.mara, s.finn].map((p) => diff(W0, asTyped(p.CORE.core.still)));
    const W = changedWedding(changedWedding(W0, hers!, false), his!, true), lines = W.money.costs.filter((c) => c.name === "Venue hire");
    assert.deepEqual(lines.map((c) => [c.state, c.who, c.pays.filter((p) => p.paid).map((p) => p.amount), (c.backTo ?? []).reduce((n, x) => n + x.amount, 0)]), [["agreed", "The Old Mill", [], 0], ...(kept ? [["cancelled", "The Orchard", [150_000], 100_000]] : [])], `they keep ${kept}`);
  }
});

test("an open page from the release before gives a new line an id of its own: it is put with the one that is there", async () => {
  const s = await two(828, undefined, "empty"), W0 = asTyped(await s.is()), fill = (paid: number): Press => each(money("fillIn", "Cake", { amount: 45_000, paid }), money("fillIn", "Flowers", { amount: 90_000 }));
  const [hers, his] = ([[s.mara, 10_000], [s.finn, 5000]] as const).map(([p, paid]) => { fill(paid)(p); return asTyped(p.CORE.core.still); });
  // As its page would have said it: with other ids, and with nothing about how much of the budget is new.
  let text = JSON.stringify(diff(W0, his!));
  for (const { id } of [...his!.money.costs, ...his!.money.people]) text = text.replaceAll(id, `${id.slice(0, 3)}${crypto.randomUUID()}`);
  const W = changedWedding(changedWedding(W0, diff(W0, hers!), false), JSON.parse(text) as Step[], true);
  assert.deepEqual(W.money.costs.map((c) => [c.name, c.amount, c.pays.filter((p) => p.paid).map((p) => p.amount)]), [["Flowers", 90_000, []], ["Cake", 45_000, [10_000, 5000]]]);
  assert.deepEqual([W.money.people.length, new Set(W.money.costs.flatMap((c) => c.pays.flatMap((p) => p.parts.map((x) => x.from)))).size], [1, 1]);
});

test("both write down the same person's money, or their own for the first time: that is one line, and Undo never makes two of it", async () => {
  const lines = (W: Wedding) => W.money.people.map((p) => p.name);
  for (const late of [false, true]) {
    const s = await two(830, undefined, "empty"), at = late ? "an hour later" : "at once";
    // Mara has done something after it, so what she takes back first is something else.
    const W = await s.press(each(from("Granny", 100), ownMoney(50)), each(from("granny ", 200), ownMoney(70)), late, at);
    assert.deepEqual(budgetIn(W), { budget: 420, own: 120, Granny: 300 }, at);
    undoMoney(s.mara);
    await s.w.run(HEARD);
    assert.deepEqual(budgetIn(await s.all(at)), { budget: 370, own: 70, Granny: 300 }, `${at}: she takes back the last thing`);
    undoMoney(s.finn); undoMoney(s.finn);
    await s.w.run(HEARD);
    const undone = await s.all(at);
    assert.deepEqual([budgetIn(undone), lines(undone)], [{ budget: 100, own: 0, Granny: 100 }, ["Our savings", "Granny"]], `${at}: and he all that he did`);
    s.mara.M.Store.redo();
    await s.w.run(HEARD);
    assert.deepEqual(budgetIn(await s.all(at)), { budget: 150, own: 50, Granny: 100 }, `${at}: and she does it again`);
  }
});

/** Something on Run sheet. */
const onTheDay = (op: string, ...a: unknown[]): Press => (p) => { p.wake("run"); assert.ok(p.Y.Store.change(op, ...a), `${op}: nothing has changed`); };
/** The run sheet, the same in the rows and on both pages. */
const runIn = async ({ is, mara, finn }: Both) => { const { run } = await is(); for (const p of [mara, finn]) assert.deepEqual(p.CORE.core.still.run, run, p.who); return run; };

test("each keeps something else off the page that goes with a link, one of them offline: both of it stays off", async () => {
  const s = await two(850);
  await s.press(onTheDay("along", "tables", false), onTheDay("along", "food", false), true, "an hour later");
  assert.deepEqual([...(await runIn(s)).without].sort(), ["food", "tables"]);
});

test("one takes back a thing of their own, and their page hasn't heard yet that the other one has saved something since: it is gone, and nothing is refused", async () => {
  const s = await two(851), family = s.families[0]!, own = ({ list }: Wedding["run"]) => list.filter((x) => x.id.startsWith("wr-")).map((x) => x.what);
  onTheDay("add", { what: "Granny's lift", at: 780 })(s.mara);
  await s.w.run(SAVED);
  net.write(s.finn, family, "They bring the cake");
  await s.w.run(SAVED);
  assert.deepEqual([own((await s.is()).run).length, net.noteOf(await s.is(), family), net.noteOf(s.mara.CORE.core.W, family) === "They bring the cake"], [1, "They bring the cake", false]);
  s.mara.wake("run"); s.mara.Y.Store.undo();
  await s.w.run(HEARD);
  const W = await s.all("she took hers back");
  assert.deepEqual([own(await runIn(s)), net.noteOf(W, family)], [[], "They bring the cake"]);
});

test("both add a table: each has a name and a place of its own, and whoever was seated at it still is", async () => {
  const table = (kind: string): Press => (p) => { p.wake("seating"); p.X.add(kind); }, back: Press = (p) => { p.wake("seating"); p.X.undo(); };
  for (const name of ["empty", "mara"] as const) for (const late of [false, true]) {
    const s = await two(840, undefined, name), at = `${name}${late ? ", an hour later" : ""}`, had = (await s.is()).room.tables.map((t) => t.id);
    const added = (W: Wedding) => W.room.tables.filter((t) => !had.includes(t.id));
    const l = added(await s.press(table("round"), table("round"), late, at));
    assert.equal(l.length, 2, at);
    assert.notEqual(l[0]!.name, l[1]!.name, at);
    assert.ok(Math.abs(l[0]!.x - l[1]!.x) >= 180 || Math.abs(l[0]!.y - l[1]!.y) >= 180, `${at}: neither stands on the other: ${l.map((t) => `${t.x} ${t.y}`)}`);
    // He takes his back, and does it again.
    const mine = l.find((t) => s.mara.CORE.core.W.room.tables.some((x) => x.id === t.id) && t.name === l[0]!.name)!;
    back(s.finn);
    await s.w.run(HEARD);
    assert.deepEqual(added(await s.all(at)).map((t) => t.name), [mine.name], `${at}: his is gone again`);
    s.finn.X.redo();
    await s.w.run(HEARD);
    assert.equal(new Set(added(await s.all(at)).map((t) => t.name)).size, 2, `${at}: and there again`);
  }
});
