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
/* Where all of them stand, how much time there is for each, and the day itself as it is */ const stood = (S = Store.S) => Object.assign(new Map(S.list.map((x) => [x.id, { at: x.plan, room: roomOf(x, S) }])), { D: S });
/* What the page says to a new hour: how many went along with it. Under it what they have to know, the most important first, for as long as there is room in one line: what stands in the way now, whose hour stayed because they typed it themselves or others were told it, what has less time now, what begins before this one is over. Two lines, never three.
   Beside it stands one button (nextEl). Those that stayed come along with it. Or, when nothing did, what went along goes back and only this one has moved. In the list stands for a while where each of them was */
const cap1 = (t) => t[0].toUpperCase() + t.slice(1), and1 = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
/* long words of their own, shorter: a sentence has one line */ const brief = (t) => (t ? Store.S.list.reduce((s, y) => ((y.own || y.the === y.what) && y.what.length > 24 ? s.split(y.what).join(the1(y)) : s), t) : "");
const room2 = () => (isPhone() ? 66 : innerWidth > 1700 ? 64 : UI.give?.id ? 38 : 60), under1 = (l) => { let t = ""; for (const p of l) if (p && (!t || t.length + p.length < room2())) t += (t && " ") + p; return t; };
/* what has less time now than before: "Dinner is 15 minutes shorter." */
const less1 = (id, was) => { const S = Store.S, l = S.list.map((y) => [y, y.id !== id && y.long > 0 && was.has(y.id) ? was.get(y.id).room - roomOf(y, S) : 0]).filter(([, n]) => n >= 10); return !l.length ? "" : l.length > 1 ? `${cap1(and1(l.map(([y]) => the1(y))))} are shorter.` : `${cap1(the1(l[0][0]))} ${isMany(l[0][0]) ? "are" : "is"} ${lasts(l[0][1])} shorter.`; };
const stay1 = (l) => (!l.length ? "" : l.length > 2 ? `${l.length} of your own times stayed.` : `${cap1(and1(l.map((y) => the1(y))))} stayed.`), marked = (was, can) => { UI.moved = { was, can }; clearTimeout(marks); marks = setTimeout(() => { if (UI.moved?.was === was) { UI.moved = null; draw({ plain: true }); } }, 24000); };
let told1 = 0; const tellOf = (id, n, was) => {
  const S = Store.S, x = at(id), own = own1(id), many = isMany(x), slim = innerWidth <= 1400, at1 = x.plan < 1440 ? clock(x.plan) : spoken(x.plan), w0 = was.get(id)?.at ?? x.plan; told1 = performance.now();
  /* those that would have gone along, and didn't because they typed them themselves: looked for in the day as it was before */ const st = own ? stayed(was.D, S) : { ids: n ? behind(was.D, id, true) : [], by: x.plan - w0 }, mine = n ? st.ids.map((k) => at(k)).filter(Boolean) : [];
  /* and who begins now before this one is over: only somebody who has just made it so can say whether that is meant */ const early = n || !x.long ? [] : S.list.filter((y) => y.id !== id && !y.fixed && y.long > 0 && was.get(y.id)?.at === y.plan && y.plan >= x.plan && y.plan < x.plan + x.long && y.plan >= w0 + (was.get(id)?.room || 0));
  /* and whoever those would run into goes along with them */ const chain = early.map((y) => y.id), may = new Set(own ? S.list.filter((y) => y.on !== "evening" && !y.theirs).map((y) => y.id) : behind(S, id)), by1 = early.length ? x.plan + x.long - early[0].plan : 0; for (const y of S.list) if (early.length && may.has(y.id) && !chain.includes(y.id) && y.long > 0 && y.plan > x.plan && y.id !== id && chain.some((k) => at(k).plan < y.plan && at(k).plan + by1 + roomOf(at(k), S) > y.plan)) chain.push(y.id);
  const now = slim ? `${x.id === "ceremony" ? "Ceremony" : x.id === "evening" ? "Evening guests" : cut1(x.what, 26)} at ${at1}` : `${x.id === "ceremony" ? `The ceremony is at ${at1}` : x.id === "evening" ? `The evening guests come at ${at1}` : isAt({ ...x, what: cut1(x.what) }).replace(spoken(x.plan), at1)} now`, same = S.list.find((y) => y.id !== id && y.at === x.at && y.long > 0);
  UI.tell = { of: UI.done, a: `${now}${n ? (slim ? `, ${n} more moved` : `, and ${n > 1 ? `${n} things` : "one thing"} moved with ${x.id === "ceremony" || !many ? "it" : "them"}`) : own ? (slim ? ", the rest stays" : ", and everything else stays") : ""}.`,
    b: under1([brief(clash(was.D, S, [...st.ids, id])), own && n && mine.length < 3 ? brief(st.text) : stay1(mine), less1(id, was), early.length > 0 && `${early.length > 2 ? `${early.length} things begin` : `${cap1(and1(early.map((y) => the1(y))))} ${early.length > 1 || isMany(early[0]) ? "begin" : "begins"}`} before it's over now.`, same && `${cap1(the1(same))} ${isMany(same) ? "start" : "starts"} then too.`]) };
  UI.early = mine.length ? { ids: mine.map((y) => y.id), by: st.by } : early.length ? { ids: chain, by: by1, all: chain.length > early.length } : null; UI.only = !UI.early && n > 0 ? { id, m: x.plan, name: the1(x, 20) } : null; if (n > 0) marked(was, true); else UI.moved = null;
};
/* longer or shorter, and what comes after it went along */
const tellLong = (id, said, n, was, by) => { const l = behind(was.D, id, true).map((k) => at(k)).filter(Boolean); told1 = performance.now(); UI.tell = { of: UI.done, a: brief(said).replace(/ after that moved with it/, " moved too"), b: under1([brief(clash(was.D, Store.S, l.map((y) => y.id))), stay1(l), less1(id, was)]) }; UI.early = l.length && by ? { ids: l.map((y) => y.id), by } : null; marked(was); };
/* the button beside the news is about the last change, and after any other press it is gone */
addEventListener("click", (e) => { if (!UI.only && !UI.early || performance.now() - told1 < 400) return; const b = e.target.closest?.("[data-do], .arc1"); if (!b || /^(?:only|early|stay|undo|redo)\b/.test(b.dataset.do || "")) return; UI.only = UI.early = null; setTimeout(() => draw({ plain: true })); }, true);
const keep = () => {
  clearTimeout(timer); const t = UI.trial; UI.along = null; if (!t) return null; UI.trial = null; if (byWord(t)) setTimeout(() => { if (!UI.trial && !hand && !pull?.on) Arc.was(null); }, 900 * Move.slow); const was = stood(), said = do0(...t.op); if (!said) { draw({ plain: true }); return null; }
  const l = Store.S.list.filter((x) => was.has(x.id) && was.get(x.id).at !== x.plan).map((x) => x.id); if (t.op[0] === "move") tellOf(t.id, l.filter((k) => k !== t.id).length, was); else if (l.length && t.op[0] === "long") tellLong(t.id, said, l.length, was, at(t.id).long - was.D.list.find((x) => x.id === t.id).long); else if (l.length) { UI.tell = { of: UI.done, a: said, b: "" }; marked(was); } draw(); news1(l); Arc.nudge(t.id); return said;
}, drop = () => { clearTimeout(timer); const t = UI.trial; UI.trial = UI.along = null; if (t) draw({ plain: true }); if (byWord(t)) Arc.was(null); return !!t; }, soon = () => { clearTimeout(timer); timer = setTimeout(keep, 850); };
/* a change that came from somewhere else, or any other one: what was being tried stands on a day that isn't there any more */
let news0 = null, news1T = -1e4, day0 = null; AFTER.push(() => { if (!document.hidden && !UI.trial) day0 = Store.S; }); BEFORE.push((S, why) => { if (why.kind === "say") return; UI.only = UI.early = UI.moved = UI.tell = UI.back = UI.bad = null;
  /* the ceremony has another hour, said in Guests or on another device: what they typed here has stayed, and can come along from here as well */ if (day0 && (why.kind === "other" || why.kind === "load")) { const st = stayed(day0, S.list ? S : Store.S); if (st.ids.length) { const N = S.list ? S : Store.S, cer = day0.at !== N.at, was = new Map(day0.list.map((x) => [x.id, x.plan])), n = N.list.filter((x) => !own1(x.id) && was.has(x.id) && was.get(x.id) !== x.plan).length, at1 = clock(cer ? N.at : N.evening);
      UI.early = { ids: st.ids, by: st.by, other: true, a: innerWidth <= 1400 ? `${cer ? "Ceremony" : "Evening guests"} at ${at1}${n ? `, ${n} more moved` : ""}.` : `${cer ? "The ceremony is" : "The evening guests come"} at ${at1} now${n ? `, and ${n > 1 ? `${n} things` : "one thing"} moved with ${cer ? "it" : "them"}` : ""}.`, b: under1([st.clash.length < 60 && st.clash, stay1(N.list.filter((x) => st.ids.includes(x.id)))]) }; } } if (why.kind === "other" || why.kind === "load") { news0 = news0 || { was: had1(), tabs: tabs0() }; } if (UI.trial && why.kind === "other") { UI.trial = null; hand = null; loose(); } if (UI.open && !at(UI.open)) UI.open = ""; if (UI.who && !at(UI.who)) UI.who = ""; if (why.kind === "other" && !why.away) { const l = why.touched?.length ? why.touched : CORE.since("run")?.touched || []; queueMicrotask(() => ACT.came(l)); } /* it is drawn right after this, and the light comes on in the same frame */ });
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
/* what lies open in the phone goes first, and then the phone. Out of the field in there as well: no other key of the page is asked in a field */
const shutIn = () => { if (!UI.give?.open) return false; UI.give = { ...UI.give, open: null, find: "" }; draw({ plain: true }); return true; };
addEventListener("keydown", (e) => { if (e.key === "Escape" && e.target.matches?.("input[data-h-type]") && shutIn()) e.preventDefault(); });
KEYS.push((e, key) => {
  const t = e.target, hour = t.dataset?.hour, by = BY[key];
  if (key === "escape") { if (hand?.on || pull?.on) { hand = pull = null; loose(); return drop() || true; } if (UI.who) return ACT.whoShut(), true; if (UI.type) return ACT.hourNo(UI.type), true; if (UI.more) { UI.more = false; draw({ plain: true }); focusOn("tab-more"); return true; } if (drop()) return true; if (UI.open) { const id = UI.open; ACT.shut(); field(`t-${id}`)?.querySelector(".rb1")?.focus({ preventScroll: true }); return true; } if (shutIn()) return true; return UI.give ? (ACT.giveShut(), true) : false; }
  if (t === field("arc1") && !UI.give?.at) {
    if (key === "arrowup" || key === "arrowdown") { keep(); const l = Store.S.list, i = l.findIndex((x) => x.id === (UI.lit || "ceremony")); UI.lit = l[(i + (key === "arrowdown" ? 1 : -1) + l.length) % l.length].id; draw({ plain: true }); light(UI.lit); return true; }
    if (by) { step1(UI.lit || "ceremony", by * (e.shiftKey ? 15 : 5)); return true; } if (key === "enter") { UI.trial ? keep() : ACT.open(UI.lit || "ceremony"); return true; }
  }
  if (hour && by) { step1(hour, by * (e.shiftKey ? 15 : 5)); return true; } if (hour && key === "enter" && UI.trial) { keep(); return true; }
  /* Enter keeps it from wherever they are in the open hour, also from one of the two answers */ if (key === "enter" && t.role === "radio" && UI.type) { const id = UI.type, f = field(`hi-${id}`); if (f) { UI.along = t.dataset.k === "al-1"; f.focus({ preventScroll: true }); ACT.hourDone(id, null, f); } return true; }
  if (t.role === "radio" && by) { const n = t.nextElementSibling || t.previousElementSibling; if (n) press(n.dataset.do, n); return true; }
  if (t.role === "tab" && (by || key === "home" || key === "end")) { const l = $$('.tb1[role="tab"]'), n = key === "home" ? l[0] : key === "end" ? l.at(-1) : l[(l.indexOf(t) + (key === "arrowleft" || key === "arrowup" ? -1 : 1) + l.length) % l.length]; press(n.dataset.do, n); focusOn(`tab-${UI.tab}`); return true; }
  if (t.classList?.contains("rb1") && (key === "arrowdown" || key === "arrowup")) { const l = $$(".rb1"), n = l[l.indexOf(t) + (key === "arrowdown" ? 1 : -1)]; n?.focus(); return true; }
});

addEventListener("keydown", (e) => {
  const el = e.target, id = el.dataset?.type === "hour" && el.dataset.of, by = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!id || !by || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); clearTimeout(slow);
  const x = at(id), typed = typedHour(el.value, x?.plan), from = UI.trial?.id === id && UI.trial.op[0] === "move" ? UI.trial.op[2] : typed ?? x?.plan; if (!x) return; UI.bad = null; const m = mid(snap(from + by * (e.shiftKey ? 15 : 5)), 0, LAST); el.removeAttribute("aria-invalid"); if (m === x.plan) drop(); else tried(move1(x, m), id, "type"); const f = field(`hi-${id}`); if (f) { f.value = clock(m); f.select(); }
});

/* ---------- by typing ---------- */
const typedHour = (text, was) => hourOf(text, was);
let slow = 0; const wait = (f) => { clearTimeout(slow); slow = setTimeout(f, 160); };
const canRead = (t) => `We can't read “${cut1(t.trim(), 18)}”. Try 3:15 or half four.`, fine = () => { if (UI.bad) { UI.bad = null; draw({ plain: true }); } };
/* the answer about the field that adds goes when they leave it */ addEventListener("focusout", (e) => { if (UI.bad?.at === "add" && e.target.closest?.(".addf")) setTimeout(() => { if (!document.activeElement?.closest?.(".addf")) fine(); }); });
TYPE.hour = (v, el) => (fine(), wait(() => { const x = at(el.dataset.of), m = x && typedHour(v, x.plan); if (!x || UI.type !== x.id) return; if (m === null || m === x.plan) { if (UI.trial) drop(); } else tried(move1(x, m), x.id, "type"); }));
Object.assign(ACT, {
  hour: (id) => { keep(); UI.type = id; UI.bad = null; UI.who = ""; draw({ plain: true }); focusOn(`hi-${id}`, true); sight(id); },
  hourDone: (id, _, el) => { clearTimeout(slow); if (UI.type !== id) return; const x = at(id), t0 = UI.trial?.id === id && UI.trial.op[0] === "move" ? UI.trial.op[2] : null, m = x && (t0 !== null && clock(t0) === el.value.trim() ? t0 : typedHour(el.value, x.plan)), here = document.activeElement === el; if (m === null && here && el.value.trim()) { UI.bad = { at: "hour", of: id, text: canRead(el.value) }; UI.trial = null; draw({ plain: true }); return el.select(); } UI.type = ""; UI.bad = null; if (x && m !== null && m !== x.plan) { UI.trial = { op: move1(x, m), id, how: "type" }; keep(); } else { UI.trial = null; draw({ plain: true }); } if (here) field(`hr-${id}`)?.focus({ preventScroll: true }); },
  hourNo: (id) => { clearTimeout(slow); UI.type = ""; UI.bad = null; UI.trial = null; draw({ plain: true }); field(`hr-${id}`)?.focus({ preventScroll: true }); },
  /* only this one, or what comes after as well: said while the hour is still being changed */
  along: (id, v) => { const x = at(id), t = UI.trial; UI.along = v === "1" || v === 1; if (t?.id === id && t.op[0] === "move") { tried(move1(x, t.op[2], UI.along), id, t.how); if (t.how !== "type") soon(); } else if (x) draw({ plain: true }); if (UI.type === id) focusOn(`hi-${id}`); else field(`hr-${id}`)?.focus({ preventScroll: true }); },
  only: () => { const o = UI.only; if (!o) return; Store.undo(); const was = stood(); do0("move", o.id, o.m, own1(o.id) && "alone"); tellOf(o.id, 0, was); draw(); news1([o.id]); if (byKeys) (field("early") || field(`hr-${o.id}`))?.focus({ preventScroll: true }); },
  stay: (id) => { const v = UI.moved, w = v?.was.get(id), x = at(id); if (!w || !x) return; const m = w.at; if (!do0("move", id, m, false)) return; const l = new Map(v.was); l.D = v.was.D; l.delete(id); UI.moved = { was: l, can: true }; told1 = performance.now(); UI.tell = { of: UI.done, a: `${cap1(the1(x, 34))} ${isMany(x) ? "stay" : "stays"} at ${clock(m)}.`, b: "The others stay moved." }; draw(); news1([id]); Arc.nudge(id); if (byKeys) field(`hr-${id}`)?.focus({ preventScroll: true }); },
  early: () => { const o = UI.early; if (!o) return; const was = stood(), t = do0("these", o.ids, o.by); if (!t) return; UI.early = null; told1 = performance.now(); marked(was); UI.tell = { of: UI.done, a: brief(t), b: under1([brief(clash(was.D, Store.S, o.ids)), less1("", was)]) }; draw(); news1(o.ids); for (const id of o.ids) Arc.nudge(id); if (byKeys) field(`hr-${o.ids[0]}`)?.focus({ preventScroll: true }); },
  /* the plus at the top, on a phone */ adding1: () => { focusOn("add"); field("addf")?.scrollIntoView({ block: "center", behavior: Move.calm.matches ? "auto" : "smooth" }); },
  moreTabs: () => { UI.more = !UI.more; draw({ plain: true }); if (UI.more && byKeys) $(".mp1 button")?.focus({ preventScroll: true }); },
  /* into Guests, where exactly those stand who are counted here */
  folk: (k) => (WHOLE.doors ? WHOLE.to({ part: "guests", act: "tab", id: "yes", only: k }) : WHOLE.open("Guests")),
});

/* ---------- the ceremony, when nobody has said when it is ---------- */
TYPE.askHour = (v, el) => { el.toggleAttribute("data-my-long", v.length > 5); wait(() => { const m = hourOf(v, "day"); if (m === null) { if (UI.trial) drop(); } else tried(["hour", "ceremony", m], "ceremony", "type"); }); };
/* what has just come in stays in the middle of the arc for a moment */
let stays = 0; const stays1 = (id) => { UI.last = id; clearTimeout(stays); stays = setTimeout(() => { UI.last = ""; if (seen().S) draw({ plain: true }); }, 2600 * Move.slow); };
Object.assign(ACT, { askDone: (_, __, el) => { clearTimeout(slow); const m = hourOf(el.value, "day"); if (m === null) return; UI.trial = { op: ["hour", "ceremony", m], id: "ceremony", how: "type" }; keep(); }, askNo: (_, __, el) => { el.value = ""; drop(); } });

/* ---------- adding ---------- */
TYPE.add = (v) => { UI.add = v; UI.trial = UI.bad = UI.only = UI.early = null; UI.flip = false; if (!v.trim()) UI.addT = null; draw({ plain: true }); }; TYPE.addTime = (v) => { UI.addT = v; UI.bad = null; UI.flip = false; draw({ plain: true }); };
Object.assign(ACT, {
  /* no hour in it: the words stay, and only the hour is asked for */
  askT: () => { UI.addT = UI.addT ?? ""; draw({ plain: true }); focusOn("addt"); }, noaddT: () => { UI.addT = UI.bad = null; draw({ plain: true }); focusOn("add"); }, flip: () => { UI.flip = !UI.flip; draw({ plain: true }); focusOn("add"); },
  add: () => { const l = readAdd(); if (!l) return; if (tooLong(l)) { focusOn("add"); UI.bad = { at: "add", text: "That is too long for one line. The rest can go into its note." }; return draw({ plain: true }); } if (!l.what) { focusOn("add"); UI.bad = { at: "add", text: "What is it? Write a word or two before the hour." }; return draw({ plain: true }); } if (l.at === null) { if (UI.addT?.trim()) UI.bad = { at: "add", text: canRead(UI.addT) }; return ACT.askT(); } const id = UI.fresh, t = do0("add", l, id); UI.fresh = newOwn(); UI.add = ""; UI.addT = null; UI.flip = false; fill("add"); /* where it stands can only be seen in the whole day */ UI.tab = "all"; const x = at(id) || (l.id && at(l.id)); if (t && x) { stays1(x.id); if (x.what.length > 34) UI.tell = { of: UI.done, a: t.replace(x.what, cut1(x.what)), b: "" }; } draw({ plain: true }); if (t && x) { fresh1([x.id]); Arc.glow([x.id]); Arc.nudge(x.id, 14); sight(x.id, true); } focusOn("add"); },
  noadd: (_, __, el) => { UI.bad = null; if (UI.add) { UI.add = ""; UI.addT = null; UI.flip = false; fill("add"); draw({ plain: true }); } else field(`tab-${UI.tab}`)?.focus({ preventScroll: true }) ?? 0; },
});

/* ---------- Undo ----------
   After it one reads, and hears, what is true again: "Undone. Drinks are at 3 o'clock again." What is crossed out is only ever something that isn't true any more, and that is so for what was done in the other tools. Whoever got the link already finds nothing there */
ACT.undo = () => {
  const W = CORE.W, was = stood(), t = Store.undo(); if (t) { say(null); say(first1(t), false, true); const b = back(W, CORE.W), g = UI.give; if (b) UI.back = { of: UI.note, a: `Undone. ${brief(b)}`, b: "" }; if (g?.id && !g.out) UI.give = { id: g.id, name: g.name, at: "open" }; }
  draw(); if (t) { const l = Store.S.list.filter((x) => was.has(x.id) && (was.get(x.id).at !== x.plan)).map((x) => x.id); if (l.length) news1(l); } if (!Store.canUndo && document.activeElement === document.body) field("redo")?.focus({ preventScroll: true });
};
ACT.lower = () => { const s = field("scr1"); s?.scrollBy({ top: s.clientHeight - 90, behavior: Move.calm.matches ? "auto" : "smooth" }); };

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
  /* the cross of an open line: what they have just typed there is kept, as when they go elsewhere */ closes: (id) => { const n = field(`ni-${id}`), f = field(`nf-${id}`); if (n) ACT.name(id, null, n); if (f?.isConnected) ACT.note(id, null, f); if (UI.open === id) ACT.shut(); if (byTab) field(`t-${id}`)?.querySelector(".rb1")?.focus({ preventScroll: true }); },
  /* they are back from another tool, and these are different now: the line glows, the words are written in, and a piece nobody was booked for fills up */
  came: (ids) => {
    /* back from the paper: the keyboard is on what led there */ const k2 = UI.left2; if (k2) { UI.left2 = ""; setTimeout(() => { if ([null, document.body].includes(document.activeElement)) (field(k2) || field("print"))?.focus({ preventScroll: true }); }, 480); }
    const n = news0; news0 = null; if (!n && performance.now() - news1T < 600) return; news1T = performance.now(); if (n && n.was.size) { const d = differs(n.was), l = d.map((x) => x.id).filter((id) => at(id)); countsOn(n.tabs); if (!l.length) return; const there = l.filter((id) => field(`t-${id}`)); if (there.length) sight(there[0], true); if (l.length < 9) fresh1(there, "came", new Map(d.map((x) => [x.id, x.parts]))); else news1(l); Arc.glow(l); Arc.fill(d.filter((x) => x.filled).map((x) => x.id)); say2(l); return; }
    const l = ids.filter((id) => at(id)); if (!l.length || l.length > 8) return; sight(l[0], true); fresh1(l, "came"); Arc.glow(l); Arc.fill(l.filter((id) => at(id).book?.who && !isGap(at(id)))); },
  /* somebody has pressed its name in another tool (CORE.door) */
  show: (id, keys) => { if (!at(id)) return; UI.tab = "all"; UI.open = ""; draw({ plain: true }); const e = field(`t-${id}`); e?.scrollIntoView({ block: "nearest" }); light(id); news1([id]); if (keys === true) $(".rb1", e)?.focus({ preventScroll: true }); },
});
TYPE.seek = (v) => { UI.seek = v; draw({ plain: true }); }; addEventListener("pointerdown", (e) => { if (UI.more && !e.target.closest?.(".mp1, .mr1")) { UI.more = false; draw({ plain: true }); } });
addEventListener("focusout", (e) => { if (UI.who && e.target.closest?.(".wp1")) setTimeout(() => { if (UI.who && document.hasFocus() && !document.activeElement?.closest?.(".wp1")) { UI.who = ""; UI.seek = null; draw({ plain: true }); } }, 160); });
})();
