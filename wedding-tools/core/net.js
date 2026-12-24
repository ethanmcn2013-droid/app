/* === net ===
   The same wedding on the server, for both of them and on every device they have. Only in the app: without DOOR (src/lib/wedding/tools/door.ts) nothing in here runs, and the wedding stays in this browser.
     B, R, day     the wedding as the server has it, its number there, and a short sum of what the project says: the names, the day, the currency, today
     Core.still    the wedding as it is here, without what Money only looks at
     sent          what is on its way: { page, nr, rev, steps, was, said, is }. is: the wedding with it. One at a time, and the next takes along whatever was done in between
   What happens, and what comes of it:
     a press       it counts here at once. A moment later what is different from B goes out, as steps (steps.js)
     an answer     B is what was sent. Or it is the wedding that came back, because somebody else had changed it as well: then theirs goes into the one here and into every version that is kept for Undo (Core.met), and what isn't sent yet stays on top
     a look        is there anything newer? When they come back to the window, and every 20 seconds for as long as it is seen
     no answer     the same again, with the same number, so it never counts twice. Later each time, and at once when they are back or press something. After three seconds the line beside Undo says so, and says it when it is saved
     a no          what was sent is taken back, with a sentence. When it was more than one press each is sent by itself first, and only the one that can't be saved goes. If they may not change this wedding any more, everything that isn't saved goes
   What isn't saved yet is kept in this browser with the wedding (store.js), ready to be sent. It goes out as soon as the wedding is opened here again, or before they sign out (src/lib/wedding/tools/send-kept.ts).
     Core.net.left()          the tools are being closed, and the page lives on. A promise: has anything been saved, once nothing is on its way any more
     Core.net.link(id, what)  a family's reply link: "off", or "new". A promise: has it been done. When it hasn't, that was said
     Core.net.all(ms)         what isn't saved goes now, because somebody is logging out. A promise: is all of it saved, before so many milliseconds are over */
if (typeof DOOR !== "undefined" && DOOR) Core.net = (() => {
  const SOON = 400, LATEST = 1500, LATER = 5000, LATE = 3000, LIMIT = 15000, AGAIN = [2, 4, 8, 15, 30, 60], EVERY = 20000, RESTS = 30, SMALL = 2e4; // milliseconds, and AGAIN in seconds. RESTS: after so many looks without a press only every third is taken. SMALL: letters
  const OFF = "Not saved yet. It will be as soon as you are back online.", SLOW = "Not saved yet. Still trying.", OUT = "Not saved yet. Sign in again to save it.", DONE = "Everything is saved now.", ONLY = "This wedding can only be looked at.", LOST = `That wasn’t saved. ${ONLY}`;
  const BIG = "That was too much to save in one go, so it is as it was before.", NEEDS = "That needs a connection. Try again when you are back online.", FAILED = "That didn’t work. Try again in a moment.";
  const uuid = () => { if (crypto.randomUUID) return crypto.randomUUID(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-"); };
  const clock = (f) => { let t = null, ms = 0; const c = { in: (n) => { clearTimeout(t); ms = n; t = setTimeout(() => { t = null; f(); }, n); }, off: () => { clearTimeout(t); t = null; }, again: () => { if (t !== null) c.in(ms); }, get on() { return t !== null; } }; return c; };
  const page = uuid(); let nr = 1; // this window, and the number of its next save. What isn't sent yet is kept with them, so a save whose answer was lost with its window is known again
  let B = null, R = 0, day = null, sent = null, after = null, asking = 0, calls = 0, tries = 0, outs = 0, may = DOOR.first.can.edit; // after: what was still to be sent when this browser had the wedding last. outs: so often in a row the answer was that they have to sign in
  let pressed = false, last = 0, careful = false, why = SLOW, told = null, saved = false, leaving = false, over = null, gone = false, pulling = 0, idle = 0, old = false, asked = false; // last: when they pressed something last. old: the page is from before what this browser has seen

  /* ---------- the way there ---------- */
  /* keepalive: it arrives although the page is closed. A browser takes 64 KB that way, all of them together, and one letter can be three. One that didn't get through is tried without */
  const post = (ask, stays = false) => {
    const text = JSON.stringify({ project: DOOR.project, ...ask });
    return fetch(DOOR.at, { method: "POST", headers: { "content-type": "application/json" }, body: text, cache: "no-store", redirect: "manual", keepalive: stays && text.length < SMALL }).then((r) => {
      if (r.type === "opaqueredirect" || r.status === 401) return { ok: false, why: "out" }; if (r.status === 413) return { ok: false, why: "refused", message: BIG }; if (!r.ok) throw Object.assign(new Error(`the server says ${r.status}`), { reached: true }); return r.json();
    });
  };
  /* what comes in waits until the mouse is up: nobody's table is taken out of their hand by somebody else's press */
  let down = false; const held = [], free = () => { down = false; hold.off(); for (const f of held.splice(0)) f(); }, hold = clock(free), quietly = (f) => { if (down) held.push(f); else f(); };
  addEventListener("pointerdown", () => { down = true; idle = 0; hold.in(LIMIT); }, true); for (const k of ["pointerup", "pointercancel"]) addEventListener(k, () => { if (down) hold.in(0); }, true); addEventListener("keydown", () => { idle = 0; }, true);

  /* ---------- what isn't saved yet ---------- */
  /* whether every name is shown is everybody's own affair, and what Seating only remembers goes along with the next thing they do */
  const MEMO = ["offer", "mine", "did", "queue"], counts = (l) => l.some(([p]) => p[0] !== "room" || !MEMO.includes(p[1])), every = (W, v) => (W.room.every === v ? W : { ...W, room: { ...W.room, every: v } });
  const here = () => every(Core.still, B.room.every), between = (a, b) => diff(asTyped(pick(a, PARTS)), asTyped(pick(b, PARTS))), rest = () => { const l = between(sent ? sent.is : B, here()); return pressed || counts(l) ? l : []; };
  const sum = ({ day, people, money, room }) => digest({ day: omit(day, ["couple", "called", "host", "day", "today", "cur"]), people, money, room }); // the same as in src/server/wedding/tools/save.ts
  /* whose answer is another one than on the server: when that was, and what stood there before. If somebody has answered since, the newest counts, and only this page knows how long ago it was pressed here */
  const ANSWER = ["reply", "how", "on", "before"], byPerson = once((people) => new Map(people.households.flatMap((h) => h.people.map((p) => [p.id, p])))), sameAnswer = (p, q) => p === q || !!p && !!q && ANSWER.every((k) => alike(p[k], q[k]));
  const answers = (is) => {
    const old = byPerson(B.people), out = {};
    for (const [id, p] of byPerson(is.people)) {
      const q = old.get(id); if (!q || sameAnswer(p, q)) continue; let at = last || Date.now(), now = Core.still.people;
      for (const h of [...Core.back].reverse()) { if (h.load) break; const was = h.keep.people || now; if (sameAnswer(byPerson(now).get(id), p) && !sameAnswer(byPerson(was).get(id), p)) { at = h.when; break; } now = was; } out[id] = [at, q.reply, q.how, q.on];
    }
    return out;
  };
  const make = (steps, is) => ({ page, nr, rev: R, steps, was: knownOf(steps, knownIn(sent ? sent.is : B)), said: answers(is) }), knew = (s) => (part, id) => s.was?.find((x) => x.id === id);
  const onB = (s) => every(take({ ...B, rev: Core.W.rev }, s.steps, knew(s)), B.room.every);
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
    const is = careful ? next() : here(); sent = { ...make(careful ? between(B, is) : l, is), is, one: careful }; nr++; pressed = false; tries = 0; ask();
  };
  const ask = () => {
    const s = sent, n = asking = ++calls, no = (e) => quietly(() => miss(n, e?.reached ? SLOW : OFF)); wait.off(); limit.in(LIMIT);
    if (over && !Core.own) { sent = null; return calm(); } // the tools are open again, and what wasn't saved is in there
    if (navigator.onLine === false) return no(); const { nr, was, said } = s;
    try { post({ rev: s.rev, day, steps: [[["mark"], [s.page, sum(s.is), { nr, was, said, now: Date.now() }]], ...s.steps] }, !tries || leaving).then((r) => quietly(() => answer(s, r, n)), no); } catch (e) { no(e); }
  };
  const miss = (n, words) => { if (!n || asking !== n) return; asking = 0; limit.off(); why = words; wait.in(AGAIN[Math.min(tries++, AGAIN.length - 1)] * 1000); if (Core.late) nag(); heard(false); };
  const answer = (s, r, n) => {
    if (sent?.page !== s.page || sent.nr !== s.nr) return; outs = r?.why === "out" ? outs + 1 : 0; if (!r?.ok && !/^(denied|refused)$/.test(r?.why)) return miss(n, outs > 1 ? OUT : SLOW); // once can be a laptop that has just woken up: it is still signing in by itself
    ({ is: s.is } = sent); asking = 0; limit.off(); wait.off(); sent = null; tries = 0; if (!r.ok) return no(s, r); saved = true;
    try { if (r.W) news(r, s.is); else { B = s.is; R = r.rev; linked({ ...Core.links, ...r.links }); } } finally { onward(); }
  };
  const onward = () => { keep.in(LATEST); late.off(); if (!rest().length) return calm(); if (!Core.late) late.in(LATE); send(); };
  /* everything is saved */
  const calm = () => { pressed = careful = false; why = SLOW; late.off(); heard(true); if (Core.late) { Core.late = false; say(DONE); } if (over) { const f = over; over = null; gone = true; may = false; Core.write(); f(saved); } };
  const waits = [], heard = (well) => { for (const f of waits.splice(0)) f(well); }; // whoever waits until everything is saved, or until that didn't work

  /* ---------- somebody else's ---------- */
  /* a family has a link it didn't have, or another one: nothing to say about that, but it is there now */
  const linked = (links) => { const is = alike(links, Core.links); Core.links = links; if (!is) say(null); };
  /* W: the wedding as the server has it now. was: how it was believed to be there. What is different is theirs, and what is different here is what isn't sent yet */
  const news = ({ W: N, rev, day: today, links }, was, quiet = false) => {
    const own = between(was, here()), D = between(was, N), mine = Core.still.room.every, knew = knownIn(was); let is = { ...N, rev: Core.W.rev }; if (own.length) is = take(is, own, knew); R = rev; day = today ?? day; B = { ...N }; if (links) quiet ? Core.links = links : linked(links);
    try { if (D.length) Core.met(every(is, mine), D, quiet || over ? null : words, knew); } finally { for (const k of PARTS) for (const x of [Core.W, was]) if (B[k] !== x[k] && alike(B[k], x[k])) { B[k] = x[k]; break; } } // the same thing is the same object, so nobody has to look through it again
  };
  /* A guest has answered: that is said, and the light comes on where they stand. Several at once are one sentence. What the other one of the two did is seen where it is, and not said */
  const words = (was, is) => {
    const old = new Map(was.people.households.map((h) => [h.id, h])), l = is.people.households.filter((h) => old.has(h.id) && h.came.length > old.get(h.id).came.length); if (!l.length) return {};
    const h = l.at(-1), t = l.length > 1 && folk(was, is) || G.cameIn(old.get(h.id), h); return { part: "guests", op: "send", a: [h.id, {}], text: t, ...(l.length === 1 && far(t, () => G.cameIn(old.get(h.id), h))) };
  };
  const look = () => {
    if (!B || over || sent) return; if (pulling > 0) { pulling--; return; } /* one at a time, and one that never comes back is forgotten */ const at = R; pulling = 3;
    const got = (r) => { pulling = 0; if (!r?.W || sent || R !== at) return; old = false; news(r, B); keep.in(LATEST); }; try { post({ rev: old ? -1 : R, day }).then((r) => quietly(() => got(r)), () => { pulling = 0; }); } catch { pulling = 0; }
  };
  const tick = clock(() => { tick.in(EVERY); if (!document.hidden && (++idle < RESTS || idle % 3 === 0)) look(); });

  /* ---------- it can't be saved ---------- */
  const aside = () => { try { localStorage.setItem(ASIDE, localStorage.getItem(KEEP)); } catch { /* there is no room for it */ } }; // nothing they typed is gone for good
  const no = (s, r) => {
    if (r.why === "refused" && !s.one && counts(s.steps)) { careful = pressed = true; return send(); }
    aside(); const now = here(), all = r.why === "denied", mine = Core.still.room.every, own = all ? [] : between(s.is, now), D = between(all ? now : s.is, B), knew = knownIn(all ? now : s.is); if (all) { may = false; Core.drop(); }
    try { Core.met(every(own.length ? take({ ...B, rev: Core.W.rev }, own, knew) : { ...B }, mine), D, over ? null : () => ({}), knew); } finally { if (all) { Core.late = false; calm(); } else onward(); say(r.message); look(); }
  };

  /* ---------- when ---------- */
  const back = () => { leaving = false; send(); look(); }, flush = () => { send(); if (keep.on) { keep.off(); Core.write(); } };
  for (const k of ["focus", "pageshow", "online"]) addEventListener(k, back); document.addEventListener("visibilitychange", () => (document.hidden ? flush() : back()));
  addEventListener("pagehide", () => { document.activeElement?.blur?.(); /* the field they are in is left, and that saves it */ leaving = true; flush(); });

  /* A family's link is no step: it is made on the server, or it isn't. What was pressed before goes first, because the family can be new */
  const within = (p) => new Promise((ok, no) => { p.then(ok, no); clock(() => no(new Error("no answer"))).in(LIMIT); });
  const link = async (id, what) => {
    if (!may) { only.in(0); return false; } let r = null, words = NEEDS;
    if (await new Promise((f) => { waits.push(f); if (!asking) send(); })) try { r = await within(post({ link: [id, what] })); words = r?.why === "refused" || r?.why === "denied" ? r.message : FAILED; } catch (e) { if (e?.reached) words = FAILED; }
    if (!r?.ok) { say(words); return false; } if (r.rev === R + 1) R = r.rev; linked({ ...omit(Core.links, [id]), ...r.links }); keep.in(LATEST); return true;
  };

  /* what the store asks for (store.js) */
  const only = clock(() => say(ONLY)), lost = clock(() => say(LOST));
  Core.wire({
    get over() { return !!over || gone; },
    may: () => { if (!may && !asked) { asked = true; only.in(0); } return may; }, // it is said once
    /* something is different here. small: it was no press */
    changed: (small) => {
      if (!B || !may) return; keep.off(); if (!small) { pressed = true; last = Date.now(); if (!late.on && !Core.late) late.in(LATE); } if (leaving) return send();
      if (sent) { if (!asking && !small) ask(); } else if (!small) { soon.in(SOON); if (!latest.on) latest.in(LATEST); } else if (!soon.on) soon.in(LATER);
    },
    text: (W) => { const l = rest(); return `{"base":{${PARTS.filter((k) => B[k] !== W[k]).map((k) => `"${k}":${text(B[k])}`).join()}},${JSON.stringify({ at: DOOR.at, project: DOOR.project, rev: R, day, last, ...(sent && { sent: { ...sent, is: undefined } }), ...(l.length && { next: make(l, here()) }) }).slice(1)}`; },
    /* what was kept here, or what another window of this browser has done. That one sends it, and this one only when it still isn't there a while later */
    adopt: (o, W, other) => {
      R = Number.isInteger(o?.rev) ? o.rev : DOOR.first.rev; day = o?.day ?? DOOR.first.day; last = Math.max(last, +o?.last || 0); B = { ...pick(W, PARTS), ...o?.base }; const s = o?.sent, had = sent; sent = s ? { ...s, is: onB(s) } : null; if (had?.page !== sent?.page || had?.nr !== sent?.nr) asking = 0;
      if (!other) after = o?.next || null; else if (sent && !asking) wait.in(LATER); else if (!sent) soon.in(LATER);
    },
    /* the page opens. kept: this browser had it already, and maybe something in it that isn't saved */
    start: (kept) => {
      const first = DOOR.first, { W: N, rev } = first; Core.links = first.links; tick.in(0); /* a page they go back to is as old as it was then */ if (!kept) { B = pick(Core.W, PARTS); R = rev; day = first.day; return; }
      if (!may) { if (sent || rest().length) { aside(); lost.in(0); } sent = null; Core.drop(); news(first, here(), true); keep.in(LATEST); return; }
      if (!sent && after) sent = { ...after, is: here() }; after = null; const s = sent;
      if (rev >= R) { const there = s && rev > R && every(take({ ...N, rev: Core.W.rev }, s.steps, knew(s)), N.room.every); if (there && !between(N, there).length) { sent = null; news(first, s.is, true); } else { news(first, B, true); if (s) s.is = there || onB(s); } keep.in(LATEST); } // the answer was lost, and it is there: then that was all
      else old = true; if (sent) { late.in(LATE); wait.in(0); }
    },
  });
  const all = (ms) => new Promise((done) => { const end = Date.now() + ms, see = () => { if (!sent && !rest().length) done(true); else if (Date.now() > end) done(false); else setTimeout(see, 50); }; flush(); see(); });
  return { all, link, left: () => { leaving = true; flush(); tick.off(); return new Promise((done) => { over = done; Promise.resolve().then(() => { for (const c of [wait, limit]) c.again(); if (over) send(); }); }); } }; // again: the tools' clocks were stopped when they were closed
})();
