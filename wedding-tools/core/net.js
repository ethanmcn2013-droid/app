/* === net ===
   The same wedding on the server, for both of them and on every device they have. Only in the app: without DOOR (src/lib/wedding/tools/door.ts) nothing in here runs, and the wedding stays in this browser.
     B, R          the wedding as the server has it, and its number there
     Core.still    the wedding as it is here, without what Money only looks at
     sent          what is on its way: { mark, steps, rev, is }. is: the wedding with it. One at a time, and the next takes along whatever was done in between
   What happens, and what comes of it:
     a press       it counts here at once. A moment later what is different from B goes out, as steps (steps.js)
     an answer     B is what was sent. Or it is the wedding that came back, because somebody else had changed it as well: then theirs goes into the one here and into every version that is kept for Undo (Core.met), and what isn't sent yet stays on top
     a look        is there anything newer? When they come back to the window, and every 20 seconds for as long as it is seen
     no answer     the same again, with the same mark, so it never counts twice. Later each time, and at once when they are back or press something. After three seconds the line beside Undo says so, and says it when it is saved
     a no          what was sent is taken back, with a sentence. When it was more than one press each is sent by itself first, and only the one that can't be saved goes. If they may not change this wedding any more, everything that isn't saved goes
   What isn't saved yet is kept in this browser with the wedding (store.js), and goes out as soon as it is opened here again.
     Core.net.left()   the tools are being closed, and the page lives on. A promise: has anything been saved, once nothing is on its way any more
     Core.net.all(ms)  what isn't saved goes now, because somebody is logging out. A promise: is all of it saved, before so many milliseconds are over */
if (typeof DOOR !== "undefined" && DOOR) Core.net = (() => {
  const SOON = 400, LATEST = 1500, LATER = 5000, LATE = 3000, LIMIT = 15000, AGAIN = [2, 4, 8, 15, 30, 60], EVERY = 20000, RESTS = 30; // milliseconds, and AGAIN in seconds. RESTS: after so many looks without a press only every third is taken
  const OFF = "Not saved yet. It will be as soon as you are back online.", SLOW = "Not saved yet. Still trying.", OUT = "Not saved yet. Sign in again to save it.", DONE = "Everything is saved now.", ONLY = "This wedding can only be looked at.", LOST = `That wasn’t saved. ${ONLY}`;
  const uuid = () => { if (crypto.randomUUID) return crypto.randomUUID(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-"); };
  const clock = (f) => { let t = null, ms = 0; const c = { in: (n) => { clearTimeout(t); ms = n; t = setTimeout(() => { t = null; f(); }, n); }, off: () => { clearTimeout(t); t = null; }, again: () => { if (t !== null) c.in(ms); }, get on() { return t !== null; } }; return c; };
  let B = null, R = 0, sent = null, mark = uuid(), asking = 0, calls = 0, tries = 0, may = DOOR.first.can.edit; // mark: the next save's. It is kept before that goes out, so one whose answer was lost with its window is known again
  let pressed = false, careful = false, why = SLOW, told = null, saved = false, leaving = false, over = null, gone = false, pulling = 0, idle = 0, today = null;

  /* ---------- the way there ---------- */
  const post = (body, stays) => { const text = JSON.stringify({ project: DOOR.project, ...body }); return fetch(DOOR.at, { method: "POST", headers: { "content-type": "application/json" }, body: text, cache: "no-store", redirect: "manual", keepalive: stays && text.length < 3e4 }).then((r) => { if (r.type === "opaqueredirect" || r.status === 401) return { ok: false, why: "away", message: OUT }; if (!r.ok) throw Object.assign(new Error(`the server says ${r.status}`), { reached: true }); return r.json(); }); }; // keepalive: it goes on when the page is closed. A browser only takes 64 KB that way
  const way = DOOR.save ? DOOR : { save: (steps, rev) => post({ rev, steps }, true), pull: (rev) => post({ rev }) };
  /* what comes in waits until the mouse is up: nobody's table is taken out of their hand by somebody else's press */
  let down = false; const held = [], free = () => { down = false; hold.off(); for (const f of held.splice(0)) f(); }, hold = clock(free), quietly = (f) => { if (down) held.push(f); else f(); };
  addEventListener("pointerdown", () => { down = true; idle = 0; hold.in(LIMIT); }, true); for (const k of ["pointerup", "pointercancel"]) addEventListener(k, () => { if (down) hold.in(0); }, true); addEventListener("keydown", () => { idle = 0; }, true);

  /* ---------- what isn't saved yet ---------- */
  /* whether every name is shown is everybody's own affair, and what Seating only remembers goes along with the next thing they do */
  const MEMO = ["offer", "mine", "did", "queue"], counts = (l) => l.some(([p]) => p[0] !== "room" || !MEMO.includes(p[1])), every = (W, v) => (W.room.every === v ? W : { ...W, room: { ...W.room, every: v } });
  const here = () => every(Core.still, B.room.every), between = (a, b) => diff(asTyped(pick(a, PARTS)), asTyped(pick(b, PARTS))), rest = () => { const l = between(sent ? sent.is : B, here()); return pressed || counts(l) ? l : []; };
  const sum = ({ day, people, money, room }) => digest({ day: omit(day, ["couple", "called", "host", "day", "today", "cur"]), people, money, room }); // the same as in src/server/wedding/tools/save.ts
  /* one press after the other: the first version since B that is another one. They stand in the steps of Undo, and are mended as Undo does it (store.js) */
  const next = () => {
    const l = [Core.still]; for (const h of Core.back.filter((h) => !h.quiet).reverse()) { if (h.load || l.length > KEPT) break; l.unshift(settle({ ...l[0], ...h.keep })); }
    const L = l.map((W) => every(W, B.room.every)), last = L.at(-1); let i = L.findLastIndex((W) => PARTS.every((k) => W[k] === B[k])); if (i < 0) i = L.findLastIndex((W) => !counts(between(B, W))); if (i < 0) return last;
    for (const W of L.slice(i + 1, -1)) { const is = wrong(W).length ? settle(mend(W, { ...B, rev: 0 })) : W; if (counts(between(B, is))) return is; } return last;
  };
  const soon = clock(() => send()), latest = clock(() => send()), wait = clock(() => send()), limit = clock(() => miss(asking, SLOW)), keep = clock(() => Core.write()); // keep: the answer is written down in a quiet moment. Until then the browser knows the mark, and that is enough
  const say = (text) => { if (!over) Core.say(text); }, nag = () => { if (told !== why) { told = why; say(why); } }, late = clock(() => { if (!sent && !rest().length) return; Core.late = true; told = null; nag(); });

  /* ---------- sending ---------- */
  const send = () => {
    soon.off(); latest.off(); if (!B || !may) return; if (sent) { if (!asking) ask(); return; } const l = rest(); if (!l.length) return calm();
    const is = careful ? next() : here(); sent = { mark, steps: careful ? between(B, is) : l, rev: R, is, one: careful }; mark = uuid(); pressed = false; tries = 0; ask();
  };
  const ask = () => {
    const { mark, steps, rev, is } = sent, n = asking = ++calls, no = (e) => quietly(() => miss(n, e?.reached ? SLOW : OFF)); wait.off(); limit.in(LIMIT);
    if (over && !Core.own) { sent = null; return calm(); } // the tools are open again, and what wasn't saved is in there
    if (navigator.onLine === false) return no(); try { way.save(JSON.parse(JSON.stringify([[["mark"], [mark, sum(is)]], ...steps])), rev).then((r) => quietly(() => answer(mark, r, n)), no); } catch (e) { no(e); }
  };
  const miss = (n, words) => { if (!n || asking !== n) return; asking = 0; limit.off(); why = words; wait.in(AGAIN[Math.min(tries++, AGAIN.length - 1)] * 1000); if (Core.late) nag(); };
  const answer = (m, r, n) => {
    if (sent?.mark !== m) return; if (!r?.ok && !/^(denied|refused)$/.test(r?.why)) return miss(n, r?.message && r.message !== "Not saved yet." ? r.message : SLOW);
    const s = sent; asking = 0; limit.off(); wait.off(); sent = null; tries = 0; if (!r.ok) return no(s, r);
    saved = true; if (r.links) Core.links = r.W ? r.links : { ...Core.links, ...r.links };
    try { if (r.W) news(r.W, r.rev, s.is); else { B = s.is; R = r.rev; if (r.links) say(null); } /* null: nothing to say, but a family has its link now */ } finally { onward(); }
  };
  const onward = () => { keep.in(LATEST); late.off(); if (!rest().length) return calm(); if (!Core.late) late.in(LATE); send(); };
  /* everything is saved */
  const calm = () => { pressed = careful = false; why = SLOW; late.off(); if (Core.late) { Core.late = false; say(DONE); } if (over) { const f = over; over = null; gone = true; may = false; Core.write(); f(saved); } };

  /* ---------- somebody else's ---------- */
  /* N: the wedding as the server has it now. was: how it was believed to be there. What is different is theirs, and what is different here is what isn't sent yet */
  const news = (N, rev, was, quiet = false) => {
    const own = between(was, here()), D = between(was, N), mine = Core.still.room.every; let is = { ...N, rev: Core.W.rev }; if (own.length) is = take(is, own); R = rev; B = { ...N };
    try { if (D.length) Core.met(every(is, mine), D, quiet || over ? null : words); } finally { for (const k of PARTS) for (const x of [Core.W, was]) if (B[k] !== x[k] && alike(B[k], x[k])) { B[k] = x[k]; break; } } // the same thing is the same object, so nobody has to look through it again
  };
  /* A guest has answered: that is said, and the light comes on where they stand. Several at once are one sentence. What the other one of the two did is seen where it is, and not said */
  const words = (was, is) => {
    const old = new Map(was.people.households.map((h) => [h.id, h])), l = is.people.households.filter((h) => old.has(h.id) && h.came.length > old.get(h.id).came.length); if (!l.length) return {};
    const h = l.at(-1), t = l.length > 1 && folk(was, is) || G.cameIn(old.get(h.id), h); return { part: "guests", op: "send", a: [h.id, {}], text: t, ...(l.length === 1 && far(t, () => G.cameIn(old.get(h.id), h))) };
  };
  const look = () => {
    if (!B || over || sent) return; if (pulling > 0) { pulling--; return; } /* one at a time, and one that never comes back is forgotten */ const at = R, now = new Date().toDateString(); pulling = 3;
    const got = (r) => { pulling = 0; if (!r?.W || sent || R !== at) return; today = now; if (r.links) Core.links = r.links; news(r.W, r.rev, B); keep.in(LATEST); }; try { way.pull(now === today ? at : -1).then((r) => quietly(() => got(r)), () => { pulling = 0; }); } catch { pulling = 0; } // -1: the whole wedding, because it is another day now, and with it what is late and what is due
  };
  const tick = clock(() => { tick.in(EVERY); if (!document.hidden && (++idle < RESTS || idle % 3 === 0)) look(); });

  /* ---------- it can't be saved ---------- */
  const aside = () => { try { localStorage.setItem(ASIDE, localStorage.getItem(KEEP)); } catch { /* there is no room for it */ } }; // nothing they typed is gone for good
  const no = (s, r) => {
    if (r.why === "refused" && !s.one && counts(s.steps)) { careful = pressed = true; return send(); }
    aside(); const now = here(), all = r.why === "denied", mine = Core.still.room.every, own = all ? [] : between(s.is, now), D = between(all ? now : s.is, B); if (all) { may = false; Core.drop(); }
    try { Core.met(every(own.length ? take({ ...B, rev: Core.W.rev }, own) : { ...B }, mine), D, over ? null : () => ({})); } finally { if (all) { Core.late = false; calm(); } else onward(); say(r.message); look(); }
  };

  /* ---------- when ---------- */
  const back = () => { leaving = false; send(); look(); }, flush = () => { send(); if (keep.on) { keep.off(); Core.write(); } };
  for (const k of ["focus", "pageshow", "online"]) addEventListener(k, back); document.addEventListener("visibilitychange", () => (document.hidden ? flush() : back()));
  addEventListener("pagehide", () => { document.activeElement?.blur?.(); /* the field they are in is left, and that saves it */ leaving = true; flush(); });

  /* what the store asks for (store.js) */
  const only = clock(() => say(ONLY)), lost = clock(() => say(LOST));
  Core.wire({
    get over() { return !!over || gone; },
    may: () => { if (!may) only.in(0); return may; },
    /* something is different here. small: it was no press */
    changed: (small) => {
      if (!B || !may) return; keep.off(); if (!small) { pressed = true; if (!late.on && !Core.late) late.in(LATE); } if (leaving) return send();
      if (sent) { if (!asking && !small) ask(); } else if (!small) { soon.in(SOON); if (!latest.on) latest.in(LATEST); } else if (!soon.on) soon.in(LATER);
    },
    text: (W) => `{"base":{${PARTS.filter((k) => B[k] !== W[k]).map((k) => `"${k}":${text(B[k])}`).join()}},${JSON.stringify({ rev: R, mark, ...(sent && { sent: { ...sent, is: undefined } }) }).slice(1)}`,
    /* what was kept here, or what another window of this browser has done. That one sends it, and this one only when it still isn't there a while later */
    adopt: (o, W, other) => {
      R = Number.isInteger(o?.rev) ? o.rev : DOOR.first.rev; B = { ...pick(W, PARTS), ...o?.base }; const s = o?.sent, had = sent?.mark; sent = s ? { ...s, is: every(take({ ...B, rev: W.rev }, s.steps), B.room.every) } : null; if (had !== sent?.mark) asking = 0; if (!other) { if (o?.mark) mark = o.mark; return; } // its next mark stays its own
      if (sent && !asking) wait.in(LATER); else if (!sent) soon.in(LATER);
    },
    /* the page opens. kept: this browser had it already, and maybe something in it that isn't saved */
    start: (kept) => {
      const { W: N, rev, links } = DOOR.first; Core.links = links; today = new Date().toDateString(); tick.in(LATE); if (!kept) { B = pick(Core.W, PARTS); R = rev; return; }
      if (!may) { if (sent || rest().length) { aside(); lost.in(0); } sent = null; Core.drop(); news(N, rev, here(), true); keep.in(LATEST); return; }
      if (!sent && rest().length) { sent = { mark, steps: between(B, here()), rev: R, is: here() }; mark = uuid(); }
      if (rev >= R) { const is = { ...N, rev: Core.W.rev }, there = sent && rev > R && every(take(is, sent.steps), N.room.every); if (there && !between(N, there).length) { const s = sent; sent = null; news(N, rev, s.is, true); } else { const s = sent; news(N, rev, B, true); if (s) s.is = there || every(take({ ...B, rev: Core.W.rev }, s.steps), B.room.every); } keep.in(LATEST); } // the answer was lost, and it is there: then that was all
      if (sent) { late.in(LATE); wait.in(0); } else if (rev < R) tick.in(0); // the page is older than what this browser has seen
    },
  });
  const all = (ms) => new Promise((done) => { const end = Date.now() + ms, see = () => { if (!sent && !rest().length) done(true); else if (Date.now() > end) done(false); else setTimeout(see, 50); }; flush(); see(); });
  return { all, left: () => { leaving = true; flush(); tick.off(); return new Promise((done) => { over = done; Promise.resolve().then(() => { for (const c of [wait, limit]) c.again(); if (over) send(); }); }); } }; // again: the tools' clocks were stopped when they were closed
})();
