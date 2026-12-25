/* === net ===
   The same wedding on the server, for both of them and on every device they have. Only in the app: without DOOR (src/lib/wedding/tools/door.ts) nothing in here runs, and the wedding stays in this browser.
     B, R, day     the wedding as the server has it, its number there, and a short sum of what the project says: the names, the day, the currency, today
     Core.still    the wedding as it is here, without what Money only looks at
     line          every press that isn't on the server yet, in the order they were done: { page, nr, at, steps, was, said, did, is }. page: the window it was done in. Each has an id of its own, also after it was loaded again. nr: that window's
                   presses, counted. at: when it was done. was: how things were known that come as a whole (onto, in mend.js), and what it did to the budget (budgeted, there). said: whose answer it changed, and what stood there before. did: what it was, in words (inWords). is: the wedding with it, where that is known
     sent          those of them that are on their way, as one save. One at a time, and the next takes along whatever was done in between
     has           of every window the last press that is in the wedding here
   What happens, and what comes of it:
     a press       it counts here at once, and stands in the line. A moment later what is different from B goes out, as steps (steps.js)
     an answer     B is what was sent. Or it is the wedding that came back, because somebody else had changed it as well: then theirs goes into the one here and into every version that is kept for Undo (Core.met), and what isn't in it yet stays on
                   top. A wedding says which presses are in it (has), so nobody has to guess whether another window has sent some of the line
     a look        is there anything newer? When they come back to the window, and every 20 seconds for as long as it is seen. Every 4 for a while, once something was: then both of them are at it
     no answer     the same again, later each time, and at once when they are back or press something. After three seconds the line beside Undo says so, and says it when it is saved
     a no          what was sent is taken back, with a sentence. When it was more than one press each is sent by itself first, and only the one that can't be saved goes. If they may not change this wedding any more, everything that isn't saved goes, and from
                   then on the line beside Undo says why (Core.can, and shut in line.js). It does so from the first moment when that is known already as the page opens. What they press then says nothing new
     a window more they all have the same line, out of what is kept in this browser (store.js), and any of them can send it: a press has its number for good, so it counts once however often it comes. When two of them do something in the same
                   moment, neither knows of the other one's, and then both of it counts (meets)
   Each press has the sentence that stands beside Undo, and a save takes it along. So the other one of the two is told what was done, with the name of whoever did it ("Finn: Fiona can't come."), as they are told of a guest's answer: for a while, and Undo stays what
   it was. Nobody is told of what they did themselves in another window or on their phone.
   So what isn't saved goes out as soon as the wedding is opened here again, whatever has become of the window it was done in. Or before they sign out (src/lib/wedding/tools/send-kept.ts).
     Core.net.left()          the tools are being closed, and the page lives on. A promise: is there something new on the server since the page was opened, once nothing is on its way any more
     Core.net.link(id, what)  a family's reply link: "off", or "new". A promise: has it been done. When it hasn't, that was said
     Core.net.all(ms)         what isn't saved goes now, because somebody is logging out. A promise: is all of it saved, before so many milliseconds are over */
if (typeof DOOR !== "undefined" && DOOR) Core.net = (() => {
  const SOON = 400, LATEST = 1500, LATER = 5000, LATE = 3000, LIMIT = 15000, AGAIN = [2, 4, 8, 15, 30, 60], EVERY = 20000, RESTS = 30, BOTH = 4000, WHILE = 30, SMALL = 2e4; // milliseconds, and AGAIN in seconds. RESTS: after so many looks without a press only every third is taken. BOTH: so soon again, WHILE times, when the other one has just done something. SMALL: letters
  const OFF = "Not saved yet. It will be as soon as you are back online.", SLOW = "Not saved yet. Still trying.", OUT = "Not saved yet. Sign in again to save it.", DONE = "Everything is saved now.", LOST = "That wasn’t saved.";
  const BIG = "That was too much to save in one go, so it is as it was before.", NEEDS = "That needs a connection. Try again when you are back online.", FAILED = "That didn’t work. Try again in a moment.";
  const uuid = () => { if (crypto.randomUUID) return crypto.randomUUID(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-"); };
  const clock = (f) => { let t = null, ms = 0; const c = { in: (n) => { clearTimeout(t); ms = n; t = setTimeout(() => { t = null; f(); }, n); }, off: () => { clearTimeout(t); t = null; }, again: () => { if (t !== null) c.in(ms); }, get on() { return t !== null; } }; return c; };
  const page = uuid(); let nr = 1; // this window, and the number of its next press
  let B = null, R = 0, day = null, line = [], sent = null, asking = 0, calls = 0, tries = 0, outs = 0, may = DOOR.first.can.edit; // outs: so often in a row the answer was that they have to sign in
  let careful = false, why = SLOW, told = null, leaving = false, over = null, gone = false, pulling = 0, idle = 0, both = 0, old = false; // careful: one press at a time. old: the page is from before what this browser has seen
  Core.can = DOOR.first.can; const closed = (r) => { may = false; Core.can = r.can || { edit: false, why: "look" }; Core.drop(); }; // why nothing can be changed (ToolsCan in door.ts), and there is nothing to undo then either
  const has = new Map(), knows = (p, n) => { if (has.get(p) >= n) return; has.delete(p); has.set(p, n); if (has.size > 20) has.delete(has.keys().next().value); };

  /* ---------- the way there ---------- */
  /* keepalive: it arrives although the page is closed. A browser takes 64 KB that way, all of them together, and one letter can be three. One that didn't get through is tried without */
  const post = (ask, stays = false) => {
    const text = JSON.stringify({ project: DOOR.project, ...ask });
    return fetch(DOOR.at, { method: "POST", headers: { "content-type": "application/json" }, body: text, cache: "no-store", redirect: "manual", keepalive: stays && text.length < SMALL }).then((r) => {
      if (r.type === "opaqueredirect" || r.status === 401) return { ok: false, why: "out" }; if (r.status === 413) return { ok: false, why: "refused", message: BIG }; if (!r.ok) throw new Error(`the server says ${r.status}`); return r.json();
    });
  };
  /* what comes in waits until the mouse is up: nobody's table is taken out of their hand by somebody else's press */
  let down = false; const held = [], free = () => { down = false; hold.off(); for (const f of held.splice(0)) f(); }, hold = clock(free), quietly = (f) => { if (down) held.push(f); else f(); };
  addEventListener("pointerdown", () => { down = true; idle = 0; hold.in(LIMIT); }, true); for (const k of ["pointerup", "pointercancel"]) addEventListener(k, () => { if (down) hold.in(0); }, true); addEventListener("keydown", () => { idle = 0; }, true);

  /* ---------- what isn't saved yet ---------- */
  /* whether every name is shown is everybody's own affair, and what Seating only remembers goes along with the next thing they do */
  const MEMO = ["offer", "mine", "did", "queue"], counts = (l) => l.some(([p]) => p[0] !== "room" || !MEMO.includes(p[1])), every = (W, v) => (W.room.every === v ? W : { ...W, room: { ...W.room, every: v } });
  const here = () => every(Core.still, B.room.every), between = (a, b) => diff(asTyped(pick(a, PARTS)), asTyped(pick(b, PARTS))), last = (l) => l.at(-1), top = () => (line.length ? last(line).is : sent ? last(sent).is : B); // top: the wedding with every press that stands in the line
  const unsaved = () => [...(sent || []), ...line], any = () => !!sent || line.length > 0, as = (a, b) => a.page === b.page && a.nr === b.nr, lacks = (o) => unsaved().filter((s) => !(o?.has?.[s.page] >= s.nr)); // lacks: what another window doesn't know of
  /* what these presses did to the budget. A page from before didn't write that down, and then nothing is said about it */
  const sumsOf = (l) => { const about = l.filter((s) => s.steps.some(([p]) => p[0] === "money" && ["budget", "people"].includes(p[1]))), all = about.map((s) => s.was.find((x) => x.id === "budget")); return about.length && all.every(Boolean) ? { id: "budget", l: all.flatMap((x) => x.l) } : undefined; };
  const before = (W, l) => { const f = knownIn(W); return (part, id) => (id === "budget" ? sumsOf(l) : f(part, id)); }, from = (W, N) => { const f = knownIn(W); return (part, id) => (id === "budget" ? budgeted(W.money, N.money) : f(part, id)); }; // how things were before these presses, and before somebody else made N of it
  const firstOf = (l) => (part, id) => { if (id === "budget") return sumsOf(l); for (const s of l) { const x = s.was.find((x) => x.id === id); if (x) return x; } }, on = (W, l) => every(take({ ...W, rev: Core.W.rev }, l.flatMap((s) => s.steps), firstOf(l)), W.room.every); // these presses on another wedding
  const ANSWER = ["reply", "how", "on", "before"], byPerson = once((people) => new Map(people.households.flatMap((h) => h.people.map((p) => [p.id, p])))), sameAnswer = (p, q) => p === q || ANSWER.every((k) => alike(p[k], q[k]));
  /* ---------- what was done, in words ----------
     The sentence beside Undo as another tool says it (abroad, in doors.js): with the names in it, and without an amount. Here nobody has the family's card open either, so "their address" is somebody's. { part, text, at }: at is what it was about, for the link */
  const LONG = 160, SOME = 5, BACK = "You took back: ", NOW = { "You changed how many it seats.": "You changed how many the room seats.", "You changed where it is.": "You changed where the wedding is.", "You changed when it starts.": "You changed when the wedding starts." };
  const cut = (t) => [...t].slice(0, LONG).join(""), Big = (t) => t[0].toUpperCase() + t.slice(1), alone = (t) => (/^You (?!both\b)./.test(t) ? t.slice(4) : /^(Added|Turned|Removed) /.test(t) ? t[0].toLowerCase() + t.slice(1) : null); // alone: what they did, for behind a name. null: the sentence is about somebody else
  const backed = (t) => { const x = alone(t); return cut(BACK + (x ? Big(x) : t)); };
  const whereIn = (part, steps) => { const at = (a, b) => { const l = steps.filter(([p]) => p[0] === a && p[1] === b && typeof p[2] === "string" && p[2].length > 1); return (l.findLast(([, v]) => v != null) || l[0])?.[0][2]; }; return (part === "money" ? at("money", "costs") : part === "run" ? at("run", "list") : part === "seating" && at("room", "tables") || at("people", "households")) ?? null; };
  const inWords = (h, kind, steps) => {
    if (!h || h.quiet || h.load) return null; let t = abroad(h); if (!t) return null; t = NOW[t] || t.replace(/^One at a time: (.+)\.$/, "$1, one at a time.").replace(/[^.?!)…]$/, "$&.");
    const whose = h.op === "editHousehold" && Core.still.people.households.find((x) => x.id === h.a?.[0])?.name; if (whose) t = t.replace(/^(You (?:wrote down|took out)) their (number|email|address|group)\.$/, (_, a, b) => `${a} the ${b} for ${whose}.`).replace(/^(You (?:wrote down|took out)) your note\.$/, (_, a) => `${a} the note about ${whose}.`);
    return { part: h.part, text: kind === "undo" ? backed(cut(t)) : cut(t), at: whereIn(h.part, steps) };
  };
  /* the last few of them. n: the first one stands for so many, so that whoever is told how many more there were hears the true number */
  const some = (l) => { const o = left1(l), n = o.length - SOME; return n > 0 ? [{ ...o[n], n: n + 1 }, ...o.slice(n + 1)] : o; };
  /* what was done and taken back again is nothing to tell */
  const left1 = (l) => l.reduce((o, x) => { const i = o.findLastIndex((y) => y.part === x.part && y.name === x.name && backed(y.text) === x.text); return i < 0 ? [...o, x] : o.filter((_, j) => j !== i); }, []);
  /* the same with a name: "Finn: Fiona can't come.", "Finn paid for Photography." Without one it says what was done, and not that it was them */
  const byThem = (name, t) => { const x = alone(t); return x ? (name ? `${name} ${x}` : Big(x)) : !name || t.startsWith(`${name} `) && /^[a-z]/.test(t.slice(name.length + 1)) ? t : `${name}: ${t}`; }; // "Finn is vegan." has his name already

  /* whatever is different here, and doesn't stand in the line yet. small: nothing was pressed. h, kind: the step, and whether it was done or taken back */
  const enter = (small, h = null, kind = "do") => {
    const was = top(), is = here(), steps = between(was, is), at = Date.now(), said = {}; if (small ? !counts(steps) : !steps.length) return; const q = byPerson(was.people); if (was.people !== is.people) for (const [id, p] of byPerson(is.people)) { const o = q.get(id); if (o && !sameAnswer(o, p)) said[id] = [at, o.reply, o.how, o.on]; }
    const sums = steps.some(([p]) => p[0] === "money" && ["budget", "people"].includes(p[1])) ? [kind === "undo" ? budgeted(was.money, is.money) : budgeted(was.money, is.money, h?.part === "money" ? h.op : "", h?.a?.[0])] : [];
    if (!small && h) h.press = `${page} ${nr}`; line.push({ page, nr, at, steps, was: [...knownOf(steps, knownIn(was)), ...sums], said, did: small ? null : inWords(h, kind, steps), is }); knows(page, nr++);
  };
  const moved = () => { for (const s of line) s.is = undefined; if (line.length) last(line).is = here(); }; // the wedding under them is another one now. Only the last is known, and that is enough as a rule
  /* the run sheet has a sum of its own in the mark (run), beside this one: a page from before it says nothing of it, and would differ for good */
  const sum = ({ day, people, money, room }) => digest({ day: omit(day, ["couple", "called", "host", "day", "today", "cur"]), people, money, room }); // the same as in src/server/wedding/tools/save.ts
  /* what a save says: which presses it is, and what is different with them. Not each step by itself, so what was done and taken back again bothers nobody. after: the ones that are on their way already */
  const save = (l, W, after = null) => {
    const is = last(l).is, steps = between(W, is), said = {}; for (const s of l) for (const [id, [at, ...was]] of Object.entries(s.said)) said[id] = [at, ...(said[id]?.slice(1) || was)]; // the newest counts, and only this browser knows how long ago it was
    return { rev: R, day, steps: [[["mark"], [l[0].page, sum(is), { from: l[0].nr, nr: last(l).nr, ...(after && { after: [last(after).page, last(after).nr] }), was: [...knownOf(steps, knownIn(W)), sumsOf(l)].filter(Boolean), said, did: some(l.flatMap((s) => s.did || [])), run: digest(is.run), now: Date.now() }]], ...steps] };
  };
  /* the next save: whatever one window has done, and in the order it was done */
  const batch = (W) => { const n = careful ? 1 : line.findIndex((s) => s.page !== line[0].page), l = line.splice(0, n < 0 ? line.length : n); last(l).is ||= on(W, l); return l; };
  const soon = clock(() => send()), latest = clock(() => send()), wait = clock(() => send()), limit = clock(() => miss(asking, SLOW)), keep = clock(() => Core.write()); // keep: the answer is written down in a quiet moment. Until then what is kept here goes out once more, and that does no harm
  const say = (text) => { if (!over) Core.say(text); }, nag = () => { if (told !== why) { told = why; say(why); } }, late = clock(() => { if (!any()) return; Core.late = true; told = null; nag(); });

  /* ---------- sending ---------- */
  const send = () => { soon.off(); latest.off(); if (!B || !may) return; if (sent) { if (!asking) ask(); return; } tries = 0; if (!line.length) return calm(); sent = batch(B); ask(); };
  const ask = () => {
    if (over && !Core.own && !lacks(Core.there).length) { sent = null; line = []; return calm(); } // the tools are open again, and what wasn't saved is in there
    const s = sent, n = asking = ++calls, no = () => quietly(() => miss(n, navigator.onLine === false ? OFF : SLOW)); wait.off(); limit.in(LIMIT); if (!late.on && !Core.late) late.in(LATE); if (navigator.onLine === false) return no();
    try { post(save(s, B), !tries || leaving).then((r) => quietly(() => answer(s, r, n)), no); } catch { no(); }
  };
  const miss = (n, words) => { if (!n || asking !== n) return; asking = 0; limit.off(); why = words; wait.in(AGAIN[Math.min(tries++, AGAIN.length - 1)] * 1000); if (Core.late) nag(); heard(false); };
  const answer = (s, r, n) => {
    if (sent !== s) return; outs = r?.why === "out" ? outs + 1 : 0; if (!r?.ok && !/^(denied|refused|part)$/.test(r?.why)) return miss(n, outs > 1 ? OUT : SLOW); // once can be a laptop that has just woken up: it is still signing in by itself
    asking = 0; limit.off(); wait.off(); sent = null; tries = 0; if (!r.ok) return no(s, r);
    try { if (r.W) { line = [...s, ...line]; news(r); } else { B = last(s).is; R = r.rev; linked({ ...Core.links, ...r.links }, { ...Core.opened, ...r.opened }); } } finally { onward(); }
  };
  const onward = () => { keep.in(LATEST); late.off(); if (!any()) return calm(); if (!Core.late) late.in(LATE); send(); };
  /* everything is saved */
  const calm = () => { careful = false; why = SLOW; late.off(); heard(true); if (Core.late) { Core.late = false; say(DONE); } if (over) { const f = over; over = null; gone = true; may = false; Core.write(); f(R !== DOOR.first.rev); } };
  const waits = [], heard = (well) => { for (const f of waits.splice(0)) f(well); }; // whoever waits until everything is saved, or until that didn't work

  /* ---------- somebody else's ---------- */
  /* a family has a link it didn't have, or another one, or somebody has opened their run sheet: nothing to say about that, but it is there now */
  const linked = (links, opened = {}) => { const is = alike(links, Core.links) && alike(opened, Core.opened); Core.links = links; Core.opened = opened; if (!is) say(null); };
  /* W: the wedding as the server has it now. has: the last press of every window that is in it. was: how it would be with those and nothing else. So what is different there is theirs, and what is different here isn't saved yet */
  const news = ({ W: got, rev, has: there, day: today, links, opened = {}, did }, quiet = false) => {
    const N = got.run ? got : { ...got, run: B.run }; // a server from before the run sheet: nothing is said about it
    const l = line, inIt = (s) => there?.[s.page.slice(0, 13)] >= s.nr, n = l.findIndex((s) => !inIt(s)), some = l.filter(inIt); line = l.filter((s) => !inIt(s));
    const was = !some.length ? B : (n < 0 || n === some.length) && last(some).is || on(B, some), own = between(was, here()), D = between(was, N), mine = Core.still.room.every, told = []; let is = { ...N, rev: Core.W.rev }; if (own.length) is = take(is, own, before(was, line), told);
    /* what came of the two together, and neither of them pressed, is told to both: here now, and there with the next save. It says all there is to say about that one */
    const typed = did ? did.flatMap((x) => (x.rev > R && Array.isArray(x.typed) ? x.typed : [])) : null, unsaved = new Map(l.map((s) => [`${s.page} ${s.nr}`, inIt(s)])), both1 = told.map(({ part, at, text }) => ({ part, at, text, both: true })); if (told.length && line.length) last(line).did = [last(line).did || [], both1].flat();
    const new1 = left1([...(did || []).filter((x) => x.rev > R && !told.some((t) => t.part === x.part && t.at === x.at)), ...both1.map((x) => ({ ...x, name: null }))]);
    R = rev; day = today ?? day; B = { ...N }; if (links) quiet ? Object.assign(Core, { links, opened }) : linked(links, opened); if (D.length && !quiet) { both = WHILE; tick.in(BOTH); }
    try { if (D.length) Core.met(every(is, mine), D, quiet || over ? null : (a, b) => saved(words(a, b, new1)), from(was, N), unsaved, typed); } finally { for (const k of PARTS) for (const x of [Core.W, was]) if (B[k] !== x[k] && alike(B[k], x[k])) { B[k] = x[k]; break; } moved(); } // the same thing is the same object, so nobody has to look through it again
  };
  /* A guest has answered, or the other one of the two has done something: that is said, and the light comes on where it was. Several answers at once are one sentence, and of several things they did it is the last one */
  const words = (was, is, did) => {
    const d = did.at(-1), n = did.reduce((n, x) => n + (x.n || 1), -1), more = n > 0 && `${n} more ${n > 1 ? "changes" : "change"}`, t0 = d && byThem(d.name, d.text), by = d && (!more ? t0 : d.name && /[^.]\.$/.test(t0) ? `${t0.slice(0, -1)}, and ${more}.` : `${t0} And ${more}.`);
    const old = new Map(was.people.households.map((h) => [h.id, h])), l = is.people.households.filter((h) => old.has(h.id) && h.came.length > old.get(h.id).came.length); if (!l.length && !d) { const t = folk(was, is), h = t && is.people.households.find((h) => h.people.some((p) => { const o = old.get(h.id)?.people.find((x) => x.id === p.id); return o && o.reply !== p.reply; })); return h ? { part: "guests", op: "send", a: [h.id, {}], text: t } : {}; } // what was pressed here came later than a guest's own answer, and that one counts
    if (!l.length) return { part: d.part, op: "theirs", a: [d.at], text: by };
    const h = l.at(-1), t = l.length > 1 && folk(was, is) || G.cameIn(old.get(h.id), h), both = (t) => (by ? `${t} ${by}` : t), wider = l.length === 1 && far(t, () => G.cameIn(old.get(h.id), h)).far; return { part: "guests", op: "send", a: [h.id, {}], text: both(t), ...(wider && { far: both(wider) }) };
  };
  /* whoever was offline reads what the other one did in the meantime, and behind it that everything is saved now. By itself that would take its place at once */
  const saved = (x) => { if (!x.text || !Core.late || line.length) return x; Core.late = false; return { ...x, text: `${x.text} ${DONE}`, ...(x.far && { far: `${x.far} ${DONE}` }) }; };
  const look = () => {
    if (!B || over || any()) return; /* what isn't saved yet goes first, and its answer says what is new */ if (pulling > 0) { pulling--; return; } /* one at a time, and one that never comes back is forgotten */ const at = R; pulling = 3;
    const got = (r) => { pulling = 0; if (!r?.W || sent || R !== at) return; old = false; news(r); keep.in(LATEST); }; try { post({ rev: old ? -1 : R, day }).then((r) => quietly(() => got(r)), () => { pulling = 0; }); } catch { pulling = 0; }
  };
  const tick = clock(() => { if (both) both--; tick.in(both ? BOTH : EVERY); if (!document.hidden && (both || ++idle < RESTS || idle % 3 === 0)) look(); });

  /* ---------- it can't be saved ---------- */
  const aside = () => { try { localStorage.setItem(ASIDE, localStorage.getItem(KEEP)); } catch { /* there is no room for it */ } }; // nothing they typed is gone for good
  const no = (s, r) => {
    const n = r.why === "part" ? s.findIndex((x) => x.nr > r.nr) : 0; if (n > 0) { B = on(B, s.slice(0, n)); line = [...s.slice(n), ...line]; return send(); } // another window had sent the first of them already
    if (r.why === "refused" && s.length > 1) { careful = true; line = [...s, ...line]; return send(); }
    aside(); const now = here(), all = r.why === "denied", mine = Core.still.room.every, was = all ? now : last(s).is, own = between(was, now), D = between(was, B); if (all) { closed(r); line = []; }
    try { Core.met(every(own.length ? take({ ...B, rev: Core.W.rev }, own, before(was, line)) : { ...B }, mine), D, over ? null : () => ({}), from(was, B)); } finally { moved(); if (all) { Core.late = false; calm(); } else onward(); say(all && r.can ? LOST : r.message); look(); }
  };

  /* ---------- when ---------- */
  const back = () => { leaving = false; tries = 0; send(); look(); }, flush = () => { send(); if (keep.on) { keep.off(); Core.write(); } };
  for (const k of ["focus", "pageshow"]) addEventListener(k, back); addEventListener("online", () => { asking = 0; back(); }); /* whatever was on its way when the connection went is lost */ document.addEventListener("visibilitychange", () => (document.hidden ? flush() : back()));
  addEventListener("pagehide", () => {
    document.activeElement?.blur?.(); /* the field they are in is left, and that saves it */ leaving = true; flush();
    if (sent && line.length && navigator.onLine !== false) try { const l = [...line], W = last(sent).is; post(save(batch(W), W, sent), true).catch(() => 0); line = l; } catch { /* it goes out when the wedding is opened here again */ } // nobody will be here for the answer
  });

  /* A family's link is no step: it is made on the server, or it isn't. What was pressed before goes first, because the family can be new */
  const within = (p) => new Promise((ok, no) => { p.then(ok, no); clock(() => no(new Error("no answer"))).in(LIMIT); });
  const link = async (id, what) => {
    if (!may) { refused.in(0); return false; } let r = null, words = NEEDS;
    if (await new Promise((f) => { waits.push(f); if (!asking) send(); })) try { r = await within(post({ link: [id, what] })); words = r?.why === "refused" || r?.why === "denied" ? r.message : FAILED; } catch { if (navigator.onLine !== false) words = FAILED; } else if (navigator.onLine !== false) words = FAILED;
    if (r?.why === "denied") { closed(r); if (r.can) words = LOST; } if (!r?.ok) { say(words); return false; } if (r.rev === R + 1) R = r.rev; linked({ ...omit(Core.links, [id]), ...r.links }, { ...Core.opened, ...r.opened }); keep.in(LATEST); return true;
  };

  /* what the store asks for (store.js) */
  const refused = clock(() => { if (!over && !gone) Core.say(null, true); }), lost = clock(() => say(LOST)); // refused: something was pressed that can't be, and the reason stands there already
  Core.wire({
    get over() { return !!over || gone; },
    may: () => { if (!may) refused.in(0); return may; },
    /* something is different here, and is written down next. small: it was no press */
    changed: (small, h, kind) => {
      if (!B || !may) return; enter(small, h, kind); keep.off(); if (!any()) return; if (!small && !late.on && !Core.late) late.in(LATE); if (leaving) return send();
      if (sent) { if (!asking && !small) ask(); } else if (!small) { soon.in(SOON); if (!latest.on) latest.in(LATEST); } else if (!soon.on) soon.in(LATER);
    },
    text: (W) => `{"base":{${PARTS.filter((k) => B[k] !== W[k]).map((k) => `"${k}":${text(B[k])}`).join()}},${JSON.stringify({ at: DOOR.at, project: DOOR.project, rev: R, day, has: Object.fromEntries(has), out: unsaved().map((s) => omit(s, ["is"])) }).slice(1)}`,
    /* what was kept here, or what another window of this browser has done. That one sends it, and this one only when it still isn't there a while later */
    adopt: (o, W, other) => {
      R = Number.isInteger(o?.rev) ? o.rev : DOOR.first.rev; day = o?.day ?? DOOR.first.day; B = { ...pick(W, PARTS), ...o?.base }; for (const [p, n] of Object.entries(o?.has || {})) knows(p, n); line = (o?.out || []).map((s) => ({ ...s }));
      if (sent?.every((s) => line.some((x) => as(x, s)))) line = line.filter((x) => !sent.some((s) => as(x, s))); else { sent = null; asking = 0; } moved(); if (sent) last(sent).is = line.length ? on(B, sent) : here(); if (!other) return; if (!any()) calm(); else if (!asking) wait.in(LATER);
    },
    /* Another window has written something down. "all": this one takes it as it stands there. "some": the two did something in the same moment, or this one knows more, so what is new in it comes in here. "": nothing is new in it.
       newer: more was done there than here */
    meets: (o, newer) => {
      const l = (o?.out || []).filter((s) => !(has.get(s.page) >= s.nr)), more = lacks(o).length; if (o?.rev >= R && !more) return l.length || o.rev > R || newer ? "all" : ""; if (!l.length) { if (more) keep.in(0); return ""; } // it wrote over what was kept, and didn't know of this
      const was = here(), is = on(was, l), D = between(was, is); line.push(...l.map((s) => ({ ...s }))); for (const s of l) knows(s.page, s.nr); if (D.length) Core.met(every(is, Core.still.room.every), D, () => ({}), from(was, is)); moved(); Core.write(); if (!asking && !wait.on && !soon.on) wait.in(LATER); return "some";
    },
    /* the page opens. kept: this browser had it already, and maybe something in it that isn't saved */
    start: (kept) => {
      const first = DOOR.first, { W: N, rev } = first; Core.links = first.links; Core.opened = first.opened ?? {}; Core.me = first.me ?? null; tick.in(0); /* a page they go back to is as old as it was then */ if (!kept) { B = pick(Core.W, PARTS); R = rev; day = first.day; return; }
      if (!may) { if (any()) { aside(); lost.in(0); } line = []; Core.drop(); B = pick(here(), PARTS); news(first, true); keep.in(LATEST); return; }
      enter(true); if (rev < R) old = true; else { news(first, true); keep.in(LATEST); } if (any()) wait.in(0);
    },
  });
  const all = (ms) => new Promise((done) => { const end = Date.now() + ms, see = () => { if (!any()) { if (keep.on) { keep.off(); Core.write(); } /* so that nothing kept here says otherwise (send-kept.ts) */ done(true); } else if (Date.now() > end) done(false); else setTimeout(see, 50); }; flush(); see(); });
  return { all, link, left: () => { leaving = true; flush(); tick.off(); return new Promise((done) => { over = done; Promise.resolve().then(() => { for (const c of [wait, limit]) c.again(); if (over) send(); }); }); } }; // again: the tools' clocks were stopped when they were closed
})();
