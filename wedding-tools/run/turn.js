/* ===== changing the day =====
   A time is changed in four ways, and all of them are the same thing: it is tried first (UI.trial), so the list and the arc show what would become of the day, and kept when they let go, press Enter or stop for a moment.
     by hand      its piece of the arc is turned. The piece stays under the pointer, and the hour goes by five minutes
     by pulling   its hour in the list is pulled down for later and up for earlier, five minutes for every eight pixels. The arc goes along
     by keys      on an hour: up or right five minutes later, down or left earlier, with Shift fifteen. On the arc: left and right turn the piece that is lit, up and down light another one. However quickly somebody presses, each one counts, and all of them together are one step for Undo
     by typing    "3.15", "quarter past 3". Of the two hours that could be meant it is the one nearer to where it was */
(() => {
const at = (id, S = Store.S) => S.list.find((x) => x.id === id), snap = (m, by = 5) => Math.round(m / by) * by, mid = (n, a, b) => Math.min(b, Math.max(a, n));
/* a change that is being tried: tried(["move", "drinks", 915, true], "drinks", "keys") */
let timer = 0, marks = 0; const move1 = (x, m, after = UI.along ?? goesAlong(x)) => (own1(x.id) ? ["move", x.id, m, ...(after ? [] : ["alone"])] : ["move", x.id, m, after]);
const byWord = (t) => (t?.how === "type" || t?.how === "keys") && (t.op[0] === "move" || t.op[0] === "hour");
const tried = (op, id, how, more) => { clearTimeout(timer); UI.trial = op && { op, id, how, ...more }; draw({ plain: true }); if (byWord(UI.trial)) Arc.was(at(id), Store.S); };
/* Where all of them stand, and how much time there is for each */ const stood = (S = Store.S) => Object.assign(new Map(S.list.map((x) => [x.id, { at: x.plan, room: roomOf(x, S) }])), { held: heldOf(S) });
/* What the page says to a new hour: how many went along with it, and under it who didn't because they were told their hour, or what begins at the same minute now. Beside it stands "Only this one" for as long as Undo does, and in the list for a while where each of them was */
const cut1 = (t, n = 34) => (t.length > n ? `${t.slice(0, n - 1).replace(/[\s,.'’-]+$/, "")}…` : t), cap1 = (t) => t[0].toUpperCase() + t.slice(1), and1 = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const tellOf = (id, n, was) => {
  const S = Store.S, x = at(id), names = own1(id) && n ? [...new Set(S.list.filter((y) => y.fixed && y.id !== id && was.get(y.id)?.at === y.plan && (id !== "evening" || y.plan >= Math.min(x.plan, was.get(id)?.at ?? x.plan))).map((y) => (y.id === "leaves" ? "the photographer" : y.the)))] : [], same = names.length ? null : S.list.find((y) => y.id !== id && y.at === x.at && y.long > 0);
  /* two short lines, never three: in a narrow window what moved too stands on the second one when the first has no room for it */ const slim = innerWidth <= 1400, at1 = x.plan < 1440 ? clock(x.plan) : spoken(x.plan), now = `${x.id === "ceremony" ? `The ceremony is at ${at1}` : x.id === "evening" ? `The evening guests come at ${at1}` : isAt({ ...x, what: cut1(x.what) }).replace(spoken(x.plan), at1)}${slim ? "" : " now"}`, more = n ? `${n > 1 ? `${n} things` : "one thing"} moved too` : "",
    /* whose hour was their own among those that moved: they hear which, and "was 5:15" beside each of them puts that one back. And who begins now before this one is over: only somebody who has just made it so can say whether that is meant */
    mine = n ? S.list.filter((y) => y.id !== id && y.by === "run" && was.has(y.id) && was.get(y.id).at !== y.plan && !was.held?.has(y.id)).map((y) => y.the) : [], w0 = was.get(id)?.at ?? x.plan, early = n || !x.long ? [] : S.list.filter((y) => y.id !== id && !y.fixed && y.long > 0 && was.get(y.id)?.at === y.plan && y.plan >= x.plan && y.plan < x.plan + x.long && y.plan >= w0 + (was.get(id)?.room || 0)),
    under = mine.length ? `${mine.length > 1 ? `${mine.length} of them had` : "One of them had"} your own time${mine.length > 1 ? "s" : ""}: ${and1(mine.map((t) => cut1(t, 26))).length > 46 ? `${cut1(mine[0], 26)} and ${mine.length - 1} more` : and1(mine.map((t) => cut1(t, 26)))}.` : early.length ? `${cap1(and1(early.map((y) => cut1(y.the, 26))))} ${early.length > 1 || isMany(early[0]) ? "begin" : "begins"} before it's over now.` : names.length ? `${cap1(and1(names).length > 46 ? `${names[0]} and ${names.length - 1} more` : and1(names))} didn't.` : same ? `${cap1(cut1(same.the))} ${isMany(same) ? "start" : "starts"} then too.` : "", apart = more && slim && now.length + more.length > 44;
  UI.tell = { of: UI.done, a: `${now}${apart ? "" : more ? `, and ${more}` : own1(id) ? ", and everything else stays" : ""}.`, b: apart ? `${cap1(more)}.${under ? ` ${under}` : ""}` : under };
  UI.only = n > 0 ? { id, m: x.plan, more: 0 } : null; UI.early = early.length ? { id, ids: early.map((y) => y.id), by: x.plan + x.long - early[0].plan } : null; UI.moved = n > 0 ? { was, can: true } : null; clearTimeout(marks); if (n > 0) marks = setTimeout(() => { if (UI.moved?.was === was) { UI.moved = null; draw({ plain: true }); } }, 24000);
};
const keep = () => {
  clearTimeout(timer); const t = UI.trial; UI.along = null; if (!t) return null; UI.trial = null; if (byWord(t)) setTimeout(() => { if (!UI.trial && !hand && !pull?.on) Arc.was(null); }, 900 * Move.slow); const was = stood(), said = do0(...t.op); if (!said) { draw({ plain: true }); return null; }
  const l = Store.S.list.filter((x) => was.has(x.id) && was.get(x.id).at !== x.plan).map((x) => x.id); if (t.op[0] === "move") tellOf(t.id, l.length - 1, was); else if (l.length) { UI.tell = { of: UI.done, a: said.replace(/ after that moved with it/, " moved too"), b: "" }; UI.moved = { was }; } draw(); news1(l); Arc.nudge(t.id); return said;
}, drop = () => { clearTimeout(timer); const t = UI.trial; UI.trial = UI.along = null; if (t) draw({ plain: true }); if (byWord(t)) Arc.was(null); return !!t; }, soon = () => { clearTimeout(timer); timer = setTimeout(keep, 850); };
/* a change that came from somewhere else, or any other one: what was being tried stands on a day that isn't there any more */
let news0 = null, news1T = -1e4; BEFORE.push((S, why) => { if (why.kind === "say") return; UI.only = UI.early = UI.moved = UI.tell = null; if (why.kind === "other" || why.kind === "load") { news0 = news0 || { was: had1(), tabs: tabs0() }; } if (UI.trial && why.kind === "other") { UI.trial = null; hand = null; loose(); } if (UI.open && !at(UI.open)) UI.open = ""; if (UI.who && !at(UI.who)) UI.who = ""; if (why.kind === "other" && !why.away) { const l = why.touched?.length ? why.touched : CORE.since("run")?.touched || []; queueMicrotask(() => ACT.came(l)); } /* it is drawn right after this, and the light comes on in the same frame */ });
const done1 = (op, ...a) => { const t = do0(op, ...a); draw(); return t; };

/* ---------- by hand ---------- */
let hand = null, pull = null, pulled = 0; const ROOT = document.documentElement, loose = () => { ROOT.removeAttribute("data-my-turn"); Arc.was(null); };
addEventListener("pointerdown", (e) => { const id = !e.button && !UI.give?.at && e.target.closest?.(".arc1") && Arc.at(e), x = id && at(id); if (!x) return; keep(); Arc.land(); Arc.svg.setPointerCapture?.(e.pointerId); const from = Arc.degrees(x.plan); UI.lit = id; hand = { id, x: e.clientX, y: e.clientY, off: Arc.angle(e) - from, deg: from, m: x.plan, on: false }; e.preventDefault(); });
/* the hour in the list, pulled. Without moving it is a press, and opens the field. A finger scrolls there */
addEventListener("pointerdown", (e) => { const id = !e.button && e.pointerType !== "touch" && e.target.closest?.("[data-hour]")?.dataset.hour, x = id && at(id); pull = x ? { id, y: e.clientY, from: x.plan, m: x.plan, on: false } : null; });
const pulls = (e) => {
  const dy = e.clientY - pull.y, x = at(pull.id); if (!pull.on) { if (Math.abs(dy) < 5) return; keep(); pull.on = true; UI.type = ""; Arc.land(); field("left")?.setPointerCapture?.(e.pointerId); Arc.was(x); ROOT.setAttribute("data-my-turn", "list"); }
  const m = mid(pull.from + Math.round(dy / 8) * (e.shiftKey ? 15 : 5), 0, LAST); if (m !== pull.m) { pull.m = m; tried(move1(x, m, goesAlong(x) && !e.altKey), pull.id, "pull"); }
};
addEventListener("click", (e) => { if (performance.now() - pulled < 250) { e.stopImmediatePropagation(); e.preventDefault(); } pulled = 0; }, true);
addEventListener("pointermove", (e) => {
  if (pull) { pulls(e); if (pull.on) return; }
  if (!hand) { const id = e.pointerType === "touch" ? "" : e.target.closest?.(".arc1") && !UI.give?.at ? Arc.at(e) : e.target.closest?.(".ln")?.dataset.id; if (id !== undefined || !e.target.closest?.(".wp1")) light(id || focused()); return; }
  if (!hand.on) { if (Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < 4) return; hand.on = true; UI.type = UI.who = ""; Arc.was(at(hand.id)); ROOT.toggleAttribute("data-my-turn", true); sight(hand.id); }
  /* across the gap at the bottom the angle jumps from the night to the morning, and the piece doesn't */
  let deg = Arc.angle(e) - hand.off; deg += 360 * Math.round((hand.deg - deg) / 360); hand.deg = deg; const x = at(hand.id), [a, b] = Arc.ends(), to = mid(deg, a, b), m = snap(Arc.minute(to), e.shiftKey ? 15 : 5);
  if (m !== hand.m || !UI.trial) { hand.m = m; tried(move1(x, m, goesAlong(x) && !e.altKey), hand.id, "hand", { turn: to }); } else { UI.trial.turn = to; Arc.drag(hand.id, to); }
});
/* its line comes into sight, all of it, clear of the edge the list fades towards */
const sight = (id, quick) => requestAnimationFrame(() => field(`t-${id}`)?.scrollIntoView({ block: "nearest", behavior: quick || Move.calm.matches ? "auto" : "smooth" }));
const let1 = (e, away) => { const h = hand; if (!h) return; hand = null; Arc.svg.releasePointerCapture?.(e.pointerId); if (!h.on) { if (!away) ACT.open(h.id); return; } ROOT.removeAttribute("data-my-turn"); if (away) { drop(); Arc.was(null); } else { keep(); setTimeout(() => { if (!hand) Arc.was(null); }, 900 * Move.slow); } };
const letGo = (away) => { const p = pull; pull = null; if (!p?.on) return; pulled = performance.now(); ROOT.removeAttribute("data-my-turn"); if (away) drop(); else keep(); setTimeout(() => { if (!hand && !pull?.on) Arc.was(null); }, 900 * Move.slow); };
addEventListener("pointerup", (e) => { letGo(); let1(e); }); addEventListener("pointercancel", (e) => { letGo(true); let1(e, true); });
document.documentElement.addEventListener?.("pointerleave", () => { if (!hand) light(focused()); });

/* ---------- by keys ---------- */
const onArc = () => document.activeElement === field("arc1"), focused = () => (byKeys && (onArc() ? UI.lit || "ceremony" : document.activeElement?.closest?.(".ln")?.dataset.id)) || "";
addEventListener("focusin", (e) => { if (byKeys) { Arc.land(); light(e.target === field("arc1") ? UI.lit || "ceremony" : e.target.closest?.(".ln")?.dataset.id || ""); } else if (!e.target.closest?.(".ln, .arc1") && !$(".ln:hover")) light(); });
addEventListener("focusout", (e) => { if ((e.target.dataset?.hour || e.target === field("arc1")) && UI.trial?.how === "keys" && !e.relatedTarget?.closest?.(".sw2")) requestAnimationFrame(() => { if (document.activeElement?.dataset?.hour !== UI.trial?.id && !onArc()) keep(); }); });
const BY = { arrowup: 1, arrowright: 1, arrowdown: -1, arrowleft: -1 }, step1 = (id, by) => { const x = at(id, seen().S), m = x && mid(x.plan + by, 0, LAST); if (!x) return; tried(move1(at(id) || x, snap(m)), id, "keys"); soon(); };
KEYS.push((e, key) => {
  const t = e.target, hour = t.dataset?.hour, by = BY[key];
  if (key === "escape") { if (hand?.on || pull?.on) { hand = pull = null; loose(); return drop() || true; } if (UI.who) return ACT.whoShut(), true; if (UI.type) return ACT.hourNo(UI.type), true; if (UI.more) { UI.more = false; draw({ plain: true }); focusOn("tab-more"); return true; } if (drop()) return true; if (UI.open) { const id = UI.open; ACT.shut(); field(`t-${id}`)?.querySelector(".rb1")?.focus({ preventScroll: true }); return true; } return UI.give ? (ACT.giveShut(), true) : false; }
  if (t === field("arc1") && !UI.give?.at) {
    if (key === "arrowup" || key === "arrowdown") { keep(); const l = Store.S.list, i = l.findIndex((x) => x.id === (UI.lit || "ceremony")); UI.lit = l[(i + (key === "arrowdown" ? 1 : -1) + l.length) % l.length].id; draw({ plain: true }); light(UI.lit); return true; }
    if (by) { step1(UI.lit || "ceremony", by * (e.shiftKey ? 15 : 5)); return true; } if (key === "enter") { UI.trial ? keep() : ACT.open(UI.lit || "ceremony"); return true; }
  }
  if (hour && by) { step1(hour, by * (e.shiftKey ? 15 : 5)); return true; } if (hour && key === "enter" && UI.trial) { keep(); return true; }
  if (t.role === "tab" && by) { const l = $$(".tb1"), n = l[(l.indexOf(t) + (key === "arrowleft" || key === "arrowup" ? -1 : 1) + l.length) % l.length]; press(n.dataset.do, n); focusOn(`tab-${UI.tab}`); return true; }
  if (t.classList?.contains("rb1") && (key === "arrowdown" || key === "arrowup")) { const l = $$(".rb1"), n = l[l.indexOf(t) + (key === "arrowdown" ? 1 : -1)]; n?.focus(); return true; }
});

addEventListener("keydown", (e) => {
  const el = e.target, id = el.dataset?.type === "hour" && el.dataset.of, by = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!id || !by || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); clearTimeout(slow);
  const x = at(id), typed = typedHour(el.value, x?.plan), from = UI.trial?.id === id && UI.trial.op[0] === "move" ? UI.trial.op[2] : typed ?? x?.plan; if (!x) return; const m = mid(snap(from + by * (e.shiftKey ? 15 : 5)), 0, LAST); el.removeAttribute("aria-invalid"); if (m === x.plan) drop(); else tried(move1(x, m), id, "type"); const f = field(`hi-${id}`); if (f) { f.value = clock(m); f.select(); }
});

/* ---------- by typing ---------- */
const typedHour = (text, was) => hourOf(text, was);
let slow = 0; const wait = (f) => { clearTimeout(slow); slow = setTimeout(f, 160); };
TYPE.hour = (v, el) => wait(() => { const x = at(el.dataset.of), m = x && typedHour(v, x.plan); if (!x || UI.type !== x.id) return; if (m === null || m === x.plan) { if (UI.trial) drop(); } else tried(move1(x, m), x.id, "type"); });
Object.assign(ACT, {
  hour: (id) => { keep(); UI.type = id; UI.who = ""; draw({ plain: true }); focusOn(`hi-${id}`, true); sight(id); },
  hourDone: (id, _, el) => { clearTimeout(slow); if (UI.type !== id) return; const x = at(id), t0 = UI.trial?.id === id && UI.trial.op[0] === "move" ? UI.trial.op[2] : null, m = x && (t0 !== null && clock(t0) === el.value.trim() ? t0 : typedHour(el.value, x.plan)), here = document.activeElement === el; if (m === null && here && el.value.trim()) { el.setAttribute("aria-invalid", "true"); el.select(); return say(`When is ${el.value.trim().slice(0, 24)}? Type an hour, such as 3:15 or half four.`, false), draw({ plain: true }); } UI.type = ""; if (x && m !== null && m !== x.plan) { UI.trial = { op: move1(x, m), id, how: "type" }; keep(); } else { UI.trial = null; draw({ plain: true }); } if (here) field(`hr-${id}`)?.focus({ preventScroll: true }); },
  hourNo: (id) => { clearTimeout(slow); UI.type = ""; UI.trial = null; draw({ plain: true }); field(`hr-${id}`)?.focus({ preventScroll: true }); },
  /* only this one, or what comes after as well: said while the hour is still being changed */
  along: (id, v) => { const x = at(id), t = UI.trial; UI.along = v === "1" || v === 1; if (t?.id === id && t.op[0] === "move") { tried(move1(x, t.op[2], UI.along), id, t.how); if (t.how !== "type") soon(); } else if (x) draw({ plain: true }); if (UI.type === id) focusOn(`hi-${id}`); else field(`hr-${id}`)?.focus({ preventScroll: true }); },
  only: () => { const o = UI.only; if (!o) return; for (let i = 0; i <= o.more; i++) Store.undo(); const was = stood(); do0("move", o.id, o.m, own1(o.id) && "alone"); tellOf(o.id, 0, was); if (!own1(o.id)) UI.tell.a = UI.tell.a.replace(/\.$/, ", and everything else stays."); draw(); news1([o.id]); if (byKeys) (field("early") || field(`hr-${o.id}`))?.focus({ preventScroll: true }); },
  stay: (id) => { const v = UI.moved, o = UI.only, w = v?.was.get(id), x = at(id); if (!w || !x) return; const m = w.at; if (!do0("move", id, m, false)) return; const l = new Map(v.was); l.held = v.was.held; l.delete(id); UI.moved = { was: l, can: true }; UI.only = o && { ...o, more: o.more + 1 }; UI.tell = { of: UI.done, a: `${cap1(cut1(x.the))} ${isMany(x) ? "stay" : "stays"} at ${clock(m)}.`, b: "The others stay moved." }; draw(); news1([id]); Arc.nudge(id); if (byKeys) field(`hr-${id}`)?.focus({ preventScroll: true }); },
  early: () => { const o = UI.early; if (!o) return; const was = stood(), t = do0("these", o.ids, o.by); if (!t) return; UI.early = null; UI.moved = { was }; UI.tell = { of: UI.done, a: t, b: "" }; draw(); news1(o.ids); for (const id of o.ids) Arc.nudge(id); if (byKeys) field(`hr-${o.ids[0]}`)?.focus({ preventScroll: true }); },
  moreTabs: () => { UI.more = !UI.more; draw({ plain: true }); if (UI.more && byKeys) $(".mp1 button")?.focus({ preventScroll: true }); },
  /* into Guests, where exactly those stand who are counted here */
  folk: (k) => (WHOLE.doors ? WHOLE.to({ part: "guests", act: "tab", id: "yes", only: k }) : WHOLE.open("Guests")),
});

/* ---------- the ceremony, when nobody has said when it is ---------- */
TYPE.askHour = (v, el) => { el.toggleAttribute("data-my-long", v.length > 5); wait(() => { const m = hourOf(v, "day"); if (m === null) { if (UI.trial) drop(); } else tried(["hour", "ceremony", m], "ceremony", "type"); }); };
/* what has just come in stays in the middle of the arc for a moment */
let stays = 0; const stay1 = (id) => { UI.last = id; clearTimeout(stays); stays = setTimeout(() => { UI.last = ""; if (seen().S) draw({ plain: true }); }, 2600 * Move.slow); };
Object.assign(ACT, { askDone: (_, __, el) => { clearTimeout(slow); const m = hourOf(el.value, "day"); if (m === null) return; UI.trial = { op: ["hour", "ceremony", m], id: "ceremony", how: "type" }; keep(); }, askNo: (_, __, el) => { el.value = ""; drop(); } });

/* ---------- adding ---------- */
TYPE.add = (v) => { UI.add = v; UI.trial = null; UI.flip = false; if (!v.trim()) UI.addT = null; draw({ plain: true }); }; TYPE.addTime = (v) => { UI.addT = v; UI.flip = false; draw({ plain: true }); };
Object.assign(ACT, {
  /* no hour in it: the words stay, and only the hour is asked for */
  askT: () => { UI.addT = UI.addT ?? ""; draw({ plain: true }); focusOn("addt"); }, noaddT: () => { UI.addT = null; draw({ plain: true }); focusOn("add"); }, flip: () => { UI.flip = !UI.flip; draw({ plain: true }); focusOn("add"); },
  add: () => { const l = readAdd(); if (!l) return; if (tooLong(l)) { focusOn("add"); return say("That is too long for one line. The rest can go into its note.", false), draw({ plain: true }); } if (!l.what) { focusOn("add"); return say("What is it? Write a word or two before the hour.", false), draw({ plain: true }); } if (l.at === null) { if (UI.addT) say(`When is ${UI.addT.trim().slice(0, 24)}? Type an hour, such as 3:15 or half four.`, false); return ACT.askT(); } const id = UI.fresh, t = do0("add", l, id); UI.fresh = newOwn(); UI.add = ""; UI.addT = null; UI.flip = false; fill("add"); const x = at(id) || (l.id && at(l.id)); if (t && x) { stay1(x.id); if (x.what.length > 34) UI.tell = { of: UI.done, a: `${isAt({ ...x, what: cut1(x.what) })}.`, b: "" }; } draw({ plain: true }); if (t && x) { fresh1([x.id]); Arc.glow([x.id]); Arc.nudge(x.id, 14); sight(x.id, true); } focusOn("add"); },
  noadd: (_, __, el) => { if (UI.add) { UI.add = ""; UI.addT = null; UI.flip = false; fill("add"); draw({ plain: true }); } else field(`tab-${UI.tab}`)?.focus({ preventScroll: true }) ?? 0; },
});

/* one light for each of them on the arc is enough: the words are said by the sentence at the top (CORE.line) */ const say2 = () => 0;

/* ---------- a line, open ---------- */
Object.assign(ACT, {
  tab: (k) => { keep(); const far = UI.more; UI.more = false; UI.tab = k; UI.open = UI.who = ""; draw({ plain: true }); if (far && byKeys) focusOn(`tab-${k}`); field("scr1")?.scrollTo(0, 0); },
  open: (id) => { keep(); UI.open = UI.open === id ? "" : id; UI.who = UI.type = ""; draw({ plain: true }); if (UI.open) sight(id); },
  /* the keyboard stands on the line again, and not on nothing */ shut: () => { const id = UI.open, in1 = document.activeElement?.closest?.(".ln")?.dataset.id === id; UI.open = ""; draw({ plain: true }); if (id && in1) field(`t-${id}`)?.querySelector(".rb1")?.focus({ preventScroll: true }); },
  longer: (id, by) => { const x = at(id, seen().S); if (!x) return; const n = x.long, s = +by > 0 ? (n < 30 ? 5 : 15) : n <= 30 ? 5 : 15; tried(["long", id, mid(n + s * +by, 0, 720), goesAlong(x)], id, "keys"); soon(); },
  name: (id, _, el) => { const x = at(id); if (x && el.value.trim() !== x.what) done1("say", id, el.value.trim()); if (document.activeElement === el) ACT.shut(); }, note: (id, _, el) => { const x = at(id); if (x && el.value.trim() !== x.note) done1("note", id, el.value.trim()); if (document.activeElement === el) ACT.shut(); },
  /* the names open at the line, right where it was pressed. Pressed again they go */
  who: (id) => { keep(); if (UI.who === id) return ACT.whoShut(); UI.who = id; UI.type = ""; UI.seek = ""; draw({ plain: true }); focusOn("wi"); if (isPhone()) requestAnimationFrame(() => $(".wp1")?.scrollIntoView({ block: "nearest", behavior: Move.calm.matches ? "auto" : "smooth" })); }, whoShut: () => { const id = UI.who; UI.who = ""; UI.seek = null; draw({ plain: true }); if (byKeys) field(`wh-${id}`)?.focus({ preventScroll: true }); },
  whoAdd: (p) => { const x = at(UI.who); if (!x) return; UI.who = ""; UI.seek = null; const t = do0("who", x.id, [...x.who.map((q) => q.id), p]); draw(); if (t) { fresh1([x.id], "who"); Arc.nudge(x.id); } if (byKeys) field(`wh-${x.id}`)?.focus({ preventScroll: true }); },
  whoFirst: () => { const x = at(UI.who), q = (UI.seek || "").trim(), p = x && q && folkFor(q, Store.S).find((p) => !x.who.some((y) => y.id === p.id)); if (p) ACT.whoAdd(p.id); else if (!q) ACT.whoShut(); }, whoNo: (p) => { const x = at(UI.who); if (x) done1("who", x.id, x.who.map((q) => q.id).filter((q) => q !== p)); focusOn("wi"); },
  out: (id) => { const l = $$(".ln"), next = l[l.findIndex((e) => e.dataset.id === id) + 1]?.dataset.id; UI.open = ""; done1("out", id); if (byTab && next) field(`t-${next}`)?.querySelector(".rb1")?.focus({ preventScroll: true }); }, back: (id) => { done1("back", id); if (!Store.S.out.length) UI.outs = false; news1([id]); }, outs: () => { UI.outs = !UI.outs; draw({ plain: true }); if (UI.outs) field("outs")?.scrollIntoView({ block: "nearest" }); },
  /* they are back from another tool, and these are different now: the line glows, the words are written in, and a piece nobody was booked for fills up */
  came: (ids) => {
    const n = news0; news0 = null; if (!n && performance.now() - news1T < 600) return; news1T = performance.now(); if (n && n.was.size) { const d = differs(n.was), l = d.map((x) => x.id).filter((id) => at(id)); countsOn(n.tabs); if (!l.length) return; const there = l.filter((id) => field(`t-${id}`)); if (there.length) sight(there[0], true); if (l.length < 9) fresh1(there, "came", new Map(d.map((x) => [x.id, x.parts]))); else news1(l); Arc.glow(l); Arc.fill(d.filter((x) => x.filled).map((x) => x.id)); say2(l); return; }
    const l = ids.filter((id) => at(id)); if (!l.length || l.length > 8) return; sight(l[0], true); fresh1(l, "came"); Arc.glow(l); Arc.fill(l.filter((id) => at(id).book?.who && !isGap(at(id)))); },
  /* somebody has pressed its name in another tool (CORE.door) */
  show: (id, keys) => { if (!at(id)) return; UI.tab = "all"; UI.open = ""; draw({ plain: true }); const e = field(`t-${id}`); e?.scrollIntoView({ block: "nearest" }); light(id); news1([id]); if (keys === true) $(".rb1", e)?.focus({ preventScroll: true }); },
});
TYPE.seek = (v) => { UI.seek = v; draw({ plain: true }); }; addEventListener("pointerdown", (e) => { if (UI.more && !e.target.closest?.(".mp1, .mr1")) { UI.more = false; draw({ plain: true }); } });
addEventListener("focusout", (e) => { if (UI.who && e.target.closest?.(".wp1")) setTimeout(() => { if (UI.who && document.hasFocus() && !document.activeElement?.closest?.(".wp1")) { UI.who = ""; UI.seek = null; draw({ plain: true }); } }, 160); });
})();
