import assert from "node:assert/strict";
import { test } from "node:test";
import type { RunAnswer, RunSheet } from "@/lib/wedding/tools/run-sheet";
import { GET, POST } from "@/app/day/[token]/route";
import * as worker from "@/app/day/worker.js/route";
import { WEDDING_DAY_WORKER_PATH } from "@/lib/product-urls";

/**
 * The address of the run sheet's page as a phone meets it: GET for the page and
 * for the sheet as it is now, POST for a press. In demo mode, so nothing is
 * read from a database and nothing is written.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --import ./wedding-tools/reply/ready.mjs --import ./wedding-tools/hers/ready.mjs --test src/server/wedding/tools/day-route.test.ts
 */

process.env.SIGNAL_ACCESS_MODE = "demo";
const at = (token: string) => ({ params: Promise.resolve({ token }) }), url = (token: string, more = "") => `https://app.example.test/day/${token}${more}`;
const get = (token: string, more = "", accept = "text/html") => GET(new Request(url(token, more), { headers: { accept } }), at(token));
const post = (token: string, body: unknown) => POST(new Request(url(token), { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }), at(token));
const PRIVATE = "private, no-cache, no-store, max-age=0, must-revalidate";

test("the page is one whole document that nobody on the way keeps, and it asks nobody else for anything", async () => {
  const r = await get("aoife"), html = await r.text();
  assert.deepEqual([r.status, r.headers.get("content-type"), r.headers.get("cache-control"), r.headers.get("set-cookie")], [200, "text/html; charset=utf-8", PRIVATE, null]);
  assert.match(html, /^<!DOCTYPE html>\n<html lang="en"/);
  assert.match(html, /<meta name="robots" content="noindex/);
  assert.match(html, /<meta name="referrer" content="no-referrer">/);
  for (const [, address] of html.matchAll(/<(?:script|link|img|iframe)[^>]*(?:src|href)="([^"]*)"/g)) assert.match(address!, /^(?:\/(?!\/)|data:)/, "only the app itself");
  // Everything of the wedding that is in it is the sheet, whatever else the sample has.
  const { sheet, rev } = JSON.parse(/<script type="application\/json" id="sheet">([\s\S]*?)<\/script>/.exec(html)![1]!) as { sheet: RunSheet; rev: number };
  assert.deepEqual([sheet, rev], [((await (await get("aoife", "", "application/json")).json()) as { sheet: RunSheet }).sheet, 1]);
  assert.doesNotMatch(html, /@(?:post|example|signal)\.|"group"|"ours"|"amount"|"budget"|"invited"/);
});

test("the page is drawn for where the phone seems to be, until the phone's own clock can say so", async () => {
  const off = async (zone?: string) => /<html[^>]* data-off="(-?\d+)"/.exec(await (await GET(new Request(url("aoife"), { headers: { accept: "text/html", ...(zone && { "x-vercel-ip-timezone": zone }) } }), at("aoife"))).text())?.[1];
  assert.equal(await off("Asia/Tokyo"), "540");
  assert.equal(await off("No/Where"), await off());
});

test("what keeps the page on the phone lies beside the pages, and is the same for everybody", async () => {
  assert.match(await (await get("aoife")).text(), new RegExp(`"worker":"${WEDDING_DAY_WORKER_PATH}"`));
  const r = worker.GET();
  assert.deepEqual([r.status, r.headers.get("content-type")], [200, "text/javascript; charset=utf-8"]);
  assert.match(await r.text(), /addEventListener\("fetch"/);
});

test("a link that isn't one looks the same as any other, for the page, the sheet and a press", async () => {
  const pages = await Promise.all(["nothing", "x".repeat(43), "'", "%00", "Aoife"].map(async (token) => { const r = await get(token); return [r.status, r.headers.get("cache-control"), await r.text()]; }));
  for (const p of pages) assert.deepEqual(p, pages[0]);
  assert.equal(pages[0]![0], 404);
  assert.doesNotMatch(String(pages[0]![2]), /Mara|Finn/);
  for (const r of [await get("nothing", "", "application/json"), await get("nothing", "?rev=1", "application/json"), await post("nothing", { late: null })]) assert.deepEqual([r.status, r.headers.get("cache-control"), await r.json()], [404, PRIVATE, { ok: false, why: "gone" }]);
});

test("a press comes back with the sheet as it is then, and what isn't one isn't taken", async () => {
  const r = await post("aoife", { done: ["flowers", 604] }), is = (await r.json()) as RunAnswer;
  assert.deepEqual([r.status, r.headers.get("cache-control"), is.ok], [200, PRIVATE, true]);
  assert.equal("sheet" in is && is.sheet?.list.find((x) => x.id === "flowers")?.done, 604);
  for (const body of ["", "not json", "null", "[]", { done: ["flowers", 604], note: "x" }, { done: ["no-such-thing", 604] }, { say: {} }, `${JSON.stringify({ late: null })}${" ".repeat(1000)}`]) {
    const bad = await post("aoife", body), said = (await bad.json()) as RunAnswer;
    assert.deepEqual([bad.status, said.ok, "why" in said && said.why], [409, false, "invalid"], String(body).slice(0, 60));
  }
});

test("when the server can't answer, a phone hears nothing at all, so it keeps what was pressed", async () => {
  process.env.SIGNAL_ACCESS_MODE = "nonsense"; // not the demo any more, and there is no database behind this test
  const report = console.error;
  console.error = () => {};
  try {
    for (const r of [await get("s".repeat(43), "", "application/json"), await post("s".repeat(43), { late: null })]) assert.deepEqual([r.status, r.headers.get("cache-control"), await r.text()], [503, PRIVATE, ""]);
    const page = await get("s".repeat(43));
    assert.deepEqual([page.status, page.headers.get("content-type")], [503, "text/html; charset=utf-8"]);
  } finally {
    console.error = report;
    process.env.SIGNAL_ACCESS_MODE = "demo";
  }
});
