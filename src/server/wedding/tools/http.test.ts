import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import { TOOLS_ADDRESS, type SaveResult, type ToolsLinkAsk } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { SERVER_ACTION_BODY_LIMIT_BYTES } from "@/lib/upload-limit";
import { workspaces } from "../../db/schema";
import type { ToolsServer } from "./http";

/**
 * The address of the wedding tools: who gets an answer there, and which.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/http.test.ts
 */

let http: typeof import("./http");
let kit: typeof import("./stored.testkit");
let net: typeof import("./net.testkit");
let rules: typeof import("./rules");
let example: typeof import("./example.testkit").example;
let W: Wedding;
let now = 0;
let database: ToolsServer["database"];
let done = () => {};
before(async () => {
  [http, kit, net, rules, { example }] = await Promise.all([import("./http"), import("./stored.testkit"), import("./net.testkit"), import("./rules"), import("./example.testkit")]);
  const { db, cleanup } = await kit.seeded();
  done = cleanup;
  const sample = example("mara");
  now = Date.parse(`${sample.day.today}T12:00:00Z`) / 1000;
  await kit.asProject(db, kit.ONE, sample);
  await kit.putWedding(db, kit.ONE, sample, now);
  W = await kit.weddingIn(db, kit.ONE, "mara", now);
  database = db;
});
after(() => done());

/** What somebody gets for this. Without a person the sign-in service doesn't answer. */
async function ask(who: string | null, request: Request): Promise<Readonly<{ status: number; said: SaveResult & { W?: object } | null }>> {
  const back = await http.answerTools(request, { database, now, demo: false, who: async () => { if (who === null) throw new Error("user_2abc could not be found"); return who; } });
  assert.match(back.headers.get("cache-control") ?? "", /private, no-store/);
  return { status: back.status, said: await back.json() };
}
/** Somebody's answer is typed in. */
const press = (reply = "no") => {
  const p = W.people.households.flatMap((h) => h.people).find((p) => !p.reply)!;
  const h = W.people.households.find((h) => h.people.includes(p))!;
  const at = ["people", "households", h.id, "people", p.id];
  return { p, steps: [[["mark"], [crypto.randomUUID(), null, { nr: 1, was: [], said: {}, now: 0 }]], [[...at, "reply"], reply], [[...at, "how"], "told"], [[...at, "on"], W.day.today]] };
};
const replyOf = async (id: string) => (await kit.weddingIn(database, kit.ONE, "mara", now)).people.households.flatMap((h) => h.people).find((p) => p.id === id)!.reply;

test("who plans the wedding saves there, and asks what is new", async () => {
  const rev = await kit.revisionOf(database, kit.ONE);
  const { p, steps } = press("yes");
  const saved = await ask("mara", net.asPage({ project: kit.ONE, rev, steps }));
  assert.deepEqual([saved.status, saved.said?.ok && saved.said.rev], [200, rev + 1]);
  assert.equal(await replyOf(p.id), "yes");
  const news = await ask("finn", net.asPage({ project: kit.ONE, rev }));
  assert.deepEqual([news.status, (news.said as { rev?: number }).rev, Boolean(news.said?.W)], [200, rev + 1, true]);
  assert.deepEqual(await ask("finn", net.asPage({ project: kit.ONE, rev: rev + 1 })), { status: 200, said: null });
});

test("a family's reply link is turned off there, and a new one made: the page of the other one hears of both", async () => {
  const id = W.people.households[2]!.id;
  const linkOf = async () => ((await ask("finn", net.asPage({ project: kit.ONE, rev: -1 }))).said as unknown as { links: Record<string, string> }).links[id];
  const rev = await kit.revisionOf(database, kit.ONE);
  assert.deepEqual(await ask("mara", net.asPage({ project: kit.ONE, link: [id, "off"] } satisfies ToolsLinkAsk)), { status: 200, said: { ok: true, rev: rev + 1, links: { [id]: "" } } });
  assert.equal(await linkOf(), "");
  const anew = await ask("mara", net.asPage({ project: kit.ONE, link: [id, "new"] } satisfies ToolsLinkAsk));
  const address = anew.said?.ok ? anew.said.links?.[id] : null;
  assert.match(address ?? "", /\/reply\/[\w-]{20,}$/);
  assert.equal(anew.said?.ok && anew.said.rev, rev + 2);
  for (const link of [[id, "on"], ["wh-nobody", "off"], [], [7, "off"], "off", null, {}]) assert.equal((await ask("mara", net.asPage({ project: kit.ONE, link }))).said?.ok, false, JSON.stringify(link));
  assert.deepEqual([(await ask("aoife", net.asPage({ project: kit.ONE, link: [id, "off"] }))).said?.ok, await kit.revisionOf(database, kit.ONE)], [false, rev + 2]);
});

test("a stranger gets nothing and changes nothing, and it doesn't say whether the wedding is there", async () => {
  const { p, steps } = press();
  const [rev, was] = [await kit.revisionOf(database, kit.ONE), await replyOf(p.id)];
  const [real, made] = [await ask("aoife", net.asPage({ project: kit.ONE, rev, steps })), await ask("aoife", net.asPage({ project: "p-0000000000000000000099", rev, steps }))];
  assert.deepEqual([real.status, real.said?.ok, real.said?.ok === false && real.said.why], [200, false, "denied"]);
  assert.deepEqual(real, made);
  for (const project of [kit.ONE, "p-0000000000000000000099", "", 7, null]) assert.deepEqual(await ask("aoife", net.asPage({ project, rev: -1 })), { status: 200, said: null });
  assert.deepEqual([await replyOf(p.id), await kit.revisionOf(database, kit.ONE)], [was, rev]);
});

test("a wedding that can only be looked at is shown, and not changed", async () => {
  const { p, steps } = press();
  const [rev, was] = [await kit.revisionOf(database, kit.ONE), await replyOf(p.id)];
  await database.update(workspaces).set({ archivedAt: new Date(now * 1000) }).where(eq(workspaces.id, kit.ONE));
  try {
    const { status, said } = await ask("mara", net.asPage({ project: kit.ONE, rev, steps }));
    assert.deepEqual([status, said], [200, { ok: false, why: "denied", message: "That wasn’t saved. This wedding can only be looked at.", can: { edit: false, why: "archived" } }]);
    assert.deepEqual((await ask("mara", net.asPage({ project: kit.ONE, link: [W.people.households[2]!.id, "off"] }))).said, said, "nor is a family's link");
    const seen = (await ask("mara", net.asPage({ project: kit.ONE, rev: -1 }))).said as unknown as { W: Wedding; links?: object };
    assert.deepEqual([seen.W.people.households.length, seen.links], [W.people.households.length, undefined], "and nobody gets a guest's link with it");
  } finally {
    await database.update(workspaces).set({ archivedAt: null }).where(eq(workspaces.id, kit.ONE));
  }
  assert.deepEqual([await replyOf(p.id), await kit.revisionOf(database, kit.ONE)], [was, rev]);
});

test("a request from another site, or one that isn't JSON, is turned away before anybody asks who it is", async () => {
  const { steps } = press();
  const rev = await kit.revisionOf(database, kit.ONE);
  const body = { project: kit.ONE, rev, steps };
  const bare = new Request(`https://app.example${TOOLS_ADDRESS}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  for (const request of [net.asPage(body, { origin: "https://elsewhere.example" }), net.asPage(body, { origin: "null" }), net.asPage(body, { "content-type": "text/plain" }), net.asPage(body, { "content-type": "application/x-www-form-urlencoded" }), bare]) {
    let asked = false;
    const back = await http.answerTools(request, { database, now, demo: false, who: async () => { asked = true; return "mara"; } });
    assert.deepEqual([back.status, asked], [403, false]);
  }
  assert.equal(await kit.revisionOf(database, kit.ONE), rev);
});

test("what can't be read is refused, and what is too much says so", async () => {
  for (const body of ["", "{", "7", "null", "\"steps\""]) assert.equal((await ask("mara", net.asPage(body))).status, 400, body);
  const big = await ask("mara", net.asPage({ project: kit.ONE, rev: 0, steps: ["x".repeat(SERVER_ACTION_BODY_LIMIT_BYTES)] }, { "content-length": String(SERVER_ACTION_BODY_LIMIT_BYTES + 60) }));
  assert.deepEqual([big.status, big.said?.ok === false && big.said.why], [413, "refused"]);
  for (const steps of [null, {}, [1], [[["day", "couple"], ["A", "B"]]]]) assert.deepEqual((await ask("mara", net.asPage({ project: kit.ONE, rev: 0, steps }))).said?.ok, false, JSON.stringify(steps));
});

test("while nobody can say who it is, or the database doesn't answer, it isn't saved yet: nobody is told to sign in again, and no name is in what is logged", async () => {
  const lines: string[] = [];
  const { error, warn, log, info } = console;
  Object.assign(console, Object.fromEntries(["error", "warn", "log", "info"].map((k) => [k, (...a: unknown[]) => { lines.push(a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ")); }])));
  try {
    const { steps } = press();
    const nobody = await ask(null, net.asPage({ project: kit.ONE, rev: 1, steps }));
    assert.deepEqual(nobody, { status: 503, said: { ok: false, why: "away", message: "Not saved yet." } });
    const { db, client, cleanup } = await kit.seeded();
    client.close();
    const back = await http.answerTools(net.asPage({ project: kit.ONE, rev: 1 }), { database: db, now, demo: false, who: async () => "mara" });
    assert.equal(back.status, 503);
    cleanup();
  } finally {
    Object.assign(console, { error, warn, log, info });
  }
  assert.ok(lines.length >= 2, "both are in the log");
  assert.doesNotMatch(lines.join("\n"), new RegExp(`user_2abc|mara|${kit.ONE}`, "i"));
});

test("in the sample nothing is saved", async () => {
  const back = await http.answerTools(net.asPage({ project: kit.ONE, rev: 0, steps: press().steps }), { database, now, demo: true, who: async () => assert.fail("nobody is asked") });
  assert.deepEqual(await back.json(), { ok: false, why: "denied", message: "This is a sample wedding, so changes aren’t saved." });
  const link = await http.answerTools(net.asPage({ project: kit.ONE, link: [W.people.households[2]!.id, "off"] }), { database, now, demo: true, who: async () => assert.fail("nobody is asked") });
  assert.equal((await link.json()).why, "denied");
});

test("the first answer has all rules in it that a page needs", () => assert.deepEqual(rules.wrong(W), []));
