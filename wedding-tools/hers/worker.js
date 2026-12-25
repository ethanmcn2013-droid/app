/* ===== where there is no signal at all =====
   It stands between the page and the net, so that her page opens in a field too, from the link or from the home screen. It keeps the page as it was last, on this phone only and under the name that says nothing about the link (first.js), and gives it out only when nothing comes for 3 seconds. The page then says from when it is, and asks again by itself.
   The app serves it beside the pages, at /day/worker.js, and a page starts it when it is told so: screen(sheet, head, { worker: "/day/worker.js" }). Without it everything else is the same.
   A link that was turned off: what was kept of it goes, here or in way.js, whoever hears of it first */
const nameOf = (p) => { let n = 2166136261, m = 5381; for (let i = 0; i < p.length; i++) { n = Math.imul(n ^ p.charCodeAt(i), 16777619); m = (m * 33 + p.charCodeAt(i)) | 0; } return "day-" + (n >>> 0).toString(36) + (m >>> 0).toString(36); };
const keep = async (p, a) => { if (a.ok && /html/.test(a.headers.get("content-type") || "")) await (await caches.open(nameOf(p))).put("page", a); else if (a.status === 404 || a.status === 410) await caches.delete(nameOf(p)); };
addEventListener("install", () => skipWaiting()); addEventListener("activate", (e) => e.waitUntil(clients.claim()));
addEventListener("fetch", (e) => {
  const q = e.request, u = new URL(q.url); if (q.mode !== "navigate" || q.method !== "GET" || u.origin !== location.origin) return; const net = fetch(q); e.waitUntil(net.then((a) => keep(u.pathname, a.clone())).catch(() => 0));
  e.respondWith((async () => { const kept = await caches.match("page", { cacheName: nameOf(u.pathname) }).catch(() => null); if (!kept) return net; const a = await Promise.race([net.catch(() => null), new Promise((yes) => setTimeout(yes, 3000, null))]); return a && a.status < 500 && a.status !== 429 ? a : kept; })());
});
/* the first time the page is there before this is */
addEventListener("message", (e) => { if (e.data && e.data.keep) { const u = new URL(e.data.keep, location.href); if (u.origin === location.origin) e.waitUntil(fetch(u.href, { credentials: "same-origin", headers: { accept: "text/html" } }).then((a) => keep(u.pathname, a)).catch(() => 0)); } });
