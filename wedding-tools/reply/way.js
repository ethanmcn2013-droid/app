/* ===== the way of an answer =====
   A press is added to what waits, and that is on the phone (localStorage) before it is on its way. One sending at a time takes along all that waits. What comes back is the plan as the couple have it now, and what
   has arrived waits no longer. So it doesn't matter when the page is closed, how often something is sent, or whether the first of two gets there last: the same thing said twice changes nothing.
   With everything goes what this page has had from the server about it, and what it has sent about it before (seen). When it is something else by now, somebody else has said that in the meantime: it stays, and this page
   shows it. Two pages with the same link can be open on one phone, out of two messages: what waits belongs to the one that wrote it down last, and the other sends nothing until it is used again (moved, adopt)
     Store.S                     the plan as the couple have it, with what waits in it.    Store.change("send", household, x)   what reply.js calls for every answer
     Post.begin(w)               the plan from the server. true: this phone had something of its own to add, so the page has to be drawn
     Post.go(true)               send now, whatever the clock says.    Post.fresh()   is there anything new?    Post.keep()   remember what is typed, ticked and open */
const { Store, Post } = (() => {
  const KEY = window.__reply.key, ME = Math.random().toString(36).slice(2), HOUR = 36e5, copy = (x) => JSON.parse(JSON.stringify(x));
  let base = null, S = null, w0 = null, wait = {}, seen = {}, flying = null, timer = 0, next = 0, failed = 0, times = [], checked = 0, over = false, odd = 0, dirty = false, presses = 0, twin = false; const pressedAt = {}; // when each of them was pressed last
  const some = (x) => topicsOf(x).length > 0, again = () => { S = copy(base); if (some(wait)) CHANGE.send(S, HID, wait); }, here = (t) => t === "w" || w0.people.some((p) => p.id === t.slice(2));

  /* ---------- on the phone ---------- */
  let keeps = true, mark = null, written = 0; const raw = () => { try { return localStorage.getItem(KEY); } catch { return null; } }, moved = () => keeps && raw() !== mark;
  const read = () => { mark = raw(); try { return JSON.parse(mark) || {}; } catch { return {}; } };
  /* what waits there, whoever wrote it, less what is about somebody who isn't in this family any more */
  const mine = (k) => { const x = k.wait && typeof k.wait === "object" ? k.wait : {}; wait = without(x, topicsOf(x).filter((t) => !here(t))); seen = k.seen && typeof k.seen === "object" ? k.seen : {}; again(); };
  const adopt = () => { if (!moved()) return false; mine(read()); twin = true; return true; }; // twin: they have been at the other page, so what is new comes from there
  const atIt = () => { const g = UI.g; return !!(g.open || g.eats || Object.keys(g.picks).length || Object.keys(g.skip).length || Object.values(g.typed || {}).some((t) => t && t.trim())); }; // something is typed, ticked, open or put off
  const save = () => {
    if (moved()) return;
    try {
      if (some(wait) || atIt()) localStorage.setItem(KEY, mark = JSON.stringify({ by: ME, n: ++written, t: Date.now(), wait, seen, g: { ...UI.g, said: "", tries: [] } })); else if (mark !== null) { localStorage.removeItem(KEY); mark = null; }
      keeps = true;
    } catch { keeps = false; } // a private window, or a phone that is full
  };

  /* ---------- the line at the foot ---------- */
  let said = "", saidT = 0; const tell = (why) => {
    clearTimeout(saidT); if (why === said) return; const was = said; said = why; const e = $("#net"), t = netWords(why, S, keeps);
    if (t) $("span", e).innerHTML = t; document.documentElement.classList.toggle("says", !!t); if (!t) saidT = setTimeout(() => { $("span", e).textContent = ""; }, was && !still() ? 300 : 0);
    if (why === "sent") saidT = setTimeout(() => tell(""), 6000); if (why === "other") saidT = setTimeout(() => tell(""), 15000);
  };
  const stuck = () => said === "signal" || said === "busy";

  /* ---------- the plan ---------- */
  /* a new plan from the server. news: something in it wasn't on the screen. other: and they have to be told, because somebody else has said that, or because what they said here wasn't taken (kept) */
  const take = (w, kept = []) => {
    const had = factsOf(S), own = twin; twin = false; w0 = w; base = planOf(w); checked = Date.now(); wait = without(wait, topicsOf(wait).filter((t) => !here(t))); const l = topicsOf(wait); for (const t in seen) if (!l.includes(t)) delete seen[t]; again();
    const now = factsOf(S), g = UI.g; if (g.eats && !here("a:" + g.eats)) { g.eats = null; g.open = null; } for (const id in g.picks) if (!here("a:" + id)) delete g.picks[id];
    save(); const news = Object.keys(had).some((t) => t in now && had[t] !== now[t]); return { news, other: news && (!own || kept.length > 0) };
  };
  /* what has arrived waits no longer, unless it was pressed once more since */
  const arrived = (x, at) => { if (!w0.sample) wait = without(wait, topicsOf(x).filter((t) => pressedAt[t] === at[t])); };

  /* ---------- on its way ---------- */
  const ask = (o) => new Promise((yes, no) => {
    const body = o && JSON.stringify(o), stop = typeof AbortController === "function" ? new AbortController() : null, t = setTimeout(() => { stop?.abort(); no(new Error("too long")); }, 15000);
    fetch(location.pathname, { method: o ? "POST" : "GET", headers: { accept: "application/json", ...(o && { "content-type": "application/json" }) }, body, cache: "no-store", keepalive: !!o && body.length < 2e4, signal: stop?.signal }) // keepalive: it goes on when the page is closed. A browser takes 64 KB of that
      .then((r) => r.json()).then((r) => { clearTimeout(t); if (r && typeof r === "object" && ("ok" in r)) yes(r); else no(new Error("not an answer")); }, (e) => { clearTimeout(t); no(e); });
  });
  /* what goes with it: what this page has had about each of these, and from now on what it sends as well, because that may arrive without the page hearing of it */
  const withSeen = (x) => { const is = factsOf(S), had = {}; for (const t of topicsOf(x)) { const l = (seen[t] ||= []); had[t] = [...l]; if (!l.includes(is[t])) l.push(is[t]); if (l.length > 12) l.splice(1, 1); } return { say: x, seen: had }; };
  /* The server takes 20 in ten minutes from one link. The first ones go at once, and whoever changes their mind for the fifteenth time waits a little: it all goes together then, and at once when they leave */
  const gap = () => { const now = Date.now(); times = times.filter((t) => now - t < 6e5); return times.length < 8 ? 600 : times.length < 14 ? 5000 : 1e5; };
  const PAUSE = [2, 4, 8, 15, 30, 60], end = () => { over = true; wait = {}; seen = {}; UI.g = FRESH_G(); try { localStorage.removeItem(KEY); } catch { /* it keeps nothing */ } };
  const go = (now = false) => {
    clearTimeout(timer); if (flying || over) return;
    if (adopt()) { draw(); tell(""); if (!some(wait)) return; next = Date.now() + 6e4; now = false; } // another page on this phone has it now. Should it still be there in a minute, nobody is sending it
    if (!some(wait) || w0.sample && !dirty) return; const left = now ? 0 : next - Date.now(); if (left > 0) { timer = setTimeout(go, left); return; }
    const x = flying = copy(wait), at = { ...pressedAt }, body = withSeen(x); dirty = false; times.push(Date.now()); save();
    if (navigator.onLine === false) tell("signal"); const slow = setTimeout(() => { if (said !== "busy") tell("signal"); }, 3500);
    ask(body).then((r) => {
      clearTimeout(slow); flying = null;
      if (r.why === "gone") { end(); morph($("#root"), goneEl("lost")); drawn = false; tell(""); $("h1")?.focus(); return; }
      if (r.why === "over") { end(); base = planOf(r.plan); again(); tell(""); return draw(); } // the day has been
      if (moved()) return go(); // the other page has gone on from what waited here, and this is what stood before
      if (r.ok) { failed = odd = 0; next = Date.now() + gap(); arrived(x, at); const late = stuck(), { news, other } = take(r.plan, r.kept); if (news) draw(); tell(other ? "other" : late && !some(wait) ? "sent" : ""); return go(); }
      if (r.why === "limit") { next = Date.now() + 6e4; dirty = true; tell("busy"); return go(); }
      /* the couple have changed who is in this family. What is about the others goes again, and what can't be sent at all isn't tried for ever */
      if (r.plan) { if (++odd > 2) { wait = {}; seen = {}; } take(r.plan); dirty = true; draw(); tell("other"); next = Date.now() + 1000; return go(); }
      throw new Error(r.why);
    }).catch(() => { clearTimeout(slow); flying = null; if (over) return; dirty = true; next = Date.now() + PAUSE[Math.min(failed++, PAUSE.length - 1)] * 1000; tell(said === "busy" ? "busy" : "signal"); go(); });
  };
  const fresh = () => {
    if (adopt()) { save(); draw(); } if (flying || over || w0.sample || some(wait)) return go(true); if (!twin && Date.now() - checked < 15000) return; checked = Date.now(); const n = presses;
    ask().then((r) => { if (n !== presses || flying || some(wait) || over) return; if (r.ok) { const { other } = take(r.plan); draw(); if (other) tell("other"); } else if (r.why === "gone") { end(); morph($("#root"), goneEl("gone")); drawn = false; } }, () => {});
  };

  /* They leave. What was pressed while something else was on its way goes beside it: the server can tell which of the two came first by what each had seen */
  const leave = () => { if (over || moved()) return; save(); if (flying && JSON.stringify(flying) !== JSON.stringify(wait) && some(wait)) { const body = withSeen(wait); save(); ask(body).catch(() => {}); } else go(true); };
  addEventListener("online", () => go(true)); addEventListener("pageshow", (e) => { if (e.persisted) fresh(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") fresh(); else leave(); }); addEventListener("pagehide", leave);
  return {
    Store: {
      get S() { return S; },
      change(op, hid, x) {
        if (over) return; presses += 1; adopt(); const was = factsOf(S), waits = topicsOf(wait); CHANGE.send(S, hid, x); for (const t of topicsOf(x)) { pressedAt[t] = presses; if (!waits.includes(t)) seen[t] = [was[t]]; }
        for (const k in MAPS) if (x[k]) wait[k] = { ...wait[k], ...x[k] }; if ("note" in x) wait.note = x.note; dirty = true; save(); if (said === "other" || said === "sent") tell(""); go();
      },
    },
    Post: {
      begin(w) {
        w0 = w; base = planOf(w); S = copy(base); checked = Date.now(); if (S.day && S.today > S.day) { end(); return false; } const k = read(); if (mark === null) return false; mine(k); dirty = some(wait);
        /* what was typed, ticked and open an hour ago is still what they are at */
        if (k.g && Date.now() - k.t < HOUR) { Object.assign(UI.g, k.g); if (UI.g.eats && !here("a:" + UI.g.eats)) { UI.g.eats = null; UI.g.open = null; } for (const id in UI.g.picks) if (!here("a:" + id)) delete UI.g.picks[id]; }
        save(); return true;
      },
      go, fresh, keep: save,
    },
  };
})();
