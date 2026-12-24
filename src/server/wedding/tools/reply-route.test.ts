import assert from "node:assert/strict";
import { test } from "node:test";
import { samplePlan, type GuestPlan } from "@wedding-tools/made/reply";
import { HOUSEHOLD_EXTRAS } from "@/lib/wedding/suite-demo";
import { DEMO_GUEST_LIST } from "@/server/wedding/guests-demo";
import { GET, POST } from "@/app/reply/[token]/route";

/**
 * The address a guest opens, as a browser meets it: GET for the page, for the
 * plan and for the calendar, POST for an answer. In demo mode, so nothing is
 * read from a database and nothing is written.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --import ./wedding-tools/reply/ready.mjs --test src/server/wedding/tools/reply-route.test.ts
 */

process.env.SIGNAL_ACCESS_MODE = "demo";
const [household, extra] = Object.entries(HOUSEHOLD_EXTRAS).find(([id]) => DEMO_GUEST_LIST.households.some((h) => h.id === id && h.guests.length > 1))!, CODE = extra.linkCode;
const at = (token: string) => ({ params: Promise.resolve({ token }) }), url = (token: string, more = "") => `https://app.example.test/reply/${token}${more}`;
const get = (token: string, more = "", accept = "text/html") => GET(new Request(url(token, more), { headers: { accept } }), at(token));
const post = (token: string, body: unknown) => POST(new Request(url(token), { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }), at(token));
const PRIVATE = "private, no-cache, no-store, max-age=0, must-revalidate";

test("the page is one whole document that nobody on the way keeps", async () => {
  const r = await get(CODE), html = await r.text();
  assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "text/html; charset=utf-8"); assert.equal(r.headers.get("cache-control"), PRIVATE); assert.equal(r.headers.get("set-cookie"), null);
  assert.match(html, /^<!DOCTYPE html>\n<html lang="en"/); assert.match(html, /<h1><bdi>Mara<\/bdi> and <bdi>Finn<\/bdi><\/h1>/); assert.match(html, /<title>Reply to Mara and Finn’s invitation<\/title>/);
  // nothing that it asks for itself but the icons: no script, no style and no letters from anywhere else
  assert.deepEqual([...html.matchAll(/<(?:script|link|img|iframe)[^>]*(?:src|href)="([^"]*)"/g)].map((m) => m[1]), ["/favicon.ico", "/icon", "/icon1", "/apple-icon"]);
  // and nobody of any other family
  const own = new Set(DEMO_GUEST_LIST.households.find((h) => h.id === household)!.guests.flatMap((g) => [g.firstName, g.lastName]));
  const plan = JSON.parse(/<script type="application\/json" id="plan">([\s\S]*?)<\/script>/.exec(html)![1]!) as GuestPlan, words = JSON.stringify(plan);
  for (const h of DEMO_GUEST_LIST.households) if (h.id !== household) { assert.ok(!words.includes(h.id)); for (const g of h.guests) { assert.ok(!words.includes(g.id)); if (g.firstName && !own.has(g.firstName)) assert.doesNotMatch(words, new RegExp(`"${g.firstName}"`)); } }
});

test("a link of the tools' own sample wedding opens that family's page, on the sample's own day", async () => {
  // Seán and Holly in Guests' sample, by the word that linkOf makes for them (wedding-tools/guests/say.js)
  const plan = samplePlan("825km8")!; assert.deepEqual(plan.people.map((p) => [p.first, p.last, p.reply]), [["Seán", "Kelly", null], ["Holly", "Brennan", null]]); assert.equal(plan.sample, true);
  const html = await (await get("825km8")).text(); assert.match(html, /Seán<\/bdi> and <bdi>Holly<\/bdi>, will you be there\?/); assert.doesNotMatch(html, /Rachel|Tierney|kelly@|post\.example|"group"|"ours"/);
  const r = await post("825km8", { say: { answers: { [plan.people[0]!.id]: "yes" } }, seen: {} }), is = (await r.json()) as { ok: boolean; changed: boolean; plan: GuestPlan }; assert.deepEqual([r.status, is.ok, is.changed, is.plan.people.map((p) => p.reply)], [200, true, true, ["yes", null]]);
});

test("a code that isn't one looks the same as any other: a page, a plan or an answer", async () => {
  const pages = await Promise.all(["nothing", "x".repeat(43), "'", "%00"].map(async (token) => { const r = await get(token); return [r.status, r.headers.get("cache-control"), await r.text()]; }));
  for (const p of pages) assert.deepEqual(p, pages[0]); assert.equal(pages[0]![0], 404); assert.match(String(pages[0]![2]), /This link isn’t in use/); assert.doesNotMatch(String(pages[0]![2]), /Mara|Finn/);
  assert.equal((await get("nothing", "", "application/json")).status, 404); assert.deepEqual(await (await get("nothing", "", "application/json")).json(), { ok: false, why: "gone" });
  const r = await post("nothing", { say: { note: "x" }, seen: {} }); assert.equal(r.status, 404); assert.deepEqual(await r.json(), { ok: false, why: "gone" });
  assert.equal((await get("nothing", "?calendar")).status, 404);
});

test("an answer comes back with the plan as it is then, and what doesn't fit isn't taken", async () => {
  const { plan } = (await (await get(CODE, "", "application/json")).json()) as { plan: GuestPlan }, id = plan.people[0]!.id;
  const r = await post(CODE, { say: { answers: { [id]: "no" }, note: "Sorry" }, seen: { [`a:${id}`]: [plan.people[0]!.reply ?? ""], w: [plan.note ?? ""] } });
  assert.equal(r.status, 200); assert.equal(r.headers.get("cache-control"), PRIVATE); const is = (await r.json()) as { ok: boolean; plan: GuestPlan }; assert.equal(is.ok, true); assert.equal(is.plan.people[0]!.reply, "no"); assert.equal(is.plan.note, "Sorry");
  for (const body of ["", "not json", "null", "[]", { say: { answers: { [id]: "maybe" } }, seen: {} }, { say: { answers: { "g-of-somebody-else": "yes" } }, seen: {} }, { say: { note: "x" } }, JSON.stringify({ say: { note: "x" }, seen: {} }) + " ".repeat(61_000)]) {
    const bad = await post(CODE, body), said = (await bad.json()) as { ok: boolean; why: string }; assert.equal(bad.status, 409, String(body).slice(0, 60)); assert.equal(said.ok, false); assert.equal(said.why, "invalid");
  }
});

test("the day, for the calendar on an iPhone", async () => {
  const r = await get(CODE, "?calendar"), text = await r.text(); assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "text/calendar; charset=utf-8"); assert.match(r.headers.get("content-disposition")!, /^inline; filename="wedding\.ics"; filename\*=UTF-8''Mara%20and%20Finn/); assert.match(text, /^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
});
