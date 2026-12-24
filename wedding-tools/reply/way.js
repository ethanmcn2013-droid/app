/* ===== the way of an answer =====
   A press is added to what waits, and that is on the phone (localStorage) before it is on its way. One sending at a time takes along all that waits. What comes back is the plan as the couple have it now, and what
   has arrived waits no longer. So it doesn't matter when the page is closed, how often something is sent, or whether the first of two gets there last: the same thing said twice changes nothing.
   With everything goes what this page has had on its screen about it (seen). When it is something else by now, somebody else has said that in the meantime: it stays, and this page shows it.
     Store.S                     the plan as the couple have it, with what waits in it.    Store.change("send", household, x)   what reply.js calls for every answer
     Post.begin(w)               the plan from the server. true: this phone had something of its own to add, so the page has to be drawn
     Post.go(true)               send now, whatever the clock says.    Post.fresh()   is there anything new?    Post.keep()   remember what is typed, ticked and open */
const { Store, Post } = (() => {
  const KEY = window.__reply.key, ME = Math.random().toString(36).slice(2), HOUR = 36e5, copy = (x) => JSON.parse(JSON.stringify(x));
  let base = null, S = null, w0 = null, wait = {}, seen = {}, flying = null, timer = 0, next = 0, failed = 0, times = [], checked = 0, over = false, odd = 0;
  const some = (x) => topicsOf(x).length > 0;

  /* ---------- on the phone ---------- */
  let keeps = true; const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
  const atIt = () => { const g = UI.g; return !!(g.open || g.eats || Object.keys(g.picks).length || Object.keys(g.skip).length || Object.values(g.typed || {}).some((t) => t && t.trim())); }; // something is typed, ticked, open or put off
  const save = () => {
    try {
      if (some(wait) || atIt()) localStorage.setItem(KEY, JSON.stringify({ by: ME, t: Date.now(), wait, seen, g: { ...UI.g, said: "", tries: [] } }));
      else { const k = read(); if (k && (k.by === ME || !some(k.wait || {}))) localStorage.removeItem(KEY); }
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
  const again = () => { S = copy(base); if (some(wait)) CHANGE.send(S, HID, wait); };
  /* a new plan from the server. known: what it was about was ours. Whoever isn't in it any more is let go of, also in what waits */
  const take = (w, ours = {}) => {
    const had = factsOf(S), ids = w.people.map((p) => p.id), there = (t) => t === "w" || ids.includes(t.slice(2)); w0 = w; base = planOf(w); checked = Date.now();
    const lost = topicsOf(wait).filter((t) => !there(t)); if (lost.length) wait = without(wait, lost); for (const t in seen) if (!topicsOf(wait).includes(t)) delete seen[t]; again();
    const now = factsOf(S), news = Object.keys({ ...had, ...now }).filter((t) => (had[t] || "") !== (now[t] || "")), g = UI.g; if (g.eats && !ids.includes(g.eats)) { g.eats = null; g.open = null; } for (const id in g.picks) if (!ids.includes(id)) delete g.picks[id];
    save(); return { news, other: news.length > 0 && !ours.quiet };
  };
  /* what has arrived waits no longer, unless they have pressed something else for it since */
  const arrived = (x) => { if (w0.sample) return; const l = []; for (const t of topicsOf(x)) { const k = Object.keys(MAPS).find((k) => MAPS[k] === t[0]), id = t.slice(2); if (t === "w" ? wait.note === x.note : wait[k]?.[id] === x[k][id]) l.push(t); } wait = without(wait, l); };

  /* ---------- on its way ---------- */
  const ask = (body) => new Promise((yes, no) => {
    const stop = typeof AbortController === "function" ? new AbortController() : null, t = setTimeout(() => { stop?.abort(); no(new Error("too long")); }, 15000);
    fetch(location.pathname, { method: body ? "POST" : "GET", headers: { accept: "application/json", ...(body && { "content-type": "application/json" }) }, body: body && JSON.stringify(body), cache: "no-store", keepalive: !!body, signal: stop?.signal })
      .then((r) => r.json()).then((r) => { clearTimeout(t); if (r && typeof r === "object" && ("ok" in r)) yes(r); else no(new Error("not an answer")); }, (e) => { clearTimeout(t); no(e); });
  });
  /* The server takes 20 in ten minutes from one link. The first ones go at once, and whoever changes their mind for the fifteenth time waits a little: it all goes together then, and at once when they leave */
  const gap = () => { const now = Date.now(); times = times.filter((t) => now - t < 6e5); return times.length < 8 ? 600 : times.length < 14 ? 5000 : 1e5; };
  const PAUSE = [2, 4, 8, 15, 30, 60], end = () => { over = true; wait = {}; seen = {}; UI.g = FRESH_G(); try { localStorage.removeItem(KEY); } catch { /* it keeps nothing */ } };
  const go = (now = false) => {
    clearTimeout(timer); if (flying || over || !some(wait) || (w0.sample && !flying && !dirty)) return; const left = now ? 0 : next - Date.now(); if (left > 0) { timer = setTimeout(go, left); return; }
    const x = flying = copy(wait), had = {}; for (const t of topicsOf(x)) had[t] = seen[t] || []; dirty = false; times.push(Date.now());
    if (navigator.onLine === false) tell("signal"); const slow = setTimeout(() => { if (said !== "busy") tell("signal"); }, 3500);
    ask({ say: x, seen: had }).then((r) => {
      clearTimeout(slow); flying = null; if (r.ok) { failed = odd = 0; next = Date.now() + gap(); arrived(x); const late = stuck(), { news, other } = take(r.plan); if (news.length) draw(); tell(other ? "other" : late && !some(wait) ? "sent" : ""); return go(); }
      if (r.why === "gone") { end(); morph($("#root"), goneEl("lost")); drawn = false; tell(""); $("h1")?.focus(); return; }
      if (r.why === "limit") { next = Date.now() + 6e4; tell("busy"); return go(); }
      if (r.why === "over") { end(); base = planOf(r.plan); again(); tell(""); return draw(); } // the day has been
      /* the couple have changed who is in this family. What is about the others goes again, and what can't be sent at all isn't tried for ever */
      if (r.plan) { if (++odd > 2) { wait = {}; seen = {}; } take(r.plan); dirty = true; draw(); tell("other"); next = Date.now() + 1000; return go(); }
      throw new Error(r.why);
    }).catch(() => { clearTimeout(slow); flying = null; if (over) return; dirty = true; next = Date.now() + PAUSE[Math.min(failed++, PAUSE.length - 1)] * 1000; tell(said === "busy" ? "busy" : "signal"); go(); });
  };
  let dirty = false;
  const fresh = () => { if (flying || over || some(wait) && !w0.sample || Date.now() - checked < 15000 || w0.sample) return go(true); checked = Date.now(); ask().then((r) => { if (flying || some(wait)) return; if (r.ok) { const { news } = take(r.plan); draw(); if (news.length) tell("other"); } else if (r.why === "gone") { end(); morph($("#root"), goneEl("gone")); } }, () => {}); };

  /* They leave. What was pressed while something else was on its way goes beside it: the server can tell which of the two came first by what each had seen */
  const leave = () => { if (over) return; save(); if (flying && JSON.stringify(flying) !== JSON.stringify(wait) && some(wait)) { const had = {}; for (const t of topicsOf(wait)) had[t] = seen[t] || []; ask({ say: wait, seen: had }).catch(() => {}); } else go(true); };
  addEventListener("online", () => go(true)); addEventListener("pageshow", (e) => { if (e.persisted) fresh(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") fresh(); else leave(); }); addEventListener("pagehide", leave);
  return {
    Store: {
      get S() { return S; },
      change(op, hid, x) {
        if (over) return; const was = factsOf(S); CHANGE.send(S, hid, x); const is = factsOf(S);
        for (const t of topicsOf(x)) { const l = (seen[t] ||= [was[t]]); if (!l.includes(is[t])) l.push(is[t]); }
        for (const k in MAPS) if (x[k]) wait[k] = { ...wait[k], ...x[k] }; if ("note" in x) wait.note = x.note; dirty = true; save(); if (said === "other" || said === "sent") tell(""); go();
      },
    },
    Post: {
      begin(w) {
        w0 = w; base = planOf(w); S = copy(base); checked = Date.now(); const k = read(); if (S.day && S.today > S.day) { end(); return false; } if (!k) return false;
        const ids = w.people.map((p) => p.id), mine = k.wait && typeof k.wait === "object" ? k.wait : {}; wait = without(mine, topicsOf(mine).filter((t) => t !== "w" && !ids.includes(t.slice(2)))); seen = k.seen || {}; again(); dirty = some(wait);
        /* what was typed, ticked and open an hour ago is still what they are at */
        if (k.g && Date.now() - k.t < HOUR) { Object.assign(UI.g, k.g); if (UI.g.eats && !ids.includes(UI.g.eats)) { UI.g.eats = null; UI.g.open = null; } for (const id in UI.g.picks) if (!ids.includes(id)) delete UI.g.picks[id]; }
        save(); return true;
      },
      go, fresh, keep: save,
    },
  };
})();
