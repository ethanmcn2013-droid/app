/* ===== the page takes over from the server's =====
   What the server drew is what this page draws, so nothing moves when it does. From then on it goes with the clock, with what she presses, and with what comes from the others */
const DATA = JSON.parse(document.getElementById("sheet").textContent), root = document.getElementById("root"), how = { keeps: !!(DATA.worker && navigator.serviceWorker) }, clockNow = () => new Date(Date.now() + (DATA.shift || 0)), minuteOf = (s) => HERS.minute(s, clockNow(), DATA.zone); let ends = false, back = null, sayT = 0, justT = 0, from = null;
const paint = (still) => { if (ends) return; const s = Way.sheet, off = Way.off, unseen = off && Way.waits && how.say && how.say.unseen; HERS.show(root, s, { now: minuteOf(s), today: HERS.today(clockNow(), DATA.zone), how: { ...how, off, waits: !!off && Way.lateWaits, ...(unseen && { say: { ...how.say, text: unseen } }) }, still: still === true }); behind(); };
/* what lies under something open can't be reached with the keyboard or with a reader */
const $ = (q) => root.querySelector(q), behind = () => { const open = !!how.open; for (const q of [".h-page", ".h-foot"]) { const e = $(q); if (e && e.inert !== open) e.inert = open; } };
/* the line over the foot. unseen: what it says instead for as long as the press is only on this phone */
const tellHer = (text, { undo, call, unseen } = {}) => { clearTimeout(sayT); back = undo || null; how.say = { text, undo: !!undo, call, unseen }; sayT = setTimeout(() => { how.say = null; back = null; paint(); }, call ? 14000 : 7000); }, hush = () => { clearTimeout(sayT); how.say = null; back = null; };
const LAST = ["That was your last one. Enjoy the rest of the day.", "That was your last one. Enjoy the party."];
const DO = {
  done(id) {
    const s = Way.sheet, x = s.list.find((y) => y.id === id), m = minuteOf(s); if (!x || m === null) return; if (x.done != null) { hush(); how.just = null; Way.press({ done: [id, null] }); return paint(); }
    const card = HERS.read(s, { now: m, today: s.day, how }).card; Way.press({ done: [id, m] }); clearTimeout(justT); how.just = card && card.id === id ? id : null; const left = Way.sheet.list.some((y) => y.mine && y.done == null);
    tellHer(left ? "Done." : LAST[m >= 1080 ? 1 : 0], { undo: () => { clearTimeout(justT); how.just = null; Way.press({ done: [id, null] }); }, unseen: "Done. It goes out when there is signal." }); paint(); if (how.just) justT = setTimeout(() => { how.just = null; paint(); const h = $(".h-card h2"); if (h && document.activeElement === document.body) h.focus({ preventScroll: true }); }, 950);
  },
  late(n) { const s = Way.sheet, m = minuteOf(s), was = s.late; if (m === null) return; const late = +n ? HERS.lateBy(+n, m) : null; Way.press({ late }); how.open = null; hush();
    /* the kitchen doesn't have this page. Dinner has moved, so that is whom to ring. Taking it back stands at the top, for as long as they are late */
    const x = Way.sheet.list.find((y) => y.id === "dinner" && y.done == null && y.at > m), call = x && !x.fixed && HERS.callOf(Way.sheet, x) || null, unseen = "Nobody else sees this yet. It goes out when there is signal.";
    if (late) tellHer(call ? `Dinner is at ${HERS.clock(x.at)} now.` : "Everybody who has this page sees it.", { call, unseen }); else tellHer("Back on time.", { undo: was && (() => Way.press({ late: { from: was.from, by: was.by } })), call: was && call, unseen });
    $(".h-page").scrollTo({ top: 0, behavior: "smooth" }); paint(); home(); },
  open(k, b) { from = k; how.open = k; how.find = ""; hush(); paint(); const h = $(".h-over h2"); if (h) h.focus({ preventScroll: true }); if (k === "day") { const b = $(".h-body"), n = b && b.querySelector(".h-row:not(.is-past)"); if (n) b.scrollTop = Math.max(0, n.offsetTop - b.offsetTop - 130); } },
  close() { how.open = null; how.find = ""; paint(); home(); },
  more(id) { how.more = how.more === id ? null : id; paint(); },
  undo() { const f = back; hush(); if (f) f(); paint(); },
}, home = () => { const b = from && $(`.h-foot [data-k="${from}"]`); if (b) b.focus({ preventScroll: true }); from = null; };
addEventListener("pointerdown", () => root.classList.add("by-hand"), true); addEventListener("keydown", (e) => { if (e.key === "Tab") root.classList.remove("by-hand"); }, true);
addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-h]"); if (!b) return; const [k, a] = b.dataset.h.split(":"); if (DO[k]) DO[k](a, b); });
addEventListener("input", (e) => { if (e.target.dataset && e.target.dataset.hType === "find") { how.find = e.target.value; paint(); } }); addEventListener("keydown", (e) => { if (e.key === "Escape" && how.open) DO.close(); });
Way.on((why) => { if (why === "gone") { ends = true; root.innerHTML = goneEl("gone"); const h = $("h1"); if (h) h.focus(); return; } if (why === "invalid" || why === "over" || why === "day") tellHer("That can\u2019t be changed any more. This is how it stands now."); paint(); });
/* it goes with the clock: once a minute, right after it has turned */
let minT = 0; const minuteT = () => { clearTimeout(minT); minT = setTimeout(() => { if (document.visibilityState === "visible") paint(); if (!ends) minuteT(); }, 60050 - (clockNow().getTime() % 6e4)); };
Way.begin(DATA); paint(); document.documentElement.classList.remove("wait"); minuteT();
/* and it can be opened where there is no signal (worker.js), when the app serves that */
if (DATA.worker && navigator.serviceWorker && window.caches) addEventListener("load", () => { navigator.serviceWorker.register(DATA.worker).then(() => navigator.serviceWorker.ready).then((r) => caches.has(window.__hers.key).then((has) => { if (!has && !ends) r.active.postMessage({ keep: location.href }); })).catch(() => 0); });
