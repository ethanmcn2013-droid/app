// A guest's page without the app, for looking and for the checks: the same page and the same strict check, and the plans are only in memory.
//   node --import tsx --import ./src/test/register-server-only.mjs wedding-tools/reply/door.mjs [port]     then open the address it names. Each family of FAMILIES has a page there
//   import { open } from "./door.mjs"                          the same in a script: { url, plans, log, net }. net.way: "ok", "lost" (it never gets there), "late" (it gets there and the answer doesn't come back), or "limit". net.slow: how long an answer takes. net.pause: how long the page's own script is on its way after the first picture
import http from "node:http"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { readFileSync } from "node:fs"; import { make } from "./build.mjs";
await make(); const { makeReply } = await import("../made/reply.js"), { readSay, isOver } = await import("../../src/server/wedding/tools/reply.ts");

const DAY = { couple: ["Mara", "Finn"], called: null, host: null, day: "2026-10-03", place: "The Orchard", where: "County Wicklow", at: "2 o'clock", eveningAt: "8 o'clock", replyBy: "2026-08-14", today: "2026-07-16", late: false, invited: "day", note: null };
const person = (id, first, last = "", o = {}) => ({ id, first, last, child: false, plusOf: null, reply: null, diet: null, allergy: null, ate: false, needs: null, ...o });
/** Invented families: what the demo has, and what it never had. */
export const FAMILIES = {
  two: { ...DAY, people: [person("p1", "Aoife", "Byrne"), person("p2", "Rob", "Keane")] },
  one: { ...DAY, people: [person("p1", "Séamus", "Ó Conaill")] },
  brings: { ...DAY, people: [person("p1", "Theo", "Brady"), person("p2", "", "", { plusOf: "p1" })] },
  three: { ...DAY, people: [person("p1", "Gráinne", "Lynch"), person("p2", "Tadhg", "Lynch"), person("p3", "Rían", "Lynch", { child: true })] },
  nine: { ...DAY, people: ["Siobhán", "Declan", "Aoife", "Rob", "Ella", "Úna", "Pádraig", "Caoimhe", "Oisín"].map((n, i) => person(`p${i + 1}`, n, "Byrne", { child: i > 6 })) },
  evening: { ...DAY, invited: "evening", people: [person("p1", "Niamh", "Walsh"), person("p2", "Jack", "Moran")] },
  undated: { ...DAY, day: null, replyBy: null, people: [person("p1", "Aoife", "Byrne"), person("p2", "Rob", "Keane")] },
  bare: { ...DAY, couple: ["", ""], day: null, place: "", where: "", at: "", eveningAt: "", replyBy: null, people: [person("p1", "Aoife", "Byrne"), person("p2", "Rob", "Keane")] },
  called: { ...DAY, couple: ["", ""], called: "The Murphy wedding", place: "", at: "", replyBy: null, people: [person("p1", "Aoife", "Byrne"), person("p2", "Rob", "Keane")] },
  host: { ...DAY, couple: ["", ""], host: "Orla", people: [person("p1", "Aoife", "Byrne")] },
  over: { ...DAY, today: "2026-10-04", people: [person("p1", "Aoife", "Byrne", { reply: "yes", ate: true }), person("p2", "Rob", "Keane", { reply: "no" })] },
  none: { ...DAY, people: [person("p1", "Aoife", "Byrne", { reply: "no" }), person("p2", "Rob", "Keane", { reply: "no" })] },
  late: { ...DAY, today: "2026-09-20", late: true, people: [person("p1", "Aoife", "Byrne", { reply: "yes", ate: true })], note: "We can't wait" },
  polish: { ...DAY, couple: ["Małgorzata", "Łukasz"], people: [person("p1", "Zdzisław", "Brzęczyszczykiewicz"), person("p2", "Święta", "Żółć")] },
  arabic: { ...DAY, couple: ["ليلى", "عمر"], place: "قصر الورد", where: "دبلن", people: [person("p1", "محمد", "الأحمد"), person("p2", "فاطمة", "الأحمد")] },
  japanese: { ...DAY, couple: ["さくら", "健太"], people: [person("p1", "美咲", "山本"), person("p2", "蓮", "山本")] },
  unnamed: { ...DAY, people: [person("p1", "")] },
  sames: { ...DAY, people: [person("p1", "Séamus", "Murphy"), person("p2", "Séamus", "Kelly")] },
};
const copy = (x) => JSON.parse(JSON.stringify(x));
export const open = async ({ port = 0, families = FAMILIES } = {}) => {
  const plans = new Map(Object.entries(copy(families))), log = [], net = { way: "ok", slow: 0, pause: 0 }, fonts = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public/fonts");
  const server = http.createServer((q, a) => {
    const url = new URL(q.url, "http://x"), token = decodeURIComponent(url.pathname.split("/")[2] || ""), send = (status, type, body) => { a.writeHead(status, { "content-type": type, "cache-control": "no-store" }); a.end(body); }, json = (status, o) => send(status, "application/json", JSON.stringify(o));
    if (url.pathname.startsWith("/fonts/")) { log.push(url.pathname); try { return send(200, "font/woff2", readFileSync(path.join(fonts, path.basename(url.pathname)))); } catch { return send(404, "text/plain", ""); } }
    if (!url.pathname.startsWith("/reply/")) return url.pathname === "/" ? send(200, "text/html", [...plans.keys()].map((k) => `<p><a href="/reply/${k}">${k}</a>`).join("")) : send(404, "text/plain", "");
    if (q.method === "GET" && !q.headers.accept?.includes("application/json")) {
      const w = plans.get(token); if (!w) return send(404, "text/html; charset=utf-8", makeReply().sorry("gone")); if (url.searchParams.has("calendar")) return send(200, "text/calendar; charset=utf-8", makeReply().calendar(w).text);
      const html = makeReply().screen(w, `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>A guest's page</title>`), i = html.indexOf('<div id="ghosts">');
      if (!net.pause) return send(200, "text/html; charset=utf-8", html); a.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); a.write(html.slice(0, i)); return setTimeout(() => a.end(html.slice(i)), net.pause);
    }
    let body = ""; q.setEncoding("utf8"); q.on("data", (d) => { body += d; }); q.on("end", () => {
      const way = net.way; if (way === "lost") return q.socket.destroy(); if (way === "limit" && q.method === "POST") return json(429, { ok: false, why: "limit" });
      const w = plans.get(token); if (!w) return json(404, { ok: false, why: "gone" }); if (q.method === "GET") return json(200, { ok: true, plan: w });
      const input = JSON.parse(body), read = readSay(input, w.people); log.push(copy(input)); if (isOver(w)) return json(409, { ok: false, why: "over", plan: w }); if (!read) return json(409, { ok: false, why: "invalid", plan: w });
      const r = makeReply().send(w, read.say, read.seen); plans.set(token, r.w); if (way === "late") return q.socket.destroy(); setTimeout(() => json(200, { ok: true, plan: r.w, kept: r.kept, changed: r.changed }), net.slow);
    });
  });
  await new Promise((yes) => server.listen(port, "127.0.0.1", yes)); const at = server.address().port;
  return { url: (k) => `http://127.0.0.1:${at}/reply/${encodeURIComponent(k)}`, home: `http://127.0.0.1:${at}/`, plans, log, net, close: () => new Promise((yes) => { server.closeAllConnections(); server.close(yes); }) };
};
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log((await open({ port: +process.argv[2] || 0 })).home);
