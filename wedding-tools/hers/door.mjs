// Her page without the app, for looking and for the checks: the same page and the same rules, and the weddings are only in memory.
//   node wedding-tools/hers/door.mjs [port]     then open the address it names. Each of WEDDINGS has a page there: /day/aoife?at=14:31 is the page at 2:31 on the day, /day/aoife?day=2026-09-19 two weeks before
//   import { open } from "./door.mjs"           the same in a script: { url(name, { at, day }), weddings, log, net }. net.way: "ok", "lost" (nothing gets there), "limit", "unavailable" (the server can't just now), or "gone" (the link is off). net.short: a press is answered without the sheet. net.slow: how long an answer takes
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { make } from "./build.mjs"; import { rules } from "../engine.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), { Run, WEDDINGS: SAMPLES } = rules({ samples: true });
/* ---------- weddings ---------- */
const copy = (x) => JSON.parse(JSON.stringify(x)), mara = () => { const W = copy(Run.of(SAMPLES.mara())); return W; }, idOf = (W, name) => W.people.households.flatMap((h) => h.people).find((p) => `${p.first} ${p.last}`.trim() === name).id;
const give = (W, who, ...list) => { const id = idOf(W, who); if (!W.run.given.some((g) => g.id === id)) W.run.given.push({ id, name: who, on: "2026-09-12" }); for (const x of list) { const had = W.run.list.find((y) => y.id === x); if (had) had.who = [...new Set([...(had.who || []), id])]; else W.run.list.push({ id: x, who: [id] }); } return W; };
const both = (W = mara()) => give(give(W, "Aoife Byrne", "flowers", "dress", "photos", "cut"), "Liam Healy", "guests", "tables", "speeches");
/** [the wedding, who has the page] */
export const WEDDINGS = {
  aoife: () => [both(), "Aoife Byrne"], liam: () => [both(), "Liam Healy"],
  church: () => { const W = both(); W.run.list.push({ id: "ceremony", where: "St Kevin's Church, Glendalough" }, { id: "wr-1", what: "Granny's lift", at: "ceremony-60", long: 20, who: [idOf(W, "Rob Keane"), idOf(W, "Aoife Byrne")], note: "Rob has the keys. She likes to sit in front." }); return [W, "Aoife Byrne"]; },
  bare: () => { const W = copy(Run.of(SAMPLES.empty())); W.people = { ...W.people }; W.day = { ...W.day, couple: ["", ""], day: null, at: "", eveningAt: "", place: "", where: "" }; W.run.given.push({ id: "wr-9", name: "Aoife", on: "2026-09-12" }); return [W, "Aoife"]; },
  nothing: () => { const W = mara(); give(W, "Aoife Byrne"); return [W, "Aoife Byrne"]; },
  long: () => { const W = both(); W.day.couple = ["Maximiliana-Josephine", "Bartholomew"]; W.day.place = "The Old Rectory at Ballynahinch and Gardens"; const c = W.money.costs.find((x) => /flower/i.test(x.name)); c.who = "The Wild and Wonderful Flower Company of Enniskerry"; W.run.list.push({ id: "wr-2", what: "Everybody from Finn's side of the family walks down to the lake for the big picture", at: "ceremony+45", long: 25, who: [idOf(W, "Aoife Byrne"), idOf(W, "Liam Healy"), idOf(W, "Rob Keane")], where: "The lake, behind the walled garden", note: "Úna can't do the steps, so Rob brings her round by the lower path with the buggy. If it rains we do it in the barn, and the photographer knows. Bring the blankets from the hall." }); return [W, "Aoife Byrne"]; },
  late: () => { const W = both(); W.run.live = { on: W.day.day, done: { flowers: 604, dress: 772 }, late: { from: 857, by: 15 } }; return [W, "Aoife Byrne"]; },
  much: () => [give(both(), "Aoife Byrne", "hair", "cake", "photographer", "car"), "Aoife Byrne"],
  done: () => { const W = both(); W.run.live = { on: W.day.day, done: { flowers: 604, dress: 772, photos: 908, cut: 1183 }, late: null }; return [W, "Aoife Byrne"]; },
  off: () => { const W = both(); W.run.given = []; return [W, "Aoife Byrne"]; },
};
/* what leaves for her. Surnames are gone from it already, and the server copies it once more field by field */
export const leaves = (W, id) => Run.sheetOf(W, id);
const minutes = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
/** How far the page's clock is ahead of the real one: at a minute of a day. 1:00 to 5:59 of the wedding day is the night after it */
const ahead = (day, at, wedding) => { const m = minutes(at), night = day === wedding && m < 360 ? 1440 : 0, [y, mo, d] = day.split("-").map(Number); return new Date(y, mo - 1, d, 0, m + night, 5).getTime() - Date.now(); };

export const open = async ({ port = 0, weddings = WEDDINGS } = {}) => {
  await make(); const { makeHers } = await import(`../made/hers.js?${Date.now()}`), all = new Map(Object.entries(weddings).map(([k, f]) => { const [W, who] = f(); return [k, { W, id: (W.run.given.find((g) => g.name === who) || {}).id, rev: 1 }]; })), log = [], net = { way: "ok", slow: 0 }, fonts = path.join(process.env.WEDDING_APP || path.join(here, "../.."), "public/fonts");
  const server = http.createServer((q, a) => {
    const url = new URL(q.url, "http://x"), name = decodeURIComponent(url.pathname.split("/")[2] || ""), send = (status, type, body) => setTimeout(() => { a.writeHead(status, { "content-type": type, "cache-control": "no-store" }); a.end(body); }, net.slow), json = (status, o) => send(status, "application/json", JSON.stringify(o));
    if (url.pathname.startsWith("/fonts/")) { try { return send(200, "font/woff2", fs.readFileSync(path.join(fonts, path.basename(url.pathname)))); } catch { return send(404, "text/plain", ""); } }
    if (url.pathname === "/") return send(200, "text/html; charset=utf-8", `<meta name="viewport" content="width=device-width"><body style="font:17px/2 system-ui;padding:24px">${[...all.keys()].map((k) => `<p>${k}: ${["7:10", "10:05", "12:40", "14:31", "15:20", "17:40", "20:50", "0:40", "1:30"].map((t) => `<a href="/day/${k}?at=${t}">${t}</a>`).join(" ")} <a href="/day/${k}?day=2026-09-19">before</a> <a href="/day/${k}?day=2026-10-05">after</a>`).join("")}`);
    if (!url.pathname.startsWith("/day/")) return send(404, "text/plain", ""); if (name === "worker.js") return net.way === "lost" ? q.socket.destroy() : send(200, "text/javascript; charset=utf-8", makeHers().worker); const w = all.get(name), head = `<link rel="icon" href="data:,"><title>${w ? w.W.day.couple.join(" and ") : "The day"}</title>`; if (net.way === "lost") return q.socket.destroy();
    const sheet = w && net.way !== "gone" ? leaves(w.W, w.id) : null, asks = (q.headers.accept || "").includes("application/json");
    if (q.method === "GET" && !asks) { if (!sheet) return send(404, "text/html; charset=utf-8", makeHers().sorry("gone", head)); const day = url.searchParams.get("day") || sheet.day || "2026-07-16", at = url.searchParams.get("at") || "9:41", real = url.searchParams.has("real"); return send(200, "text/html; charset=utf-8", makeHers().screen(sheet, head, { rev: w.rev, worker: "/day/worker.js", zone: Intl.DateTimeFormat().resolvedOptions().timeZone, shift: real ? 0 : ahead(day, at, sheet.day) })); }
    if (!sheet) return json(404, { ok: false, why: "gone" }); if (net.way === "limit") return json(429, { ok: false, why: "limit" }); if (net.way === "unavailable") return json(503, { ok: false, why: "unavailable" }); if (q.method === "GET") return json(200, url.searchParams.get("rev") === String(w.rev) ? { ok: true, rev: w.rev } : { ok: true, rev: w.rev, sheet });
    let body = ""; q.setEncoding("utf8"); q.on("data", (d) => { body += d; }); q.on("end", () => { let o = null; try { o = JSON.parse(body); } catch { /* nonsense */ } log.push(o); const { ago, ...ask } = o || {}, W = Run.onDay(w.W, ask); if (!W) return json(409, { ok: false, why: "invalid", rev: w.rev, sheet: leaves(w.W, w.id) }); w.W = W; w.rev += 1; json(200, { ok: true, rev: w.rev, ...(!net.short && { sheet: leaves(W, w.id) }) }); });
  });
  await new Promise((yes) => server.listen(port, "127.0.0.1", yes)); const p = server.address().port, home = `http://127.0.0.1:${p}/`;
  return { home, url: (k, o = {}) => `${home}day/${k}${Object.keys(o).length ? `?${new URLSearchParams(o)}` : ""}`, weddings: all, log, net, close: () => new Promise((yes) => { server.closeAllConnections(); server.close(yes); }) };
};
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log((await open({ port: +process.argv[2] || 0 })).home);
