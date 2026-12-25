/* ===== Home: the page =====
   UI is what the page is in, and draw(how) the only way to change what is seen: the view is made anew by the rules (model.js), and the number, the step, the picture and the foot are given it. The same once more moves nothing.
     how   "arrive"  the first visit of a day: the picture draws itself, under a second
           "still"   later the same day: it stands there, and only what is new since draws itself
           "change"  something was done: only that draws itself
           "come"    the day was set: the ring goes to its place, and the others come from it
   UI.view   UI.open  what stepped forward   UI.said  { text, undo, again } over the step   UI.asks  the question for the day stands there   UI.asleep  a new step came up under their finger and presses nothing yet   UI.calm  less motion   UI.at  where things stand */
const { UI, draw, START } = (() => {
  const UI = { view: null, open: null, said: null, asks: false, asleep: false, calm: false, at: null };
  let home = null, E = {}, pressed = 0, again = false, was = "", shape = "", hold = null, held = 0, keys = false, touch = false, busy = false, soon = 0;
  /* what this computer keeps of the last visit: the day, what was settled, the large number, and that they don't know the day yet */
  const read = () => { try { return JSON.parse(localStorage.getItem("home.last")) || {}; } catch { return {}; } }, keep = (o) => { try { localStorage.setItem("home.last", JSON.stringify({ ...read(), ...o })); } catch { /* full or shut: the next visit is a first one */ } };

  /* ---------- where things stand ----------
     By the width and the height of the page and nothing else: the first picture from the server is drawn with the same. The page is a pixel larger than the white on every side (--wt-edge), that is e */
  const measure = (W, H) => {
    const phone = W < 700, e = phone ? 0 : 1, h = H - 2 * e, big = !phone && h > 780, x = phone ? 20 : e + (W > 1502 ? 47 : 32), k = (phone ? 941 : W - 2 * x) / 1568, small = k < .9, ground = phone ? 672 : e + h - (big ? 196 : h < 640 ? 122 : 136);
    return { W, H, phone, big, small, x, k, n: phone ? 76 : 208 * (big ? Math.min(1.12, k) : Math.max(.6, k)), head: phone ? 26 : e + (big ? 34 : 22), next: phone ? 112 : e + (big ? 35 : 20), side: phone ? x : Math.min(x + (small ? 1042 : 1099) * k, W - x - 300), top: phone ? 342 : 0, ground, foot: phone ? ground + 74 : e + h - (big ? 98 : 36) };
  };
  const put = (at) => { for (const [n, v] of Object.entries({ x: at.x, k: at.k, n: at.n, w: at.W, "head-y": at.head, "next-x": at.side, "next-y": at.next, ground: at.ground, "foot-y": at.foot, h: at.phone ? at.foot : Math.max(at.H, at.foot + 37) })) home.style.setProperty(`--${n}`, n === "k" ? v.toFixed(4) : `${Math.round(v * 100) / 100}px`); };
  /* The words come first, the picture has the room under them (at.low: where they end). The table stands there, its candles reach 300 units over the line, and 322 when they are lit. A long step loses its second lines, and if that isn't enough the picture goes down and the page can be scrolled */
  const room = () => {
    const { at } = UI, c = home.classList; c.remove("tight", "low");
    if (at.phone) { at.next = Math.max(112, Head.low + 22); at.top = Math.max(342, UI.asks ? Head.low + 14 : at.next + Panel.size.high + 16); at.ground = at.top + 330; at.foot = at.ground + 74; return put(at); }
    if (UI.asks) { at.low = null; return; }
    const over = () => { const p = Panel.size; return at.next - at.ground + Math.max(p.wide + 4 + 322 * at.k, p.high + 8 + (p.reach > 270 * at.k ? 300 : 150) * at.k); };
    if (over() > 0) { c.add("tight"); const more = over(); if (more > 0) { c.add("low"); at.ground += more; at.foot += more; put(at); } } at.low = at.next + Panel.size.high + 12;
  };

  /* ---------- drawing ---------- */
  const draw = (how = "change", fresh) => {
    if (!home) return; clearTimeout(soon); soon = 0;
    const view = UI.view = HomeModel.of(CORE.W, CORE.core.home, { to: CORE.core.ways.to, pressed }), W = home.clientWidth, H = home.clientHeight, at = UI.at = measure(W, H), c = home.classList; UI.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    UI.asks = view.canDate && (again || (view.phase === "nodate" && !read().unknown)); if (UI.open && (UI.asks || (UI.open === "photo" ? !view.photo : !view.things.some((t) => t.id === UI.open)))) { UI.open = null; Stage.open(null); }
    c.toggle("phone", at.phone); c.toggle("small", at.small); c.toggle("open", !!UI.open); c.toggle("asks", UI.asks); c.toggle("calm", UI.calm); put(at);
    Head.show(view, UI); const other = Panel.show(view, UI); Foot.show(view, UI); room();
    const now = JSON.stringify(view) + UI.asks, form = [W, H, at.top, at.ground].join(), moved = form !== shape; if (moved && was) { shape = form; Stage.fit(); } shape = form; if (now !== was || how === "arrive" || how === "come") { was = now; Stage.show(view, how, fresh); }
    if (!UI.asks) keep({ day: view.today, settled: view.things.filter((t) => t.state === "settled").map((t) => t.id), big: view.head.big }); return other;
  };
  /* what changes by itself, or somewhere else: once, when everything that hangs together is through */
  const later = () => { if (!busy && !soon) soon = setTimeout(() => draw("change"), 0); };
  /* coming in. What was settled while they were away draws itself, and on another day the number comes down to today's */
  const arrive = () => { const had = read(), day = CORE.W.day?.today ?? null, first = !had.day || had.day !== day, fresh = had.settled ? HomeModel.of(CORE.W, CORE.core.home, { to: CORE.core.ways.to, pressed }).things.filter((t) => t.state === "settled" && !had.settled.includes(t.id)).map((t) => t.id) : []; draw(first ? "arrive" : "still", fresh); if (first && had.big && !UI.asks) Head.count(had.big); };

  /* ---------- pressing ----------
     A new step presses nothing until the mouse has really moved, the finger was away for a moment, or the key was let go: whoever presses twice would settle two things */
  const sleep = (on) => { UI.asleep = on; home?.classList.toggle("asleep", on); clearTimeout(held); }, wake = () => { hold = null; sleep(false); }, rest = (e) => { sleep(true); hold = e && !e.detail ? { key: true } : e && !touch ? { x: e.clientX, y: e.clientY } : { touch: true }; if (!hold.x && !hold.y) held = setTimeout(wake, 700); };
  const tell = () => { const { view } = UI, n = view.next, words = [UI.said && Panel.end(UI.said.text), n ? `${n.when}: ${Panel.end(n.title)}` : view.calm && Panel.end(view.calm.title)].filter(Boolean).join(" "); E.tell.textContent = ""; setTimeout(() => { E.tell.textContent = words; }, 60); };
  /* a step was done or taken back: the thing that it is about steps back into the row, so that one sees it drawn */
  const after = (r, e, undo) => { busy = false; UI.said = !r ? null : r.refused ? { text: r.refused } : undo ? { text: r.said } : { text: r.said, undo: !!ACTS.last }; if (undo && !r?.refused) UI.said = null; if (UI.open && !r?.refused) { UI.open = null; Stage.open(null); } Stage.hint(null); draw("change"); rest(e); Panel.focus(keys); tell(); };
  const run = (op, rect, e) => { if (UI.asleep) return; busy = true; const r = ACTS.run(op); if (!r?.refused) { pressed++; if (r?.thing && rect && !UI.calm) Stage.fly(rect, r.thing); } after(r, e); };
  const undo = (e) => { if (!ACTS.last) return; busy = true; const r = ACTS.undo(); if (!r?.refused) pressed = Math.max(0, pressed - 1); after(r, e, true); };
  const open = (id) => { UI.open = id ?? null; home.classList.toggle("open", !!UI.open); Stage.open(UI.open); };

  /* ---------- when is the day? ---------- */
  const { F } = Head, ask = (how, from) => { draw("change"); if (how) Head.spread(from); };
  const middle = (b) => b.getBoundingClientRect().x + b.offsetWidth / 2 - home.getBoundingClientRect().x, point = (b) => { if (!UI.at.phone) Stage.ring(b ? middle(b) : null); };
  const refocus = (q) => (home.querySelector(q) || home.querySelector(".ask h1"))?.focus({ preventScroll: true, focusVisible: keys });
  const date = async (b) => {
    if (UI.asleep || F.wait) return; F.wait = true; F.day = b.dataset.day; F.wrong = null; point(b); b.setAttribute("aria-pressed", "true"); const iso = F.day; let ok; busy = true; try { ok = await ACTS.date(iso); } catch { ok = "That couldn\u2019t be saved. Please try again."; } busy = F.wait = false; if (!home) return;
    const no = typeof ok === "string" ? ok : ok?.refused || (ok === false ? "That couldn\u2019t be saved. Please try again." : null); if (no) { F.day = null; F.wrong = no; draw("change"); return refocus(`[data-day="${iso}"]`); }
    again = false; keep({ unknown: false }); UI.said = { text: ok?.said || Head.said(iso), again: true }; draw("come"); Panel.focus(keys); tell();
  };
  const months = { year: (b) => { F.year = +b.dataset.year; F.month = null; ask(true); refocus('.years [aria-pressed="true"]'); }, months: () => { const m = F.month; F.month = null; ask(true); point(null); refocus(`[data-month="${m}"]`); },
    month: (b) => { const r = home.getBoundingClientRect(), from = (b.getBoundingClientRect().x - r.x) / r.width; F.month = +b.dataset.month; ask(true, from); hold = null; sleep(true); held = setTimeout(wake, 420); refocus(".along button:not(:disabled), .days button:not(:disabled)"); },
    unknown: () => { keep({ unknown: true }); again = false; F.wrong = null; draw("come"); refocus(".none .lnk, .next h2"); }, again: () => { again = true; UI.said = null; if (UI.view.day) { F.year = +UI.view.day.slice(0, 4); } draw("change"); home.scrollTop = 0; refocus(".along button, .months button"); } };

  const click = (e) => {
    const b = e.target.closest?.("button, a"); if (!b || !home.contains(b)) return; const d = b.dataset, { view } = UI;
    if ("press" in d) return run(view.next.do.op, Panel.pen(), e); if (d.pick) return run(view.next.choices[+d.pick].op, Panel.pen(), e); if ("undo" in d) return undo(e); if (d.open) return open(d.open);
    if (d.day) return void date(b); for (const k of ["year", "months", "month", "unknown", "again"]) if (k in d) return months[k](b);
  };
  /* an offer under the pointer is sketched in the picture, a date shows what it is about, a month lets the ring roll there */
  let over = null; const points = (e) => { const b = e.type === "pointerleave" || e.type === "focusout" ? null : e.target.closest?.(".pick, .menu [data-open], .along button"); if (b === over || (e.type === "focusin" && !keys)) return; const line = over?.closest(".along"); over = b; const n = UI.view.next; if (b?.closest(".along")) return point(b); if (line && !F.wait) point(null); Stage.hint(!b ? null : b.dataset.pick ? n?.choices?.[+b.dataset.pick]?.thing || n?.thing || null : b.dataset.open || null); };
  const down = (e) => {
    const a = document.activeElement; if (hold && !hold.key) wake(); /* they went over to the keyboard */ if (e.key === "Tab") tabs(true);
    if (e.key === "Escape" && !e.defaultPrevented) { if (UI.open) { open(null); e.preventDefault(); } else if (again) { again = false; draw("change"); Panel.focus(keys); } }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "z" && ACTS.last) { e.preventDefault(); undo({ detail: 0 }); }
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], row = step && a?.closest?.(".along, .days"); if (row && (Math.abs(step) === 1 || row.matches(".days"))) { const l = [...row.querySelectorAll("button:not(:disabled)")], to = l[l.indexOf(a) + step]; if (to) { e.preventDefault(); tabs(true); if (row.matches(".along")) { a.tabIndex = -1; to.tabIndex = 0; } to.focus({ preventScroll: true }); } }
  };
  const tabs = (on) => { keys = on; home?.classList.toggle("tab", on); };

  const START = () => {
    document.getElementById("root").innerHTML = `<main id="home"><div class="place"></div><header class="head"></header><section class="next" aria-label="What is next"></section><div class="along" role="group" aria-label="When is the day?"></div><nav class="foot" aria-label="Your wedding so far"></nav><p class="vh" aria-live="polite"></p></main>`;
    home = document.getElementById("home"); const $ = (q) => home.querySelector(q); E = { tell: $("[aria-live]") }; Head.put($(".head"), $(".along")); Panel.put($(".next")); Foot.put($(".foot"));
    UI.at = measure(home.clientWidth, home.clientHeight); put(UI.at); Stage.put($(".place"));
    /* what is pressed in the picture: a thing, its button in the row, a link */
    Object.assign(Stage.on, { open, act: (op, rect) => run(op, rect, last), go: (href) => CORE.core.ways.go(href) });
    let last = null; home.addEventListener("click", (e) => { last = e; keys = !e.detail && keys; }, true); home.addEventListener("click", click);
    home.addEventListener("pointerdown", (e) => { touch = e.pointerType !== "mouse"; tabs(false); }, true); home.addEventListener("pointermove", (e) => { if (hold && "x" in hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 5) wake(); }, true);
    for (const t of ["pointerover", "pointerleave", "focusin", "focusout"]) home.addEventListener(t, (e) => { if (t !== "pointerover" || e.pointerType === "mouse") points(e); });
    addEventListener("keydown", down); addEventListener("keyup", () => { if (hold?.key) wake(); }); let wait = 0; addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(() => draw("still"), 40); });
    /* another day has begun while it stood open */
    document.addEventListener("visibilitychange", () => { if (!document.hidden && UI.view && CORE.W.day?.today !== read().day && !UI.asks) arrive(); });
    new MutationObserver(() => Stage.fit()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    CORE.core.on(later); CORE.core.home.on(later); ACTS.on((r) => { if (r?.refused && !busy) { UI.said = { text: r.refused }; pressed = Math.max(0, pressed - 1); draw("change"); tell(); } else later(); });
    arrive(); document.fonts?.ready?.then?.(() => home && draw("still"));
  };
  /* for the frame: everything that moves is at its end, Undo from its own keys, and whether they get about with the keyboard */
  Object.assign(UI, { land: () => { home?.getAnimations?.({ subtree: true }).forEach((a) => { try { a.finish(); } catch { /* an endless one */ } }); Stage.land?.(); }, undo: () => undo({ detail: 0 }), keys: tabs, measure });
  return { UI, draw, START };
})();
