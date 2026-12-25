import assert from "node:assert/strict";
import { test } from "node:test";
import type { RunAnswer, RunSheet } from "@/lib/wedding/tools/run-sheet";
import { GET, POST } from "@/app/day/[token]/route";
import { GET as reply } from "@/app/reply/[token]/route";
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
  // Everything of the wedding that is in it is the sheet, whatever else the sample has. What is empty in a line of the day is left out on the way, and so is `usual`, which only the couple's own page reads.
  const slim = (s: RunSheet) => ({ ...s, list: s.list.map((x) => Object.fromEntries(Object.entries(x).filter(([k, v]) => v !== null && v !== "" && v !== false && k !== "usual"))) });
  const { sheet, rev } = JSON.parse(/<script type="application\/json" id="sheet">([\s\S]*?)<\/script>/.exec(html)![1]!) as { sheet: RunSheet; rev: number };
  assert.deepEqual([sheet, rev], [slim(((await (await get("aoife", "", "application/json")).json()) as { sheet: RunSheet }).sheet), 1]);
  assert.doesNotMatch(html, /@(?:post|example|signal)\.|"group"|"ours"|"amount"|"budget"|"invited"/);
});

test("the page is drawn for where the phone seems to be, until the phone's own clock can say so", async () => {
  const off = async (zone?: string) => /<html[^>]* data-off="(-?\d+)"/.exec(await (await GET(new Request(url("aoife"), { headers: { accept: "text/html", ...(zone && { "x-vercel-ip-timezone": zone }) } }), at("aoife"))).text())?.[1];
  assert.equal(await off("Asia/Tokyo"), "540");
  assert.equal(await off("No/Where"), await off());
});

test("whoever makes the card of a link in a message gets the title and nothing of the page, here and on a guest's own page, and everybody else gets all of it", async () => {
  const cards = [
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0", // the second one is iMessage
    "WhatsApp/2.23.20.0 A", "WhatsApp/2", "TelegramBot (like TwitterBot)", "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)", "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)", "Twitterbot/1.0", "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko; Google-PageRenderer Google (+https://developers.google.com/+/web/snippet/)) Chrome/56.0.2924.87 Safari/537.36",
  ];
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)", android = (phone: string) => `Mozilla/5.0 (Linux; Android 14; ${phone}) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36`;
  const people = [
    "", `${iphone} Version/18.5 Mobile/15E148 Safari/604.1`, `${iphone} Mobile/15E148`, `${iphone} Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.30.109;FBDV/iPhone15,2]`, `${iphone} Mobile/15E148 Instagram 340.0.3.27.92`, `${iphone} Mobile/15E148 [LinkedInApp]/9.30`, `${iphone} Mobile/15E148 Twitter for iPhone/10.50`,
    android("SM-S921B; wv"), android("CUBOT NOTE 50"), `${android("Pixel 8; wv")} WhatsApp/2.24.13.77`, `${android("Pixel 8; wv")} Telegram-Android/10.14.5`, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Slack/4.39.90 Chrome/126.0.6478.61 Electron/31.0.1 Safari/537.36 Slack_SSB/4.39.90",
  ];
  const asks = async (way: typeof GET, token: string, agent: string, accept = "text/html", more = "") => { const r = await way(new Request(`https://app.example.test/x/${token}${more}`, { headers: { accept, "user-agent": agent } }), at(token)); return { r, text: await r.text() }; };
  for (const [way, token, title, inside, more] of [[GET, "aoife", /<title>[^<]*Mara and Finn/, /<script type="application\/json" id="sheet">/, ""], [reply, "825km8", /<title>[^<]*Mara and Finn/, /Holly/, "?calendar"]] as const) {
    for (const agent of cards) for (const where of new Set(["", more])) {
      const { r, text } = await asks(way, token, agent, "text/html", where);
      assert.deepEqual([r.status, r.headers.get("content-type"), r.headers.get("cache-control")], [200, "text/html; charset=utf-8", PRIVATE]);
      assert.match(text, title, agent); assert.match(text, /<meta property="og:image"/); assert.match(text, /<\/head>\n<body><\/body>\n<\/html>\n$/, agent); assert.doesNotMatch(text, /<script|<style/, agent);
    }
    for (const agent of people) assert.match((await asks(way, token, agent)).text, inside, agent);
    assert.equal((JSON.parse((await asks(way, token, cards[0]!, "application/json")).text) as { ok: boolean }).ok, true, "asked for JSON it is as it was");
  }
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
