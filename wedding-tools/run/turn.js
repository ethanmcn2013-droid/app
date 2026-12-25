/* ===== changing the day =====
   A time is changed in four ways, and all of them are the same thing: it is tried first (UI.trial), so the list and the arc show what would become of the day, and kept when they let go, press Enter or stop for a moment.
     by hand      its piece of the arc is turned. The piece stays under the pointer, and the hour goes by five minutes
     by pulling   its hour in the list is pulled down for later and up for earlier, five minutes for every eight pixels. The arc goes along
     by keys      on an hour: up or right five minutes later, down or left earlier, with Shift fifteen. On the arc: left and right turn the piece that is lit, up and down light another one. However quickly somebody presses, each one counts, and all of them together are one step for Undo
     by typing    "3.15", "quarter past 3". Of the two hours that could be meant it is the one nearer to where it was */
(() => {
const at = (id, S = Store.S) => S.list.find((x) => x.id === id), snap = (m, by = 5) => Math.round(m / by) * by, mid = (n, a, b) => Math.min(b, Math.max(a, n));
/* a change that is being tried: tried(["move", "drinks", 915, true], "drinks", "keys") */
let timer = 0; const move1 = (x, m, after = UI.along ?? goesAlong(x)) => (x.id === "ceremony" || x.id === "evening" ? ["hour", x.id, m] : ["move", x.id, m, after]);
const byWord = (t) => (t?.how === "type" || t?.how === "keys") && (t.op[0] === "move" || t.op[0] === "hour");
const tried = (op, id, how, more) => { clearTimeout(timer); UI.trial = op && { op, id, how, ...more }; draw({ plain: true }); if (byWord(UI.trial)) Arc.was(at(id), Store.S); };
const keep = () => {
  clearTimeout(timer); const t = UI.trial; UI.along = null; if (!t) return null; UI.trial = null; if (byWord(t)) setTimeout(() => { if (!UI.trial && !hand && !pull?.on) Arc.was(null); }, 900 * Move.slow); const was = new Map(Store.S.list.map((x) => [x.id, x.plan])), said = do0(...t.op); if (!said) { draw({ plain: true }); return null; }
  const l = Store.S.list.filter((x) => was.has(x.id) && was.get(x.id) !== x.plan).map((x) => x.id), along = l.filter((id) => id !== t.id).length; UI.only = t.op[0] === "move" && t.op[3] && along ? { id: t.id, m: t.op[2] } : null; draw(); news1(l); Arc.nudge(t.id); return said;
}, drop = () => { clearTimeout(timer); const t = UI.trial; UI.trial = UI.along = null; if (t) draw({ plain: true }); if (byWord(t)) Arc.was(null); return !!t; }, soon = () => { clearTimeout(timer); timer = setTimeout(keep, 850); };
/* a change that came from somewhere else, or any other one: what was being tried stands on a day that isn't there any more */
BEFORE.push((S, why) => { if (why.kind === "say") return; UI.only = null; if (UI.trial && why.kind === "other") { UI.trial = null; hand = null; loose(); } if (UI.open && !at(UI.open)) UI.open = ""; });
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
  if (!hand) { const id = e.pointerType === "touch" ? "" : e.target.closest?.(".arc1") && !UI.give?.at ? Arc.at(e) : e.target.closest?.(".ln")?.dataset.id; if (id !== undefined || !e.target.closest?.(".pop1")) light(id || focused()); return; }
  if (!hand.on) { if (Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < 4) return; hand.on = true; UI.type = ""; Arc.was(at(hand.id)); ROOT.toggleAttribute("data-my-turn", true); }
  /* across the gap at the bottom the angle jumps from the night to the morning, and the piece doesn't */
  let deg = Arc.angle(e) - hand.off; deg += 360 * Math.round((hand.deg - deg) / 360); hand.deg = deg; const x = at(hand.id), [a, b] = Arc.ends(), to = mid(deg, a, b), m = snap(Arc.minute(to), e.shiftKey ? 15 : 5);
  if (m !== hand.m || !UI.trial) { hand.m = m; tried(move1(x, m, goesAlong(x) && !e.altKey), hand.id, "hand", { turn: to }); } else { UI.trial.turn = to; Arc.drag(hand.id, to); }
});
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
  if (key === "escape") { if (hand?.on || pull?.on) { hand = pull = null; loose(); return drop() || true; } if (drop()) return true; if (UI.open) { const id = UI.open; ACT.shut(); field(`t-${id}`)?.querySelector(".rb1")?.focus({ preventScroll: true }); return true; } return UI.give?.at ? (ACT.giveShut(), true) : false; }
  if (t === field("arc1") && !UI.give?.at) {
    if (key === "arrowup" || key === "arrowdown") { keep(); const l = Store.S.list, i = l.findIndex((x) => x.id === (UI.lit || "ceremony")); UI.lit = l[(i + (key === "arrowdown" ? 1 : -1) + l.length) % l.length].id; draw({ plain: true }); light(UI.lit); return true; }
    if (by) { step1(UI.lit || "ceremony", by * (e.shiftKey ? 15 : 5)); return true; } if (key === "enter") { UI.trial ? keep() : ACT.open(UI.lit || "ceremony"); return true; }
  }
  if (hour && by) { step1(hour, by * (e.shiftKey ? 15 : 5)); return true; } if (hour && key === "enter" && UI.trial) { keep(); return true; }
  if (t.role === "tab" && by) { const l = $$(".tb1"), n = l[(l.indexOf(t) + (key === "arrowleft" || key === "arrowup" ? -1 : 1) + l.length) % l.length]; press(n.dataset.do, n); focusOn(`tab-${UI.tab}`); return true; }
  if (t.classList?.contains("rb1") && (key === "arrowdown" || key === "arrowup")) { const l = $$(".rb1"), n = l[l.indexOf(t) + (key === "arrowdown" ? 1 : -1)]; n?.focus(); return true; }
});

/* ---------- by typing ---------- */
const typedHour = (text, was) => hourOf(text, was);
let slow = 0; const wait = (f) => { clearTimeout(slow); slow = setTimeout(f, 160); };
TYPE.hour = (v, el) => wait(() => { const x = at(el.dataset.of), m = x && typedHour(v, x.plan); if (!x || UI.type !== x.id) return; if (m === null || m === x.plan) { if (UI.trial) drop(); } else tried(move1(x, m), x.id, "type"); });
Object.assign(ACT, {
  hour: (id) => { keep(); UI.type = id; UI.seek = null; draw({ plain: true }); focusOn(`hi-${id}`, true); },
  hourDone: (id, _, el) => { clearTimeout(slow); if (UI.type !== id) return; const x = at(id), m = x && typedHour(el.value, x.plan), here = document.activeElement === el; if (m === null && here && el.value.trim()) { el.setAttribute("aria-invalid", "true"); el.select(); return say(`When is ${el.value.trim().slice(0, 24)}? Type an hour, such as 3:15 or half four.`, false), draw({ plain: true }); } UI.type = ""; if (x && m !== null && m !== x.plan) { UI.trial = { op: move1(x, m), id, how: "type" }; keep(); } else { UI.trial = null; draw({ plain: true }); } if (here) field(`hr-${id}`)?.focus({ preventScroll: true }); },
  hourNo: (id) => { clearTimeout(slow); UI.type = ""; UI.trial = null; draw({ plain: true }); field(`hr-${id}`)?.focus({ preventScroll: true }); },
  /* only this one, or what comes after as well: said while the hour is still being changed */
  along: (id, v) => { const x = at(id), t = UI.trial; UI.along = v === "1" || v === 1; if (t?.id === id && t.op[0] === "move") { tried(["move", id, t.op[2], UI.along], id, t.how); if (t.how !== "type") soon(); } else if (x) draw({ plain: true }); if (UI.type === id) focusOn(`hi-${id}`); else field(`hr-${id}`)?.focus({ preventScroll: true }); },
  only: () => { const o = UI.only; if (!o) return; Store.undo(); UI.only = null; const was = new Map(Store.S.list.map((x) => [x.id, x.plan])); done1("move", o.id, o.m); news1([o.id]); },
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
  add: () => { const l = readAdd(); if (!l) return; if (!l.what) { focusOn("add"); return say("What is it? Write a word or two before the hour.", false), draw({ plain: true }); } if (l.at === null) { if (UI.addT) say(`When is ${UI.addT.trim().slice(0, 24)}? Type an hour, such as 3:15 or half four.`, false); return ACT.askT(); } const id = UI.fresh, t = do0("add", l, id); UI.fresh = newOwn(); UI.add = ""; UI.addT = null; UI.flip = false; fill("add"); const x = at(id) || (l.id && at(l.id)); if (t && x) stay1(x.id); draw({ plain: true }); if (t && x) { news1([x.id]); Arc.nudge(x.id, 10); field(`t-${x.id}`)?.scrollIntoView({ block: "nearest" }); } focusOn("add"); },
  noadd: (_, __, el) => { if (UI.add) { UI.add = ""; UI.addT = null; UI.flip = false; fill("add"); draw({ plain: true }); } else el?.blur?.(); },
});

/* ---------- a line, open ---------- */
Object.assign(ACT, {
  tab: (k) => { keep(); UI.tab = k; UI.open = ""; UI.seek = null; draw({ plain: true }); field("scr1")?.scrollTo(0, 0); },
  open: (id) => { keep(); UI.open = UI.open === id ? "" : id; UI.seek = null; UI.type = ""; draw({ plain: true }); if (UI.open) requestAnimationFrame(() => field(`t-${id}`)?.scrollIntoView({ block: "nearest", behavior: Move.calm.matches ? "auto" : "smooth" })); },
  shut: () => { UI.open = ""; UI.seek = null; draw({ plain: true }); },
  longer: (id, by) => { const x = at(id, seen().S); if (!x) return; const n = x.long, s = +by > 0 ? (n < 30 ? 5 : 15) : n <= 30 ? 5 : 15; tried(["long", id, mid(n + s * +by, 0, 720), goesAlong(x)], id, "keys"); soon(); },
  name: (id, _, el) => { const x = at(id); if (x && el.value.trim() !== x.what) done1("say", id, el.value.trim()); if (document.activeElement === el) ACT.shut(); }, note: (id, _, el) => { const x = at(id); if (x && el.value.trim() !== x.note) done1("note", id, el.value.trim()); if (document.activeElement === el) ACT.shut(); },
  who: (id) => { keep(); UI.open = id; UI.type = ""; UI.seek = ""; draw({ plain: true }); focusOn(`wi-${id}`); requestAnimationFrame(() => field(`t-${id}`)?.scrollIntoView({ block: "nearest" })); },
  whoAdd: (id, p, on) => { const here = byTab || on === true; const x = at(id); if (!x) return; UI.seek = null; fill(`wi-${id}`); done1("who", id, [...x.who.map((q) => q.id), p]); field(`t-${id}`)?.querySelector(here ? ".wf1 input" : ".rb1")?.focus({ preventScroll: true }); if (here) { UI.seek = null; draw({ plain: true }); } },
  whoFirst: (id) => { const x = at(id), q = (UI.seek || "").trim(), p = q && Store.people(q, 5).find((p) => !x.who.some((y) => y.id === p.id)); if (p) ACT.whoAdd(id, p.id, true); }, whoNo: (id, p) => { const x = at(id); if (x) done1("who", id, x.who.map((q) => q.id).filter((q) => q !== p)); }, noseek: (_, __, el) => { if (UI.seek) { UI.seek = ""; el.value = ""; draw({ plain: true }); } else if (UI.seek === "") { UI.seek = null; draw({ plain: true }); } else ACT.shut(); },
  out: (id) => { const l = $$(".ln"), next = l[l.findIndex((e) => e.dataset.id === id) + 1]?.dataset.id; UI.open = ""; done1("out", id); if (byTab && next) field(`t-${next}`)?.querySelector(".rb1")?.focus({ preventScroll: true }); }, back: (id) => { done1("back", id); if (!Store.S.out.length) UI.outs = false; news1([id]); }, outs: () => { UI.outs = !UI.outs; draw({ plain: true }); if (UI.outs) field("outs")?.scrollIntoView({ block: "nearest" }); },
  /* somebody has pressed its name in another tool (CORE.door) */
  show: (id, keys) => { if (!at(id)) return; UI.tab = "all"; UI.open = ""; draw({ plain: true }); const e = field(`t-${id}`); e?.scrollIntoView({ block: "nearest" }); light(id); news1([id]); if (keys === true) $(".rb1", e)?.focus({ preventScroll: true }); },
});
TYPE.seek = (v) => { UI.seek = v; draw({ plain: true }); };
addEventListener("focusin", (e) => { if (e.target.dataset?.type === "seek" && UI.seek === null) { UI.seek = ""; draw({ plain: true }); } });
addEventListener("focusout", (e) => { if (e.target.dataset?.type === "seek") setTimeout(() => { if (UI.seek !== null && !document.activeElement?.closest?.(".wf1")) { UI.seek = null; draw({ plain: true }); } }, 160); });
})();
