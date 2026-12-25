/* ===== the way there and back =====
   What she presses counts at once: it is on her screen and on her phone before it is on its way. One request at a time, the oldest press first. Without signal the presses wait here, and each says how old it is when it goes out, so the later press for one thing counts and not the later answer.
     GET  the same address with ?rev=12, accept: application/json     { ok: true, rev: 13, sheet }, and { ok: true, rev: 12 } alone when nothing is new
     POST { done: ["flowers", 604], ago: 900 }  or  { done: ["flowers", null] }  or  { late: { from: 857, by: 15 } }  or  { late: null }        { ok: true, rev, sheet }
     either of them may say { ok: false, why }:  "gone"  the link is off: everything kept here goes, and the page says so.   "limit"  too often: it waits a minute.   "invalid"  that can't be, "over"  the day has been, "day"  it isn't the day yet: this press is dropped, and how it stands comes along ({ rev, sheet }) or is asked for.   Anything else is the same as no signal: the press stays here and goes out later
     Way.sheet            the sheet as the server has it, with what waits in it.     Way.waits, Way.lateWaits   is any press still only here, and is the one that says they are late?     Way.off   "2:26" when there is no signal: then that was the last time
     Way.press(ask)       one press.     Way.begin(data)   what came with the page.     Way.fresh()   is there anything new?     Way.on(f)   f(why) after everything that is to be drawn. why: "gone", or why a press was refused */
const Way = (() => {
  const KEY = window.__hers.key, EVERY = 30e3, PAUSE = [3, 5, 10, 20, 30, 60], tell = [], none = () => ({ done: {}, late: null });
  let base = null, rev = null, heard = 0, wait = none(), flying = null, failed = 0, since = 0, timer = 0, shut = false, sheet = null;
  const some = () => !!wait.late || Object.keys(wait.done).length > 0, say = (why) => tell.forEach((f) => f(why));
  const again = () => { const done = {}; for (const id in wait.done) done[id] = wait.done[id].m; sheet = HERS.pressed(base, { done, late: wait.late ? wait.late.v : base.late }); };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ sheet: base, rev, heard, wait })); } catch { /* a private window, or a phone that is full: then it is only here */ } }, kept = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
  const newer = (a, b) => (typeof a === "number" && typeof b === "number" ? a > b : false);
  const take = (r) => { failed = 0; since = 0; heard = Date.now(); if (r.rev !== undefined) rev = r.rev; if (r.sheet) { base = r.sheet; for (const id in wait.done) if (!base.list.some((x) => x.id === id)) delete wait.done[id]; } again(); keep(); };
  const end = () => { shut = true; clearTimeout(timer); wait = none(); try { localStorage.removeItem(KEY); } catch { /* it keeps nothing */ } if (window.caches) caches.delete(KEY).catch(() => 0); say("gone"); };

  const ask = (body) => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12e3), p = fetch(location.pathname + (body || rev === null ? "" : `?rev=${encodeURIComponent(rev)}`), { method: body ? "POST" : "GET", headers: { accept: "application/json", ...(body && { "content-type": "application/json" }) }, body: body && JSON.stringify(body), cache: "no-store", credentials: "same-origin", keepalive: !!body, signal: stop.signal }).then((r) => r.json()).then((r) => { if (!r || typeof r !== "object" || !("ok" in r)) throw new Error("not an answer"); return r; }); p.then(() => clearTimeout(t), () => clearTimeout(t)); return { p, stop: () => stop.abort(), asks: !body }; };
  /* the oldest press */
  const oldest = () => { const l = Object.entries(wait.done).map(([id, w]) => ({ id, t: w.t, body: { done: [id, w.m] } })); if (wait.late) l.push({ id: null, t: wait.late.t, body: { late: wait.late.v } }); return l.sort((a, b) => a.t - b.t)[0]; };
  const gone = (one) => { if (one.id === null) { if (wait.late && wait.late.t === one.t) wait.late = null; } else if (wait.done[one.id] && wait.done[one.id].t === one.t) delete wait.done[one.id]; };
  const later = (ms) => { clearTimeout(timer); if (!shut && (some() || document.visibilityState === "visible")) timer = setTimeout(go, ms); };
  const miss = () => { flying = null; failed += 1; say(); later(PAUSE[Math.min(failed, PAUSE.length) - 1] * 1000); };
  const go = () => {
    clearTimeout(timer); if (shut || !base || flying) return; if (!since) { since = Date.now(); setTimeout(() => { if (since) say(); }, 4100); } const one = oldest(), old = one && Math.max(0, Math.round((Date.now() - one.t) / 1000)), mine = flying = ask(one && (old ? { ...one.body, ago: old } : one.body)), was = Way.off;
    mine.p.then((r) => {
      if (flying !== mine) return; flying = null; if (r.why === "gone") return end(); if (r.why === "limit") { since = 0; return later(6e4); } if (!r.ok && !/^(invalid|over|day)$/.test(r.why)) return miss();
      const had = JSON.stringify(sheet); if (one) { if (r.ok && !r.sheet) base = HERS.pressed(base, one.id === null ? { late: one.body.late } : { done: { [one.id]: one.body.done[1] } }); gone(one); } take(r); if (one && !r.sheet) rev = null; /* how it stands is asked for then */ if (!r.ok) say(r.why); else if (JSON.stringify(sheet) !== had || was) say(); later(some() || rev === null ? 150 : EVERY);
    }, () => { if (flying === mine) miss(); });
  };
  const now = () => { if (flying && flying.asks) { const f = flying; flying = null; f.stop(); } go(); };
  addEventListener("online", now); addEventListener("offline", () => { failed = Math.max(failed, 2); say(); }); addEventListener("pageshow", (e) => { if (e.persisted) now(); }); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { say(); now(); } else if (some()) now(); });
  return {
    get sheet() { return sheet; }, get waits() { return some(); }, get lateWaits() { return !!wait.late; },
    get off() { const old = Date.now() - heard > 4e4; if (!(navigator.onLine === false || failed > 1 || old && (failed || since && Date.now() - since > 4000))) return null; /* half a signal is none */ const when = (t) => HERS.there(new Date(t + (Way.shift || 0)), Way.zone), [d, m] = when(heard), h = HERS.clock(m), days = Math.round((Date.parse(when(Date.now())[0]) - Date.parse(d)) / 864e5); return days < 1 ? h : days < 2 ? `${h} yesterday` : `${h} on ${HERS.date(d)}`; },
    press(o) { const t = Date.now(); if (o.done) wait.done[o.done[0]] = { m: o.done[1], t }; else wait.late = { v: o.late, t }; again(); keep(); now(); },
    /* what came with the page, or what this phone had last when that is newer: the page itself may be from before (worker.js) */
    begin(d) { base = d.sheet; rev = d.rev; heard = Math.min(Date.now(), d.made || Date.now()); Way.shift = d.shift || 0; Way.zone = d.zone; const k = kept(); let mine = false; if (k && k.sheet) { if (newer(k.rev, rev) || typeof rev !== "number" && k.heard > heard) { base = k.sheet; rev = k.rev; heard = k.heard; mine = true; } if (k.wait && k.wait.done) wait = { ...none(), ...k.wait }; for (const id in wait.done) if (!base.list.some((x) => x.id === id)) delete wait.done[id]; } again(); keep(); later(mine || Date.now() - heard > 1e4 || some() ? 50 : 4e3); }, /* its first question comes after 4 seconds: for the app that is when somebody has opened it */
    fresh: now, on: (f) => tell.push(f),
  };
})();
