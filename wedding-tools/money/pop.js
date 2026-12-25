/* ===== what opens under a button: a calendar, or a short menu =====
     opens("day", { then: "due:photo-p1", value: "2026-07-24", none: true, max: "", title: "Last payment, due" })     attributes for the button that opens the calendar. A day that is taken does  due:photo-p1|2026-08-28,  and "No date yet" does  due:photo-p1|
     opens("menu", { then: "payer:photo-p1", value: "us", title: "Who paid", items: [["us", "Us"], ...], add: "addPayer:photo-p1", addLabel: "Somebody else" })     add: what a typed name does
     popEl(S)      goes at the very end of what VIEW gives back
   It stands under its button, over it where there is no room below, and beside it where there is no room for either. A press beside it and Escape close it, and the cursor goes back to the button. Tab goes round inside a calendar, and closes a list. Arrows go from day to day and from line to line */
const POPS = new Map(); // what each button on the screen opens, written down again at every drawing
const opens = (kind, o) => { const k = `${kind}-${o.at || ""}${o.then}`; POPS.set(k, { kind, ...o }); return ` data-k="b-${esc(k)}" data-do="pop:${esc(k)}" aria-haspopup="${kind === "day" ? "dialog" : "menu"}" aria-expanded="${UI.pop?.k === k}"`; };
const monthOf = (iso) => iso.slice(0, 7), stepMonth = (ym, n) => { const [y, m] = ym.split("-").map(Number), i = y * 12 + m - 1 + n; return `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, "0")}`; };
const lastOf = (ym) => { const [y, m] = ym.split("-").map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
UI.pop = null;
const lastDayOf = (ym) => `${ym}-${String(lastOf(ym)).padStart(2, "0")}`;
const popped = () => UI.pop && POPS.get(UI.pop.k);
const popNow = () => $("#root .pop"); // the one that is open. While it rolls up there is a copy of it on top of the page: that was taken for an open one, and then it rolled up once more at the next press
/* The cursor goes back to the button before the page is drawn, so it is never nowhere. There is a ring round that button only for whoever uses the keyboard: after a press with the mouse a white box stood round the day until the next one */
const toOpener = (k) => $(`[data-k="b-${CSS.escape(k)}"]`)?.focus({ preventScroll: true, focusVisible: tabs });
const shutPop = (back = true) => { const k = UI.pop?.k; if (!k) return; if (back) toOpener(k); UI.pop = null; draw({ plain: true }); if (back && document.activeElement === document.body) toOpener(k); };
ACT.pop = (k) => { if (UI.pop?.k === k) return shutPop(); const p = POPS.get(k), S = Store.S, at = p.value || (p.max && p.max < S.today ? p.max : S.today); UI.pop = { k, at: p.kind === "day" ? at : p.value, month: p.kind === "day" ? monthOf(at) : null, typing: false }; draw({ plain: true }); placePop(true); };
ACT.month = (n) => { const m = stepMonth(UI.pop.month, +n), d = Math.min(+UI.pop.at.slice(8), lastOf(m)); UI.pop.month = m; UI.pop.at = `${m}-${String(d).padStart(2, "0")}`; draw({ plain: true }); placePop(); };
/* it closes and it counts in one go, and for a moment what they took is still to be seen */
ACT.take = (v = "", _, el) => { const p = popped(), k = UI.pop?.k; if (!p) return; toOpener(k); UI.pop = null; taken = v; if (v !== (p.value || "")) press(`${p.then}|${v}`, el); if (popNow()) draw({ plain: true }); taken = null; if (document.activeElement === document.body) toOpener(k); };
ACT.popType = () => { UI.pop.typing = true; draw({ plain: true }); placePop(); focusOn("pop-name"); };
ACT.popName = (_, __, el) => { const p = popped(), v = el.value.trim(); if (!p || !v) return; shutPop(); const [does, id] = p.add.split(":"); ACT[does](id, v, el); }; // not through press(): a name can have a | in it
/* A name they have typed counts when they leave its field as well, with a press beside it or with Tab. It was gone without a word then, and the money went down as their own. Only Escape takes it back */
const typedName = () => { const e = UI.pop?.typing && $('[data-k="pop-name"]', popNow() || document); return e && e.value.trim() ? e : null; };
const leavePop = () => { const e = typedName(); if (e) ACT.popName(null, null, e); else shutPop(false); };
/* most of what is still to be paid falls near the wedding: one press, and not one for every month until then */
ACT.monthWed = () => { UI.pop.at = Store.S.day; UI.pop.month = monthOf(UI.pop.at); draw({ plain: true }); placePop(); $('#root .pop [tabindex="0"]')?.focus({ preventScroll: true, focusVisible: tabs }); };
const calEl = (S, p) => {
  const { month, at } = UI.pop, [y, m] = month.split("-").map(Number), first = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, n = lastOf(month), cells = [];
  for (let i = 0; i < first; i++) cells.push("<i></i>");
  for (let d = 1; d <= n; d++) { const iso = `${month}-${String(d).padStart(2, "0")}`, wed = iso === S.day, off = !!p.max && iso > p.max; cells.push(`<button type="button" class="day${iso === S.today ? " today" : ""}${wed ? " wed" : ""}" data-k="d-${iso}" data-do="take:${iso}" tabindex="${iso === at ? 0 : -1}"${iso === p.value ? ' aria-pressed="true"' : ""}${iso === S.today ? ' aria-current="date"' : ""} aria-label="${weekday(iso)} ${d} ${MONTHS[m - 1]}${wed ? ", the wedding" : iso === S.today ? ", today" : ""}"${off ? " disabled" : ""}>${d}</button>`); }
  while (cells.length < 42) cells.push("<i></i>"); // always six weeks: then the arrows stay under the pointer from month to month
  const wedHere = !!S.day && month === monthOf(S.day), foot = wedHere ? `The wedding ${S.day < S.today ? "was" : "is"} on ${onDate(S, S.day)}` : !p.max && S.day > lastDayOf(stepMonth(monthOf(S.today), 1)) ? `<button type="button" class="cal-wed" data-k="m-wed" data-do="monthWed">Go to the wedding</button>` : month === monthOf(S.today) ? `Today is ${onDate(S, S.today)}` : "";
  return `<div class="cal-top"><button type="button" class="cal-go" data-k="m-" data-do="month:-1" data-again aria-label="${MONTHS[(m + 10) % 12]}">${ico("back")}</button><b aria-live="polite">${MONTHS[m - 1]} ${y}</b><button type="button" class="cal-go" data-k="m+" data-do="month:1" data-again aria-label="${MONTHS[m % 12]}">${ico("right")}</button></div>
  <div class="cal-grid" role="group" aria-label="${MONTHS[m - 1]} ${y}">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => `<span aria-hidden="true">${d}</span>`).join("")}${cells.join("")}</div>
  <div class="cal-foot">${p.max ? `<span class="cal-near">${[["Today", S.today], ["Yesterday", addDays(S.today, -1)]].map(([l, d]) => `<button type="button" class="cal-none" data-k="d-${l}" data-do="take:${d}"${p.value === d ? ' aria-pressed="true"' : ""}>${l}</button>`).join("")}</span>` : `<span data-raw>${foot}</span>`}${p.none ? `<button type="button" class="cal-none" data-k="d-none" data-do="take:"${p.value ? "" : ' aria-pressed="true"'}>No date yet</button>` : ""}</div>`;
};
const menuList = (p) => `${p.items.map(([v, l]) => `<button type="button" role="menuitemradio" aria-checked="${v === p.value}" class="pop-line" data-k="i-${esc(v)}" data-do="take:${esc(v)}"><span>${esc(l)}</span>${v === p.value ? ico("tick") : ""}</button>`).join("")}${p.add ? UI.pop.typing ? `<div class="fld pop-type"><input data-k="pop-name" data-enter="popName" data-esc="shutPop" aria-label="${esc(p.addLabel)}" placeholder="Their name" autocomplete="off"></div>` : `<button type="button" role="menuitem" class="pop-line" data-k="i-add" data-do="popType"><span>${esc(p.addLabel)}</span></button>` : ""}`;
ACT.shutPop = () => shutPop();
const popEl = (S) => { const p = popped(); return p ? `<div class="pop ${p.kind === "day" ? "cal" : p.add ? "pick adds" : "pick"}" data-k="pop" data-own role="${p.kind === "day" ? "dialog" : "menu"}" aria-label="${esc(p.title)}">${NARROW.top(p.title)}${p.kind === "day" ? calEl(S, p) : menuList(p)}</div>` : ""; };
/* Its ground is there at once, whole, and only what stands on it comes up. When something was taken, that is marked in it for 50 ms, and then all of it is gone in one frame. Otherwise it is gone on the press. Nothing is ever read through it (rule 13) */
let popWas = null, taken = null;
AFTER.push(() => {
  const e = popNow(), w = popWas; popWas = e ? { e, r: e.getBoundingClientRect(), look: lookOf(e) } : null; if (e || !w || taken == null && !isPhone() || still()) return;
  /* what they took is marked in the copy that goes: a day turns white, and in a list the tick stands behind that line */
  const c = copyOf(w.e); if (taken != null) for (const b of $$("[data-do^='take:']", c)) { const it = b.dataset.do === "take:" + taken; if (b.hasAttribute("aria-checked")) { b.setAttribute("aria-checked", it); b.classList.toggle("took", it); $(".ico", b)?.remove(); if (it) b.insertAdjacentHTML("beforeend", ico("tick")); } else if (b.hasAttribute("aria-pressed") || it) b.setAttribute("aria-pressed", it); }
  ghost(c, w.r, w.look, ...(isPhone() ? NARROW.down : [[{ opacity: 1 }, { opacity: 1 }], 50]));
});
/* where it stands. The page has been drawn by then, so the button is where it is going to be */
const placePop = (first) => {
  const e = popNow(), b = UI.pop && $(`[data-k="b-${CSS.escape(UI.pop.k)}"]`); if (!e || !b) return; if (isPhone()) return void (first && ($('#root .pop [tabindex="0"]') || $('#root .pop [aria-checked="true"]') || $("#root .pop .pop-line"))?.focus({ preventScroll: true })); const r = b.getBoundingClientRect(), w = e.offsetWidth, h = e.offsetHeight, under = r.bottom + 6 + h <= innerHeight - 12, over = r.top - 6 - h >= 12;
  /* No room under it or over it: beside it, so that what they pressed is still to be seen. Under a button with an edge round it, it begins where that begins. Would it stick out of the column then, it ends where the button ends.
     Under words in a sentence it begins where the column begins, when they are still under it then: it hung on a word, and letters stuck out beside it */
  const beside = !under && !over, p = b.closest(".pane"), q = p?.getBoundingClientRect(), pad = p && getComputedStyle(p), edge = p && q.left + parseFloat(pad.paddingLeft), end = p ? q.right - parseFloat(pad.paddingRight) : window.realWidth - 12, boxed = b.matches(".tall");
  const line = b.closest(".list > .row, .opened")?.getBoundingClientRect(); /* out of a line of the list it stays over the list: it ends where the line ends, and never lies on the ring */
  const left = !beside && line ? Math.min(r.left, line.right - 12 - w) : beside ? (r.left - 10 - w >= 12 ? r.left - 10 - w : r.right + 10) : boxed ? (r.left + w > end + 1 ? r.right - w : r.left) : p && edge < r.left && r.left + 24 < edge + w ? edge : r.left;
  e.style.left = `${Math.round(Math.max(12, Math.min(left, window.realWidth - 12 - w)))}px`; e.style.top = `${Math.round(under ? r.bottom + 6 : over ? r.top - 6 - h : Math.max(12, Math.min(r.top - 80, innerHeight - 12 - h)))}px`;
  if (popWas) popWas.r = e.getBoundingClientRect();
  if (first) { ($('#root .pop [tabindex="0"]') || $('#root .pop [aria-checked="true"]') || $("#root .pop button"))?.focus({ preventScroll: true }); for (const x of e.children) move(x, [{ opacity: SOFT }, { opacity: 1 }], NEW); }
};
AFTER.push(() => { if (!UI.pop) return; if (!$(`[data-k="b-${CSS.escape(UI.pop.k)}"]`)) { UI.pop = null; popNow()?.remove(); } else placePop(); });
addEventListener("pointerdown", (e) => { if (UI.pop && !e.target.closest(".pop, .ph-cover") && !e.target.closest(`[data-k="b-${CSS.escape(UI.pop.k)}"]`)) leavePop(); }, true);
addEventListener("keydown", (e) => {
  if (!UI.pop) return; const p = popped(), day = p?.kind === "day", key = e.key, inField = e.target.matches?.("input"); if (!p) return;
  if (key === "Tab" && day) { const all = $$("#root .pop button").filter((b) => !b.disabled && b.tabIndex >= 0), i = all.indexOf(document.activeElement); e.preventDefault(); e.stopPropagation(); return void all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus({ preventScroll: true }); }
  if (key === "Escape" || key === "Tab") { if (key === "Escape") e.preventDefault(); e.stopPropagation(); if (key === "Tab" && typedName()) return leavePop(); return shutPop(); } if (inField) return;
  const by = { ArrowLeft: day ? -1 : 0, ArrowRight: day ? 1 : 0, ArrowUp: day ? -7 : -1, ArrowDown: day ? 7 : 1 }[key];
  if (day && (key === "PageUp" || key === "PageDown")) { e.preventDefault(); e.stopPropagation(); ACT.month(key === "PageUp" ? -1 : 1); return void $('#root .pop [tabindex="0"]')?.focus({ preventScroll: true }); }
  if (!by) return; e.preventDefault(); e.stopPropagation();
  if (day) { let to = e.target.dataset?.k?.startsWith("d-2") ? addDays(UI.pop.at, by) : UI.pop.at; if (p.max && to > p.max) to = p.max; UI.pop.at = to; UI.pop.month = monthOf(to); draw({ plain: true }); placePop(); $('#root .pop [tabindex="0"]')?.focus({ preventScroll: true }); }
  else { const all = $$("#root .pop button"), i = all.indexOf(document.activeElement); all[(i + by + all.length) % all.length]?.focus({ preventScroll: true }); }
}, true);
