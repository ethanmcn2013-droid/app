/* ===== a sheet: from the bottom on a phone, over the card on a computer =====
   The page behind it can't be reached until it is closed, and closing puts the keyboard back where it was. That is done with the
   dark cover and the Tab key, never with inert: a browser can go on treating a card that was redrawn meanwhile as switched off */
let sheetFrom = null, sheetAct = "", sheetPid = "", sheetEnd = null, sheetHand = true, sheetBy = null, lastBtn = null; // sheetBy: the button it was opened with
const sheet = (title, html, sub = "", o = {}) => {
  sheetEnd = o.end || null;
  const again = !!$("#sheet"); if (again) $("#sheet").remove(); else { sheetBy = lastBtn; sheetFrom = document.activeElement; sheetAct = sheetFrom?.dataset?.act || ""; sheetPid = sheetFrom?.dataset?.pid || ""; sheetHand = handed; }
  const w = document.createElement("div"); w.id = "sheet"; w.className = again ? "again" : "";
  w.innerHTML = `<div class="scrim" data-act="closesheet"></div><div class="bs" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="bs-h"><div><h4 aria-level="2">${esc(title)}</h4>${sub ? `<p>${esc(sub)}</p>` : ""}</div><button class="x" data-act="closesheet" aria-label="Close ${esc(title)}">${ico("close")}</button></div><div class="bs-list">${html}</div>${o.foot ? `<div class="bs-foot">${o.foot}</div>` : ""}</div>`;
  document.body.append(w);
  const b = $(".bs", w);
  if (!isPhone()) { const c = $("#hh")?.getBoundingClientRect(), v = $(".views").getBoundingClientRect(); Object.assign(b.style, c?.width ? { left: c.left + "px", top: c.top + "px", width: c.width + "px", maxHeight: c.height + "px" } : { left: f2(v.x + v.width / 2 - 210) + "px", top: f2(v.y + v.height * .28) + "px", width: "420px", maxHeight: f2(v.height * .6) + "px" }); }
  // on a phone it can be pushed back down with a thumb
  let y0 = null;
  $(".bs-h", w).addEventListener("pointerdown", (e) => { if (!isPhone() || e.target.closest("button")) return; y0 = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); });
  $(".bs-h", w).addEventListener("pointermove", (e) => { if (y0 != null) b.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  const up = (e) => { if (y0 == null) return; const far = e.clientY - y0; y0 = null; far > 60 ? closeSheet() : (b.style.transform = ""); };
  $(".bs-h", w).addEventListener("pointerup", up); $(".bs-h", w).addEventListener("pointercancel", up);
  focusOn($(".bs-row.now", w) || $(".bs-row:not([disabled])", w) || $(".x", w)); $("#root").setAttribute("aria-hidden", "true");
  // it fades out at the bottom while there is more below
  const l = $(".bs-list", w), more = () => l.classList.toggle("more", l.scrollHeight - l.scrollTop - l.clientHeight > 6); l.addEventListener("scroll", more, { passive: true }); more();
};
/* the left bar and the top bar aren't under it. A press there closes it first, and what opened it does no more than that */
document.addEventListener("click", (e) => { const b = lastBtn = e.target.closest?.("button") || null; if (!$("#sheet") || !b?.closest(".sb, .tb")) return; const same = b === sheetBy; closeSheet(same); if (same) { e.preventDefault(); e.stopPropagation(); } }, true);
const closeSheet = (back = true) => {
  const s = $("#sheet"), end = sheetEnd; if (!s) return; sheetEnd = null;
  if ($("[data-rename]", s)) endRename(true); // a name being typed is kept, or refused with the reason
  s.removeAttribute("id"); s.style.cssText = "position:fixed;inset:0;z-index:60;pointer-events:none"; // what #sheet gave it, or it drops behind the page before it has faded
   $("#root").removeAttribute("aria-hidden");
  if (!back) { if (s.contains(document.activeElement)) document.activeElement.blur(); } else focusOn(sheetFrom?.isConnected && sheetFrom !== document.body ? sheetFrom : isPhone() && sheetPid && $(`#root [data-act="${sheetAct}"][data-pid="${CSS.escape(sheetPid)}"]`) || sheetAct && $(`#root [data-act="${sheetAct}"]`) || $("#hh"), sheetHand || !keys);
  s.setAttribute("aria-hidden", "true");
  const p = isPhone(), a = anim($(".bs", s), p ? [{ transform: $(".bs", s).style.transform || "none" }, { transform: "translateY(100%)" }] : [{ opacity: 0 }, { opacity: 0 }], { duration: p ? MS.way : MS.new, fill: "forwards" }); // on a computer it is gone at once, so its words never lie on those of the card, and the dark cover lifts
  anim($(".scrim", s), [{ opacity: 1 }, { opacity: 0 }], { duration: MS.new, fill: "forwards" });
  a ? a.finished.then(() => s.remove(), () => s.remove()) : s.remove(); end?.();
};
/* What a sheet is about can go while it is open, when the other one of the two takes a guest or a table away. Nothing in it can be pressed any more then, so it goes too. What was being typed about somebody who has gone goes with them */
const sheetOver = () => {
  const s = $("#sheet"), d = s?.dataset; if (!s) return; const who = d.one || $("[data-needs]", s)?.dataset.needs;
  if (d.pid && !tableOf(d.pid) || who && !P[who] || d.table && !T(d.table) || d.next && S.queue[0] !== d.next || d.going && !S.going) { sheetEnd = null; closeSheet(false); }
};
const row = (act, data, main, right, o = {}) => `<button class="bs-row${o.now ? " now" : ""}${o.wrap ? " wrap" : ""}" data-act="${act}" ${data} ${o.off ? "disabled" : ""}>${o.pic || ""}<span class="tx"><b>${main}</b>${o.sub ? `<span>${o.sub}</span>` : ""}</span>${right ? `<span class="rt-tx${o.go ? " go" : ""}">${right}</span>` : ""}</button>`;

/* everybody by their whole name, one they share only once, as in Guests: Ronan, Nessa and Oisín Gallagher. Somebody without a name yet is a guest of the others */
const fullNames = (ids) => {
  const l = []; for (const id of ids) { const p = P[id], f = p.guest && ids.length > 1 ? "a guest" : full(id), s = p.last && !p.guest && f.endsWith(" " + p.last) ? p.last : "", n = s ? f.slice(0, -s.length - 1) : f, q = l[l.length - 1]; if (s && q?.s === s) q.n.push(n); else l.push({ s, n: [n] }); }
  const say = l.map((q) => andList(q.n) + (q.s && ` ${q.s}`)); return l.some((q) => q.n.length > 1) ? say.join(", ") : andList(say);
};
/* ----- everybody: who is to seat, who was seated just now, who has not replied, then every table with its people ----- */
const listSheet = () => {
  // who came together, at one table, is one line
  const wait = S.tables.flatMap((t) => { const l = t.seats.filter((id) => id && P[id].nr), seen = new Set(); return l.flatMap((id) => { if (seen.has(id)) return []; const ids = (groupOf(id) || [id]).filter((q) => l.includes(q)); ids.forEach((q) => seen.add(q)); return [{ ids, t }]; }); }), did = S.did.slice(0, 8);
  const c = counts(), whole = (h) => esc(fullNames(HH[h].people));
  /* y said yes and w haven't replied. Each heading counts its own people: whoever has no table under the first, whoever has one under the last */
  const h5 = (t, y = 0, w = 0) => `<h5 aria-level="3">${t}${y || w ? `<span class="num">${!w ? plural(y, "guest") : y ? `${plural(y, "guest")}, and ${w} with no reply` : `${w} with no reply`}</span>` : ""}</h5>`;
  sheet("Whole list", `${h5("To seat", c.left, c.open - c.left)}${S.queue.map((h, i) => row("first", `data-h="${h}"`, whole(h), i ? "Seat next" : "Next up", { go: !!i, now: !i, wrap: true, sub: esc(openText(h)) })).join("") || `<p class="bs-none">${nobody() ? "Nobody to seat yet." : "Everybody has a seat."}</p>`}
    ${did.length ? h5("Seated just now") + did.map((h) => { const t = tableOf(HH[h].people[0]); return row("change", `data-h="${h}"`, whole(h), "Change", { go: true, wrap: true, sub: t ? `At ${esc(inText(t))}` : "" }); }).join("") : ""}
    ${wait.length ? h5("Have a table, no reply yet", wait.reduce((a, w) => a + w.ids.length, 0)) + wait.map(({ ids, t }) => row("see", `data-id="${esc(t.id)}" data-pid="${ids.join()}"`, esc(fullNames(ids)), esc(t.name), { wrap: true })).join("") : ""}
    ${c.placed ? h5("At the tables", c.seated, c.placed - c.seated) + S.tables.filter(taken).map((t) => row("seetable", `data-id="${esc(t.id)}"`, esc(t.name), `${taken(t)} of ${t.cap}`, { sub: esc(andList(names(t.seats.filter(Boolean)))), wrap: true })).join("") : ""}`);
};
/* bring a household to the front */
const seatFirst = (h) => { if (S.queue[0] === h || !S.queue.includes(h)) return; S.queue = [h, ...S.queue.filter((q) => q !== h)]; S.look = S.hi = S.just = null; S.note = { text: `${cap1(HH[h].short)} next.`, same: true }; queueMicrotask(save); }; // looking at somebody is no step: Undo goes on saying what was done last
/* a household that was seated comes back to the front of the list, and their chairs are free again */
const unseat = (h) => {
  const ids = HH[h].people; if (!ids.some(tableOf) || S.queue.includes(h)) return;
  remember(`Changing ${HH[h].short}`); const was = new Set(ids.map(tableOf)), t0 = was.size === 1 && tableOf(ids[0]), seats = t0 && ids.map((id) => t0.seats.indexOf(id)); /* the chairs they had, see backAt */ S.had = t0 ? { h, id: t0.id, seats, together: seats.flatMap((i, k) => seats.slice(k + 1).filter((j) => beside(t0, i, j))).length >= seats.length - 1 } : null;
  for (const t of S.tables) t.seats = t.seats.map((s) => ids.includes(s) ? null : s);
  S.queue.unshift(h); S.did = S.did.filter((x) => x !== h);
  const l = choicesFor(h); nextBest.delete(h); delete S.mine[h]; if (l[1] && was.has(l[0])) { S.offer[h] = l[1].id; nextBest.set(h, l[1].id); } else if (S.offer[h]) S.mine[h] = false; // they are being moved, so it isn't the table they have just left that is suggested, but the next best. Was it another one they left, then the best one is suggested, and theirs stays on the card
  S.look = S.hi = null; S.note = { text: `${cap1(HH[h].short)} ${ids.length > 1 ? "have" : "has"} no table now.` };
};

/* ----- find a guest ----- */
/* an empty box offers what people look for most: who can't eat what, and who hasn't answered */
const NEEDS = [["allergy", "Allergies"], ["vegetarian", "Vegetarian"], ["no reply", "No reply yet"], ["on the day", "Needs something on the day"]], needName = (q) => (NEEDS.find((n) => n[0] === q) || [])[1] || "";
const fdRow = (act, data, html) => `<button class="fd-row" role="option" tabindex="-1" data-act="${act}" ${data}>${html}</button>`;
const needRows = () => NEEDS.map(([q, l]) => [q, l, findGuests(q).length]).filter((r) => r[2]).map(([q, l, n]) => fdRow("show", `data-q="${q}"`, `<b>${l}</b>${S.show === q ? ico("check") : ""}<span class="wh">${plural(n, "guest")}</span>`)).join("");
/* Everybody with the same need, lit where they sit, with their names. It stands in the box like something that was typed, and stays while tables are
   opened and closed. The x, Escape, a second press on it and Show everyone end it, and so does picking somebody up, seating somebody, or Print */
const showNeed = (q) => {
  if (S.view === "print") { setFind(needName(q)); return drawFound(); }
  const on = S.show !== q, stay = keys && document.activeElement?.id === "find"; shut = true; stay ? (S.find = S.need = "") : endFind(); if (S.arrange) setArrange(false); if (isPhone() && S.view === "seat") go("room");
  S.show = on ? q : ""; S.hi = S.look = S.open = null; if (stay) drawFound(); drawAll(); if (stay) $("#find").select();
};
const endShow = () => { if (S.show) { S.show = ""; drawAll(); } };
/* the same people as a list, by table, to read out or to send on. On a phone this is the answer, and the room can light them up after */
const needText = (q, n = findGuests(q).length) => q === "on the day" ? `${plural(n, "guest")} ${n === 1 ? "needs" : "need"} something on the day` : q === "no reply" ? `No reply yet from ${plural(n, "guest")}` : `${plural(n, "guest")} ${q === "vegetarian" ? n === 1 ? "is vegetarian" : "are vegetarian" : `${n === 1 ? "has" : "have"} an allergy`}`;
const needSheet = (q) => {
  const l = findGuests(q), same = l.every((o) => o.why === l[0].why);
  const rows = []; for (const o of l) { const k = (o.t?.id || "") + (same ? "" : o.why || ""), r = rows.find((x) => x.k === k); if (r) r.l.push(o); else rows.push({ k, t: o.t, why: same ? "" : o.why, l: [o] }); }
  sheet(needText(q), rows.map((r) => row("found", `data-pid="${r.l[0].p.id}"`, esc(andList(r.l.map((o) => o.p.last ? full(o.p.id) : o.p.n))), r.t ? esc(r.t.name) : "Still to seat", { sub: esc(r.why || ""), wrap: true })).join(""), "", { foot: `<button class="btn" data-act="copynames">${ico("copy")}Copy the names</button><button class="btn" data-act="showroom">Show in the room</button>` });
  $("#sheet").dataset.need = q;
};
const copyNames = async (b) => {
  const q = $("#sheet")?.dataset.need || S.show, l = findGuests(q); if (!l.length) return;
  const same = l.every((o) => o.why === l[0].why), who = (o) => (o.p.last ? full(o.p.id) : o.p.n) + (same || !o.why ? "" : ` (${o.why.toLowerCase()})`), txt = [needText(q), ...[...S.tables, null].map((t) => [t, l.filter((o) => (o.t || null) === t)]).filter((x) => x[1].length).map(([t, m]) => `${t ? t.name : "Still to seat"}: ${andList(m.map(who))}`)].join("\n");
  const was = b._was ||= b.innerHTML; b.style.minWidth = f2(b.getBoundingClientRect().width) + "px"; b.innerHTML = `${ico("check")}Copied`; clearTimeout(b._t); b._t = setTimeout(() => { if (b.isConnected) b.innerHTML = was; }, 2000);
  try { await navigator.clipboard.writeText(txt); S.note = { text: `Copied ${plural(l.length, "name")}. Paste ${l.length > 1 ? "them" : "it"} into an email.` }; drawHead(); } catch { b.innerHTML = "Could not copy here"; }
};
/* a window that is wide but not very tall, such as a laptop's: the title and the tabs share one row there */
const low = () => !isPhone() && innerHeight <= 780;
/* what is being looked for, typed or pressed. Something nobody is called is nothing to look at: the room stays as it is */
const asked = () => S.show || (S.find && findGuests(S.find).length ? S.find : "");
/* what stands in the box: what was typed, or the need that was chosen */
const inBox = () => S.find || needName(S.show);
/* the box is also how somebody is put beside somebody else, and how a free chair is filled. It asks that only when it was opened for it: the one at the top finds, also while somebody is in the hand */
const asks = () => S.want ? "Who sits here?" : S.not ? "Not beside…" : S.by ? "Sit beside…" : "Find a guest", forHand = () => S.by && S.carry;
/* the box comes to where it was asked for: over the button that was pressed, or beside the chair. Its place at the top is for when
   nobody asked. A chair's neighbours stay in sight, since they are what decides who it is for: the box goes out to the side the
   chair is on, or past the whole table where a side has no room for it */
const findHome = () => { const f = $(".find"); if (!f.classList.contains("near")) return; f.classList.remove("near", "up"); f.removeAttribute("style"); };
const findNear = (r, over) => {
  const f = $(".find"), h = over ? Math.max(44, r.height) : 44, w = over ? Math.max(320, r.width) : 320, mid = r.top + r.height / 2, v = $(".views").getBoundingClientRect(), lo = over ? 16 : Math.max(16, v.left + 10), hi = over ? window.realWidth - 16 : Math.min(window.realWidth - 16, v.right - 10); let up = mid > innerHeight / 2, x = r.right - w, y = mid - h / 2;
  if (!over) {
    const c = r.by, side = r.left + r.width / 2 < (c.left + c.right) / 2 ? r.left - 14 - w : r.right + 14; x = side;
    if (side >= lo && side + w <= hi) up = mid < (c.top + c.bottom) / 2 ? mid - v.top > 290 : mid > innerHeight - 260;
    else {
      const over1 = c.top - v.top - h - 30, under1 = innerHeight - c.bottom - h - 30, x2 = side < r.left ? c.right + 14 : c.left - 14 - w; up = c.top + c.bottom > innerHeight; if ((up ? over1 : under1) < 170) up = over1 > under1;
      if (Math.max(over1, under1) < 170 && x2 >= lo && x2 + w <= hi) { x = x2; up = mid > innerHeight - 260; } else { x = r.left + r.width / 2 - w / 2; y = up ? c.top - h - 10 : c.bottom + 10; }
    }
  }
  x = clamp(x, lo, hi - w); f.style.setProperty("--fh", Math.round((up ? y - v.top : innerHeight - y - h) - 20) + "px");
  f.classList.add("near"); f.classList.toggle("up", up); Object.assign(f.style, { left: f2(x) + "px", top: f2(y) + "px", width: f2(w) + "px", height: f2(h) + "px" }); for (const e of f.children) if (e.id !== "found") comeUp(e); // it covers what it stands on from the first frame, and so does its list
};
const openFind = (r, over) => { findHome(); $(".head").classList.add("finding"); if (r && !isPhone()) findNear(r, over); $("#find").focus(); drawFound(); };
/* somebody of theirs on this chair, and where that puts the others: "Orla here, Tom in the next chair" */
const wouldSit = ({ id, i }, h) => {
  const l = HH[h]?.people || [], t = T(id); if (l.length < 2 || !fits(t, h)) return ""; const p = S.pick; S.pick = { h, id, i }; const { seats, together } = offerPlan(t, h); S.pick = p;
  const k = seats.indexOf(i), rest = l.filter((_, j) => j !== k); return k < 0 ? "" : `${P[l[k]].n} here, ${rest.length > 1 ? "the others" : P[rest[0]].n} in ${together ? rest.length > 1 ? "the next chairs" : "the next chair" : rest.length > 1 ? "other chairs" : "another chair"}`;
};
const wantRows = () => { const t = T(S.want.id), l = S.queue.filter((h) => fits(t, h)).slice(0, 3); return `<p class="fd-more">${l.length ? "Somebody still to seat, or type a name." : `Type a name to put them in this chair at ${esc(inText(t))}.`}</p>${l.map((h) => { const by = wouldSit(S.want, h); return fdRow("found", `data-pid="${HH[h].people[0]}"`, `<b>${esc(titleOf(HH[h]))}</b>${by ? `<span class="nb">${esc(by)}</span>` : ""}`); }).join("")}`; };
/* the free chair beside somebody. Next to one of their own, if there is a choice */
const chairBy = (pid, who = S.carry) => { const t = tableOf(pid), i = t ? t.seats.indexOf(pid) : -1, l = i < 0 ? [] : [nextSeat(t, i), nextSeat(t, i, -1)].filter((j) => j != null && (!t.seats[j] || t.seats[j] === who)), kin = (j) => [nextSeat(t, j), nextSeat(t, j, -1)].some((k) => k != null && together(t.seats[k], who)); return l.length ? l.sort((a, b) => (t.seats[b] === who) - (t.seats[a] === who) || kin(b) - kin(a))[0] : null; };
/* a need typed in the box, with the tables on the screen: they answer it, where the people sit. A list would only be in front of them, so it
   waits for Enter */
const needTyped = () => {
  const q = S.find.trim(); if (!q || S.carry || S.want || S.arrange || isPhone() || S.view === "print" || pose.mode === "none") return ""; const l = findGuests(q); if (l.length < 2 || !l.every((o) => o.why)) return "";
  return NEEDS.map((n) => n[0]).find((n) => { const m = findGuests(n); return m.length === l.length && m.every((o) => l.some((x) => x.p === o.p)); }) || "";
};
const needLine = () => `<span class="hint need" role="status"><b>${needText(S.need)}</b> <span>Enter for the list</span></span>`;
/* The list under the box. The best hit has the light and stands first, Enter is a press on it, Up and Down move the light, and so does the mouse. The cursor never leaves the box */
let lit = -1, shut = false, cameFrom = null; // which line has the light, whether the list was put away, and what had the keyboard before the box did
const rowsNow = () => $$("#found .fd-row");
const light = (n, seen) => {
  const l = rowsNow(), i = $("#find"); lit = l.length ? clamp(n, -1, l.length - 1) : -1; l.forEach((e, k) => { e.id = "fd-" + k; e.setAttribute("aria-selected", k === lit); });
  lit < 0 ? i.removeAttribute("aria-activedescendant") : i.setAttribute("aria-activedescendant", "fd-" + lit); if (seen) l[lit]?.scrollIntoView({ block: "nearest" });
  const e = l[lit], b = e && $("b", e); if (b) { e.classList.remove("nokey"); e.classList.toggle("nokey", b.scrollWidth > b.clientWidth + 1); } // a long name goes before the sign
};
const syncFind = () => { const i = $("#find"), v = inBox(), ask = asks(); if (i.value !== v) i.value = v; if (i.placeholder !== ask) i.placeholder = ask; $(".find").classList.toggle("has", !!v); };
/* Whom the one in the hand is not to sit beside: those it is so for already, then the ones beside them now, and anybody by name. A second press on one of them lets the two sit together again */
const keptFrom = (id) => APART.filter((two) => two.includes(id)).map((two) => two.find((x) => x !== id));
const notRow = (id) => { const kept = keptFrom(S.carry).includes(id), t = tableOf(id), p = P[id]; return fdRow("found", `data-pid="${id}"`, `<b>${esc(p.last ? full(id) : p.n)}</b>${kept ? ico("check") : ""}<span class="wh">${kept ? `Not beside ${esc(P[S.carry].m)}` : nextTo(S.carry).includes(id) ? `Beside ${esc(P[S.carry].m)} now` : t ? esc(t.name) : "Still to seat"}</span>${kept ? `<span class="nb">${press1()} to let them sit together</span>` : ""}`); };
const notBy = (q) => { const l = q ? findGuests(q).map((o) => o.p.id) : [...new Set([...keptFrom(S.carry), ...nextTo(S.carry).filter((id) => !COUPLE.includes(id))])], w = l.filter((id) => id !== S.carry && P[id]).slice(0, 7); return [w.map(notRow).join("") + (q ? w.length ? "" : `<p class="fd-more">${l.length ? `${esc(P[S.carry].n)} is the one you are moving.` : `Nobody called ${esc(q)}.`}</p>` : `<p class="fd-more">${w.length ? "Or type a name." : "Type a name."} ${esc(P[S.carry].n)} is never suggested beside them.</p>`), w.length && q ? 0 : -1, q ? plural(w.length, "guest") : ""]; };
let sayT = 0; const drawFound = () => {
  const near = forHand(), box = $("#found"), i = $("#find"), q = S.find.trim(), say = $("#findSay"), show = (html, n = 0, words = "") => { const was = box.hidden; box.innerHTML = html; box.hidden = !html; if (S.show && was === !!html) drawTags(); i.setAttribute("aria-expanded", !!html); light(n); clearTimeout(sayT); sayT = setTimeout(() => { if (say.textContent !== words) say.textContent = words; }, words ? 500 : 0); /* when their fingers rest, and not after every letter */ }; syncFind();
  if (S.not && S.carry) return document.activeElement !== i || shut ? show("") : show(...notBy(q));
  if (!q) return show(document.activeElement !== i || shut ? "" : S.want ? wantRows() : S.carry ? `<p class="fd-more">${near ? `Type a name to put ${esc(P[S.carry].m)} beside them.` : "Type a name to see where they sit."}</p>` : needRows(), S.want ? 0 : -1);
  const every = findGuests(q), e0 = every[0], early = !e0 || !near ? "" : e0.p.id === S.carry ? `${e0.p.n} is the one you are moving.` : e0.t ? "" : `${full(e0.p.id)} has no seat yet, so nobody can sit beside them.`, l = every.filter((o) => !near || (o.t && o.p.id !== S.carry)), top = l.slice(0, 7), where = (o) => !o.t ? "Still to seat" : !near || chairBy(o.p.id) != null ? esc(o.t.name) : `${esc(o.t.name)}, no free chair beside`, whom = (o) => { const by = near && o.t && chairBy(o.p.id) != null; return `${by ? "Beside " : ""}${esc(o.p.last ? full(o.p.id) : by ? o.p.m : o.p.n)}`; };
  if (S.need) return show("");
  // a kind of guest, asked for in the room, is answered by the room: the list would only be in front of it
  if (S.view === "room" && !S.carry && !isPhone() && S.whole !== q && l.length > 4 && l.every((o) => o.t && o.why && o.why === l[0].why)) return show(`<p class="fd-more"><b>${plural(l.length, "guest")}</b>. ${esc(l[0].why)}. They are lit in the room.</p>${fdRow("wholefind", "", "<b>Show the list</b>")}`, 0, `${plural(l.length, "guest")}, lit in the room`);
  /* What they type may be in another tool, or it is somebody who can't come: a line like the others, and Enter goes there. While somebody is on their way to a chair it is only said */
  const there = NEXT.find(q, l.length > 0), side = S.want || near ? "" : there.map((x) => fdRow("to", `data-part="${x.part}" data-id="${esc(x.id)}"`, `<b>${esc(x.name)}</b>${D.S.gone[x.id] ? "<span>Can't come</span>" : ""}<span class="wh">In ${x.where}</span>`)).join("");
  if (!l.length && side) return show(side, 0, `Nobody called ${q} has a place here. ${there[0].name} ${there[0].tail}`);
  if (!l.length) {
    const x = there[0], none = early || (x ? D.S.gone[x.id] ? `${x.name} can't come.` : `${x.name} ${x.tail}.` : `Nobody called ${q}.`), new1 = NEXT.add && !x && !S.want && !near && /\p{L}.*\p{L}/u.test(q) && !TOPICS.some(([re]) => re.test(plain(q)));
    return show(`<p class="fd-more">${esc(none)}</p>${new1 ? fdRow("addthere", "", `<b>Add ${esc(q)}</b><span class="wh">In Guests</span>`) : ""}`, new1 ? 0 : -1, none + (new1 ? " Enter adds them in Guests." : ""));
  }
  const by = (o) => S.want ? o.t ? "" : wouldSit(S.want, o.h) : !near && o.t && l.length < 4 ? cap1(besideNow(o.p.id)) : "";
  show(top.map((o) => fdRow("found", `data-pid="${o.p.id}"`, `<b>${whom(o)}</b>${o.why ? `<span>${esc(o.why)}</span>` : ""}<span class="wh">${where(o)}</span>${by(o) ? `<span class="nb">${esc(by(o))}</span>` : ""}`)).join("")
    + (l.length > top.length ? `<p class="fd-more">${plural(l.length - top.length, "more", "more")}. Keep typing to narrow it.</p>` : side), 0, plural(l.length, "guest"));
};
const setFind = (v) => { const was = S.need, had = S.show; S.find = v; S.hi = null; S.show = ""; S.need = needTyped(); shut = false; drawFound(); if (had) return drawAll(); if (was !== S.need) { if (S.view === "seat") setHTML($("#rHead"), rHeadHTML()); else if (S.view === "room") drawHead(); } if (S.view === "print") drawPrintFind(); else drawStage(); };
const endWant = () => { S.not = S.by = false; if (!S.want) return; S.want = null; $$(".det-dot.want").forEach((e) => e.classList.remove("want")); };
const endFind = () => { endWant(); findHome(); $(".head").classList.remove("finding"); if (S.find) setFind(""); $("#find").blur(); drawFound(); };
/* Escape empties the box and the cursor stays. The next one gives the keyboard back to whatever had it */
const escFind = () => {
  if (S.find || S.show) { S.find ? setFind("") : endShow(); shut = false; return drawFound(); }
  const f = cameFrom; endFind(); if (keys) focusOn(f?.isConnected && f.getClientRects().length ? f : f?.dataset?.act && $(`#root [data-act="${f.dataset.act}"]`) || null);
};
/* and after Enter it is on whoever was found: their name at the table that is open, the table, or the card */
const onGuest = (pid) => {
  if (!keys) return; const t = tableOf(pid); if (S.view === "print") return focusOn($("#pDeck .doc.cur"));
  focusOn(S.view === "seat" ? $("#hh") : $(`#lens .det-lab[data-pid="${CSS.escape(pid)}"]`) || (t && $(`#tables [data-id="${CSS.escape(t.id)}"]`)));
};
/* what is said in the guest list while somebody is in the hand. They stay there: now the couple can go on and find them a chair */
const inHand = (f) => { const { carry, from, seen, look, open, rest } = S, done = f(); if (P[carry] && tableOf(carry)) Object.assign(S, { carry, from, seen, look, open, rest }); return done; };
/* nobody stays in the hand who isn't there any more, or has no chair to be moved from */
const stillHeld = () => { if (!S.carry || tableOf(S.carry)) return; S.carry = aimed = null; S.rest = false; chip().classList.remove("on"); };
const handDown = () => { if (!S.carry) return; S.carry = aimed = null; S.rest = false; chipGo(); chip().classList.remove("on"); };
const keepOff = (a, b) => { S.carry = a; if (!inHand(() => setApart(a, b, !keptFrom(a).includes(b)))) S.note = { text: `${P[a].n} and ${P[b].m} are a couple.` }; drawAll(); };
const goToGuest = (pid) => {
  const t = tableOf(pid), want = S.want, by = forHand(), not = S.not && S.carry, b0 = want && $(".find").getBoundingClientRect(); endFind(); S.just = S.two = null;
  if (not) return keepOff(S.carry, pid);
  if (want) return fillChair(want, pid, b0);
  if (by && t) {
    const i = chairBy(pid); if (t.seats[i] === by) { dropCarry(); S.note = { text: `${P[by].n} is beside ${P[pid].m} already.` }; return drawHead(); }
    if (i != null) return moveTo(t.id, i);
    S.hi = pid; if (S.view === "room") S.open = t.id; else S.look = t.id; S.note = { text: `There is no free chair beside ${P[pid].m}. ${press1()} somebody to swap with ${P[by].m}.` }; return drawAll();
  }
  // looked up while somebody is on the move: their table is there, with its free chairs, and the one in the hand stays in it
  if (S.carry && t && S.view !== "print") { const own = pid === S.carry; S.hi = own ? null : pid; if (S.view === "room") S.open = t.id; else S.look = t.id; S.note = { text: own ? `${P[pid].n} is the one you are moving.` : `${P[pid].n} is at ${inText(t)}.` }; drawAll(); return here([[T(t.id), t.seats.indexOf(pid)]]); }
  handDown(); if (!t) { const h = S.queue.find((q) => HH[q].people.includes(pid)); if (S.view === "print") { S.hi = pid; return drawPrintFind(); } seatFirst(h); S.look = S.hi = null; /* whoever is next already is shown too, when a table was being looked at */ S.note = { text: `${P[pid].n} is still to seat.`, same: true }; return S.view === "seat" ? drawAll() : go("seat", { keep: true }); }
  if (S.view === "print") { S.hi = pid; drawPrintFind(); return; }
  if (S.view === "room") { if (S.arrange) setArrange(false); S.hi = pid; openTable(t.id); return; }
  if (!S.queue.length && isPhone()) { go("room"); S.hi = pid; openTable(t.id, pid); return; }
  S.look = t.id; S.hi = pid; S.note = { text: `${P[pid].n} is at ${inText(t)}.`, same: true }; drawAll();
};

/* ===== choosing a chair =====
   A free chair is a thing to press. With somebody lit it moves them along, with a household waiting it is where they will sit, and
   otherwise it asks who should have it. */
const pickSeat = (id, i) => {
  const h = S.queue[0], t = T(id); if (!h || !fits(t) || settling()) return;
  const was = offerTable() === t && !S.look ? offerSeats(t) : null, spots = was && labSpots(); peek(null);
  S.offer[h] = id; S.mine[h] = true; S.pick = { h, id, i }; S.look = S.hi = null; S.note = { text: `${wouldSit({ id, i }, h) || nearText(t) || "This chair"}.`, hush: true }; // seen on the card, and read aloud
  drawAll(); if (keys) focusOn($(S.view === "room" ? "#roomFoot .btn.pri" : "#acts .btn-keep")); /* chair, Enter, seated */ if (was) glide(t, offerSeats(t).map((j, k) => [was[k], j]).filter(([a, b]) => a != null && a !== b), { was: spots });
};
const askSeat = (id, i) => { endFind(); S.want = { id, i }; const l = $$(`.det-dot[data-id="${CSS.escape(id)}"][data-seat="${i}"]`); l.forEach((e) => e.classList.add("want")); const e = l.find((q) => q.getBoundingClientRect().width); if (!e) return openFind();
  const r = e.getBoundingClientRect(), all = $$(".det-lab, .det-dot", e.closest("#lens, #hero")).map((q) => ($(".nmx", q) || q).getBoundingClientRect()).filter((q) => q.width);
  openFind({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height, by: { left: Math.min(...all.map((q) => q.left)), right: Math.max(...all.map((q) => q.right)), top: Math.min(...all.map((q) => q.top)), bottom: Math.max(...all.map((q) => q.bottom)) } });
};
const fillChair = ({ id, i }, pid, b0) => {
  const t = T(id), h = S.queue.find((q) => HH[q].people.includes(pid)); if (!t || t.seats[i]) return;
  if (!h) { S.carry = pid; return moveTo(id, i); }
  if (!fits(t, h)) { S.note = { text: `${cap1(inText(t))} has no room for ${HH[h].short}.` }; return drawHead(); }
  const s = snap(); seatFirst(h); if (S.view !== "room" || settling()) return pickSeat(id, i);
  // the question has been answered, so they sit down: no second button says yes to it
  S.offer[h] = id; S.mine[h] = true; S.pick = { h, id, i }; S.look = S.hi = S.note = null; roomKeep(s, b0);
};
/* the ones somebody came with, while they are still at another table and there is room for them here */
const mates = () => {
  const pid = S.just, t = pid && (S.hi === pid || (S.view === "room" && !S.open && !S.hi)) && tableOf(pid), w = t && S.swap?.a === pid ? S.swap.b : null, u = w && tableOf(w); if (!t) return null;
  // two who changed places have each left somebody behind: those can change places as well
  if (u && u !== t) { const l = leftAt(pid, u), back = leftAt(w, t); return l.length + back.length && free(t) + back.length >= l.length && free(u) + l.length >= back.length ? { t, l, u, back, w } : null; }
  const l = (groupOf(pid) || []).filter((x) => x !== pid && tableOf(x) && tableOf(x) !== t); return l.length && free(t) >= l.length ? { t, l } : null;
};
/* the ones somebody came with, who are at this table */
const leftAt = (pid, t) => (groupOf(pid) || []).filter((x) => x !== pid && tableOf(x) === t);
const fitText = (l, w, px = 15) => l.find((s) => textW(s, px, 600) <= w) || l[l.length - 1];
const matesText = ({ l: l0, back = [] }, w, l = [...l0, ...back]) => esc(fitText(l0.length && back.length ? [`Swap ${andList(l.map((id) => P[id].m))} too`, "Swap the rest too"] : [`Bring ${andList(l.map((id) => P[id].m))} too`, ...(l.length > 1 ? [`Bring ${P[l[0]].n} and ${l.length - 1} more`, `Bring the other ${l.length}`] : ["Bring them too"])], w));
const bringThem = () => {
  const m = mates(); if (!m) return; const { t, l, u, back, w } = m, pid = S.just, i = t.seats.indexOf(pid), n = l.length + 1;
  // side by side if the table allows it, even when that means moving along
  const bare = { ...t, seats: t.seats.map((s) => s === pid ? null : s) }, any = seatsFor(bare, n), run = runWith(bare, n, i) || (any.together ? any.seats : null), mine = !run || run.includes(i) ? i : run[0], rest = (run ? run.filter((j) => j !== mine) : nearest(t, i)).slice(0, l.length);
  const by1 = (x, who, go, come) => { const f = nearest({ ...x, seats: x.seats.map((q) => go.includes(q) ? null : q) }, x.seats.indexOf(who)); return come.map((id, k) => ({ pid: id, id: x.id, seat: f[k] })); };
  const moves = u ? [...by1(t, pid, back, l), ...by1(u, w, l, back)] : [[pid, mine], ...l.map((id, k) => [id, rest[k]])].filter(([id, j]) => t.seats[j] !== id).map(([id, j]) => ({ pid: id, id: t.id, seat: j })), b = $(".views").getBoundingClientRect(), vis = !calm && pose.mode !== "none" && !(S.view === "seat" && isPhone());
  const at = (x, j) => { const c = chairXY(x, j); return { x: c.x + b.left, y: c.y + b.top, r: Math.max(3.5, U.dr * c.s * dotScale(c.s)) }; }, a = vis ? moves.map((q) => { const x = tableOf(q.pid); return at(x, x.seats.indexOf(q.pid)); }) : [];
  remember(u ? `${andList(names([...l, ...back]))} swapping chairs too` : `${andList(names(l))} to ${inText(t)}`); S.swap = null;
  for (const q of moves) { const x = tableOf(q.pid); x.seats[x.seats.indexOf(q.pid)] = null; } for (const q of moves) T(q.id).seats[q.seat] = q.pid;
  const at1 = (g, x) => `${andList(names(g))} ${g.length > 1 ? "are" : "is"} at ${inText(x)}`, by = l.length === 1 && besideNow(l[0]); S.note = { text: l.length ? `${at1(l, t)} too${by && !back?.length ? `, ${by}` : ""}${back?.length ? `, and ${at1(back, u)}` : ""}.` : `${at1(back, u)} too.` };
  if (!vis) return drawAll();
  const hold = [t, u].filter(Boolean).map((x) => ({ id: x.id, seats: moves.filter((q) => q.id === x.id).map((q) => q.seat), soft: true })); drawAll({ hold }); fly(moves.map((q, k) => [a[k], at(T(q.id), q.seat)]), 0, () => sat(), moves.map((q) => [T(q.id), q.seat]));
};

/* ===== moving a guest =====
   Click a name and it is picked up. Click a table and they sit there, or click somebody to change places with them. */
const chip = () => $("#chip");
/* everybody has arrived: the tables as they are now, and at the open one the names that were waiting */
const sat = () => { drawStage(); for (const e of $$("#lens .det-lab.wait")) { e.classList.remove("wait"); comeUp(e); } };
let mouseAt = null, liftAt = null, rests = null; // where the mouse is, where on the floor the name that is being picked up was, and where the mouse was when that name began to wait for it
const midOf = (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
const chipAt = (x, y) => {
  const c = chip(), w = c.offsetWidth, put = (on) => [clamp(x + (on ? -w / 2 : 14), 8, window.realWidth - w - 8), y + (on ? -50 : y + 52 > innerHeight ? -44 : 12)], over = !!onTable, [X, Y] = put(over); c.style.transform = `translate(${f2(X)}px,${f2(Y)}px)`;
  if (c._over !== over && c.classList.contains("on")) { const [a, b] = put(!over); anim(c, [{ translate: `${f2(a - X)}px ${f2(b - Y)}px` }, { translate: "0px 0px" }], { duration: MS.new }); } c._over = over;
};
let onTable = false;
/* over the bar, the title row, the left bar and everything else that is no table, the tag is gone: it would lie over the words somebody wants to press */
const overRoom = (e) => !!e?.closest?.("#views") && !e.closest("#roomFoot, #acts, #seatFoot, #seatLegend, .r-head");
const chipShow = (on) => { const c = chip(); if (c.classList.contains("on") === on) return; c.classList.toggle("on", on); anim(c, [{ opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }], { duration: 80, easing: "linear" }); };
/* it comes up off its place and into the hand */
const chipUp = () => { const c = chip(), at = liftAt; liftAt = null; if (!at || calm) return; const m = midOf(c), q = new DOMMatrix(c.style.transform); /* scale stands in front of the place it has, and makes that smaller too */ anim(c, [{ translate: `${f2(at.x - m.x + .13 * q.e)}px ${f2(at.y - m.y + .13 * q.f)}px`, scale: ".87" }, { translate: "0px 0px", scale: "1" }], { duration: MS.new }); };
/* Picked up by a press, a name stays where it stood, in the hand's colour, and comes along once the mouse goes on. A name that jumped to
   the mouse at once would lie over the people beside it */
const chipRest = (e) => { const c = chip(), at = liftAt; c.classList.add("rest"); c.style.fontSize = e; c.style.transform = `translate(${f2(at.x - c.offsetWidth / 2)}px,${f2(at.y - c.offsetHeight / 2)}px)`; c._over = false; rests = { x: mouseAt.clientX, y: mouseAt.clientY }; };
/* and after a press on a table that has to be looked at first, it is out of the way until then */
const chipAway = () => { const c = chip(); if (!mouseAt || !c.classList.contains("on")) return; rests = { x: mouseAt.clientX, y: mouseAt.clientY, gone: true }; c.classList.remove("on"); }; // at once: the names of that table come where it was
const chipGo = () => { const c = chip(); if (rests && !rests.gone && liftAt) { liftAt = midOf(c); for (const a of c.getAnimations()) a.cancel(); } /* it may still be on its way there */ rests = null; c.classList.remove("rest"); c.style.fontSize = ""; };
/* and goes from the hand to its place beside a chair, where it turns back into the name that belongs there. When that is no further than the chair they
   have just pressed, it is that name in the first frame. Where the floor shows no names it goes into the chair. card: the table is the one on the card */
const setDown = (t, i, { card = false, done } = {}) => {
  if (held?.how === "up") return letDown(t, i, { card, done });
  const c = chip(), pid = t.seats[i], a = pose.at.get(t.id), e = card ? $(`#hero .det-lab[data-pid="${CSS.escape(pid)}"]`) : S.view === "room" ? S.open === t.id ? $(`#lens .det-lab[data-pid="${CSS.escape(pid)}"]`) : nameTag(pid) : null; if (calm || (!e && !a)) return done?.();
  const from = c.style.transform; c.innerHTML = `<b>${esc(P[pid].n)}</b>`; const w = c.offsetWidth, h = c.offsetHeight, b = $(".views").getBoundingClientRect(), q = !card && e?._q, d = !e && chairXY(t, i), mine = parseFloat(getComputedStyle(c).fontSize), to = q ? { x: q.x + q.w / 2 + b.left, y: q.y + q.h / 2 + b.top } : e ? midOf($(".nmx", e) || e) : { x: d.x + b.left, y: d.y + b.top };
  const m = new DOMMatrix(from), way = Math.hypot(to.x - m.e - w / 2, to.y - m.f - h / 2); if (e && way < 90) { card ? here([[t, i]]) : sitDown(t, i); return done?.(); }
  const ms = way > 400 ? MS.far : MS.way, k = e ? parseFloat(getComputedStyle(e).fontSize) / mine : .7; /* smaller, where it goes into the chair: the name of the table is right beside that */ e?.classList.add("wait"); if (e) e._st = "wait";
  anim(c, [{ transform: `${from} scale(1)` }, { transform: `translate(${f2(to.x - w / 2)}px,${f2(to.y - h / 2)}px) scale(${f2(k)})` }], { duration: ms, easing: TRAVEL }); const gone = anim(c, e ? [{ opacity: 1 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 1, offset: 1 - 80 / ms }, { opacity: 0 }], { duration: ms, easing: "linear" }) /* where a name stands, the tag is that name in one frame. Purple letters under a purple tag that fades are no letters */, there = () => { e?.classList.remove("wait"); if (e) e._st = ""; if (!card) sitDown(t, i); };
  anim(c, [{ zIndex: 55 }, { zIndex: 55 }], { duration: ms - (e ? 20 : 80) }).finished.then(there, there); /* with a name there, in the last frame of the tag: a second line, such as Vegetarian, would look out from under it */ gone.finished.then(() => done?.(), () => done?.());
};
const pickUp = (pid) => {
  if (S.carry && S.carry !== pid) { const t = tableOf(pid); return moveTo(t.id, t.seats.indexOf(pid)); }
  if (S.carry === pid) return goHome();
  const t = tableOf(pid); if (!t) return;
  if (S.view === "seat" && isPhone()) return moveSheet(pid);
  // picked up in the whole room, they are put down in the whole room
  S.rest = S.view === "room" && !S.open; if (S.rest) opened = true;
  chipGo(); const own = !keys && mouseAt && ((S.view === "room" ? $(`#lens .det-lab[data-pid="${CSS.escape(pid)}"] .nmx`) || nameTag(pid) : $(`#hero .det-lab[data-pid="${CSS.escape(pid)}"] .nmx`))); liftAt = own ? midOf(own) : null; const seat = t.seats.indexOf(pid), lift = handy() ? S.view === "seat" && hero?.t === t && pressedOn?.closest?.("#hero") ? cardAt(t, seat) : onStage(t, seat) : null, tag = lift && $("#who.on b"), nm0 = tag ? midOf(tag) : liftAt; /* the big name beside their chair is the one in the hand from here on */
  S.seen = S.hi === pid; S.carry = pid; S.hi = null; S.from = t.id; S.note = null; S.show = ""; // seen: they were being looked at already. Called off, they are looked at again
  // an open table stays as it is with somebody in the hand. From the keyboard and with a finger the whole room comes back
  if (S.view === "room") { keepName(); S.note = null; if (!lift) S.open = null; S.renaming = false; }
  chip().innerHTML = `<b>${esc(P[pid].n)}</b>`; const mine = own && getComputedStyle(own).fontSize;
  drawAll(); if (lift) { liftAt = null; return takeUp(pid, lift, nm0); } if (own) { chip().classList.add("on"); if (hold0?.on) { chipAt(mouseAt.clientX, mouseAt.clientY); chipUp(); } else {
      const there = S.view === "seat" && $(`#hero .det-lab[data-pid="${CSS.escape(pid)}"] .nmx`), n = S.view === "room" && !S.open && nameTag(pid), v = n && $(".views").getBoundingClientRect(), a = liftAt; if (there) liftAt = midOf(there); /* the card has moved up under it */
      // their table closes: the name goes with their chair to its place on the floor, where the others go as well, and lies exactly on it
      if (n) liftAt = { x: n._q.x + n.offsetWidth / 2 + v.x, y: n._q.y + n.offsetHeight / 2 + v.y }; chipRest(n ? getComputedStyle(n).fontSize : mine);
      if (n && Math.hypot(a.x - liftAt.x, a.y - liftAt.y) > 1) { const c = chip(); anim(c, [{ transform: `translate(${f2(a.x - c.offsetWidth / 2)}px,${f2(a.y - c.offsetHeight / 2)}px) scale(${(parseFloat(mine) / parseFloat(c.style.fontSize)).toFixed(4)})` }, { transform: `${c.style.transform} scale(1)` }], pace()); }
    } }
  if (keys) focusOn($(`#tables [data-id="${CSS.escape(t.id)}"]`)); // the arrow keys go on from the table they are at
};
/* the name in the hand says where it would go, and the table under it answers */
let aimed = null;
const answer = (id, txt) => { const e = $(`#tables [data-id="${CSS.escape(id)}"] .rt-cnt`), a = pose.at.get(id); if (e && a) e.textContent = txt ?? cntOf(T(id), a); };
/* with somebody in the hand a full table is one to swap at, and says so where its count was */
const swapsAt = (t) => S.carry && S.view === "room" && !isPhone() && !S.arrange && !S.going && !free(t) && !t.seats.includes(S.carry), cntOf = (t, a) => a.lab.cnt.txt && !a.open && swapsAt(t) ? "Swap" : a.lab.cnt.txt;
const aimAt = (el) => {
  const inside = inOpen(), near = inside && el?.closest?.("#lens [data-seat]"), told = near ? sayIn(T(S.open), +near.dataset.seat, S.carry) : "", o = !inside && el?.id === "stage" && hold0?.on && hold0.at ? nameUnder(hold0.at) : null, g = inside ? null : o ? $(`#tables [data-id="${CSS.escape(o.t.id)}"]`) : el?.closest?.("#tables .rt[data-id]"), id = g?.dataset.id || null, key = near ? "in|" + near.dataset.seat : id && id + "|" + overSay; if (key === aimed) return; aimed = key; const t = id && T(id), who = S.carry || hold0?.pid;
  $$("#tables .rt.aim").forEach((q) => { q.classList.remove("aim"); answer(q.dataset.id); }); if (t) g.classList.add("aim"); onTable = !!t; const all = !!hold0?.hh && !S.carry, n = all ? nowHH().people.length : 1, said = t && !isPhone() && !hold0?.ph && !!pose.at.get(t.id)?.lab.cnt.txt;
  if (said && (all || !t.seats.includes(who))) answer(t.id, free(t) >= n ? `${taken(t) + n} of ${t.cap}` : all ? free(t) ? `Only ${free(t)} free` : "Full" : "Swap");
  if (hold0?.hh && !S.carry) { chip().innerHTML = `<b>${esc(andList(names(nowHH().people)))}</b>${!t || said || t === offerTable() ? "" : fits(t) ? ` to ${esc(inText(t))}` : `. ${free(t) ? `Only ${free(t)} free` : "It is full"}`}`; return; }
  if (who) chip().innerHTML = `<b>${esc(P[who].n)}</b>${told ? ` ${esc(told)}` : t && overSay ? ` ${esc(overSay)}` : !t || said || t.seats.includes(who) ? "" : free(t) ? ` to ${esc(inText(t))}` : " swaps with…"}`;
};
const dropCarry = (hold = null) => { const o = hold ? { hold } : {}, f = S.from, rest = S.rest, pid = S.seen ? S.carry : null, at = S.view === "room" ? S.open : S.look, stay = !!at && S.hi && tableOf(S.hi)?.id === at; /* whoever was looked up meanwhile is still being looked at */ S.seen = false; S.carry = aimed = null; S.rest = false; chip().classList.remove("on"); if (stay) return drawAll(o); S.hi = null; if (S.view === "room" && T(f) && !S.arrange && !rest) S.open = f; S.look = S.look === f || !S.queue.length ? S.look : null; if (pid && (S.view === "room" ? S.open : S.look) === f && tableOf(pid)?.id === f) S.hi = pid; drawAll(o); };
/* put back where it was taken from: Escape, the bare floor, the same name again. They never left their chair, so nothing travels: the
   name in the hand is gone in the first frame, since their own name stands there again, and a light says where they are */
const goHome = (drop) => { if (held?.how === "up") return bringHome(); const pid = S.carry, t = pid && tableOf(pid), up = t && !calm && (drop || chip().classList.contains("on")); dropCarry(); if (!up) return; here([[t, t.seats.indexOf(pid)]]); };
/* drop: it was dragged there. Whatever is in the hand goes to its chair from the hand, not from the old chair */
const moveTo = (toId, i, drop = false) => {
  const pid = S.carry, to = T(toId), from = tableOf(pid); if (!pid) return; if (!to || !from) return dropCarry();
  const a = from.seats.indexOf(pid), up1 = held?.how === "up" ? held : null, hand = !calm && (drop || !!up1 || chip().classList.contains("on")), card = S.view === "seat" && hero?.t === from;
  const rest = S.rest && S.view === "room"; if (rest && drop && to === from && (i == null || i === a)) return goHome(drop);
  // the table they sit at already: in Seat they stay there. In the room it opens, for another chair at it
  if (i == null && to === from) { if (S.view === "seat") { goHome(drop); S.note = { text: `${P[pid].n} stays at ${inText(to)}.` }; return drawHead(); } S.open = toId; S.note = { text: `Pick a chair for ${P[pid].m}, or somebody to swap with.`, hush: true }; chipAway(); return drawAll(); }
  if (i == null) i = seatsFor(to, 1, [pid]).seats[0];
  if (i == null) { if (S.view === "room") S.open = toId; else S.look = toId; S.note = { text: `${cap1(inText(to))} is full. Who swaps with ${P[pid].m}?`, hush: true }; chipAway(); return drawAll(); }
  if (from === to && a === i) return goHome(drop);
  const other = to.seats[i], A = P[pid].n, B = other && P[other].m;
  remember(other ? `${A} and ${B} swapping chairs` : from === to ? `${A} moving round ${inText(to)}` : `${A} to ${inText(to)}`);
  const vis = S.view !== "print" && pose.mode !== "none" && !(S.view === "seat" && isPhone()), p0 = vis && [chairXY(from, a), chairXY(to, i)];
  const spots = from === to ? labSpots() : null, open1 = S.view === "room" ? S.open : null, lands = !!up1 && !rest && from !== to && !!open1 && open1 !== toId; // lands: another table is open. They sit down first, and then one leans over theirs
  const on1 = card && from === to, stood = other && up1 && vis && [spotOf(to, i, on1), nameSpotOf(other, on1)]; if (up1) up1.lands = lands; if (up1 && !lands) up1.away = false; to.seats[i] = pid; from.seats[a] = other;
  const by = besideNow(pid), stay = other && from !== to ? [[leftAt(pid, from), from], [leftAt(other, to), to]].filter((q) => q[0].length) : []; S.swap = stay.length ? { a: pid, b: other } : null;
  // the ones they came with, when there is no room to bring them along: it is said, since nothing offers it
  const alone = !other && from !== to ? leftAt(pid, from) : [], stays = alone.length && free(to) < alone.length ? ` ${andList(names(alone))} ${alone.length > 1 ? "are" : "is"} still at ${inText(from)}.` : "";
  const both = other && from !== to && `${A} is at ${inText(to)}. ${B} is at ${inText(from)}.`, low = both && stay.length ? `${stay.map(([l, t], k) => `${l.length > 2 && stay.length > 1 ? `${P[l[0]].n} and ${l.length - 1} more` : andList(names(l))} ${k ? "" : l.length > 1 ? "are still " : "is still "}at ${inText(t)}`).join(", and ")}.` : ""; /* low: the ones they came with. It stands after it where there is room (drawNote), and the button offers to bring them */
  S.note = { ...(low && { low }), text: both ? both : other ? `${A} and ${B} swapped chairs.` : from === to ? (by ? `${A} is ${by} now.` : `${A} moved round the table.`) : `${A} is at ${inText(to)}${by ? `, ${by}` : " now"}.${stays}` };
  // the card, or the room, shows them where they are now
  S.carry = aimed = null; S.rest = false; chip().classList.remove("on"); S.just = pid; S.hi = lands || rest && !(up1 && open1 === toId) ? null : pid; S.look = S.view === "seat" && (S.queue.length || !isPhone()) ? toId : null; if (S.view === "room") S.open = rest ? up1 && open1 === toId ? toId : null : lands ? open1 : toId;
  if (from === to) {
    const air = other && held?.how === "up" && vis, two = card ? [cardAt(to, i), cardAt(to, a)] : [onStage(to, i), onStage(to, a)]; drawAll(hand && !card ? { hold: { id: toId, seats: air ? [i, a] : [i], soft: !!up1 } } : {}); if (air) { let left = 2; const done = () => { if (!--left) sat(); }; crossTo(to, a, stood[0] || two[0], stood[1], true, done, card); return setDown(to, i, { card, done }); } if (!hand) return glide(to, [[a, i]], { swap: !!other, was: spots });
    if (other) glide(to, [[i, a]], { was: spots }); return setDown(to, i, { card, done: sat });
  }
  if (!vis || calm) { landed(); return drawAll(); }
  const hold = [{ id: to.id, seats: [i], soft: !!up1 }, ...(other ? [{ id: from.id, seats: [a], soft: !!up1 }] : [])], b = up1 ? up1.box : $(".views").getBoundingClientRect(), at = (c) => ({ x: c.x + b.left, y: c.y + b.top, r: Math.max(3.5, U.dr * c.s * dotScale(c.s)) });
  drawAll({ hold }); const p1 = [chairXY(from, a), chairXY(to, i)]; if (up1) { let n = other ? 2 : 1; const end = () => { if (!--n) lands ? leanNext(toId, open1, up1.last) : sat(); }; if (other) crossTo(from, a, stood[0] || at(p0[1]), stood[1], false, end); return setDown(to, i, { done: end }); }
  let left = hand ? 2 : 1; const done = () => { if (!--left) sat(); }, go = [...(hand ? [] : [[[at(p0[0]), at(p1[1])], [to, i]]]), ...(other ? [[[at(p0[1]), at(p1[0]), "arc"], [from, a]]] : [])];
  if (hand) setDown(to, i, { done }); fly(go.map((q) => q[0]), 0, done, go.map((q) => q[1]));
};
/* on a phone the tables come up in a list, each with who they would sit beside */
const besideText = (t, seats, ids) => {
  const nb = [...new Set(seats.flatMap((i) => [nextSeat(t, i, -1), nextSeat(t, i)]).filter((j) => j != null && !seats.includes(j) && t.seats[j]))].map((j) => P[t.seats[j]].m).slice(0, 2);
  return nb.length ? `Beside ${esc(andList(nb))}` : taken(t) ? "Nobody beside them yet" : "Nobody here yet";
};
const tableRow = (act, t, ids, o = {}) => { const s = seatsFor(t, ids.length, ids).seats; return row(act, `data-id="${esc(t.id)}"`, esc(t.name), o.right || (s.length ? `${free(t)} free` : "Full"), { ...o, pic: `<span class="pic">${tableSVG(t, { s: t.shape === "long" ? 50 / longLen(t) : .3, off: o.seats || [] })}</span>`, sub: o.sub || [kindOf(t) && esc(cap1(kindOf(t).g)), s.length && besideText(t, s, ids)].filter(Boolean).join(". ") }); };
const nameIn = (pid, alone) => `<div class="ed-row${alone ? " one" : ""}">${alone ? "" : "<span>Name</span>"}<input class="nm-in" type="text" data-name="${pid}" placeholder="${alone ? "Their name" : "Not known yet"}" aria-label="Name of ${esc(P[pid].n)}" maxlength="60" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"></div>`;
const nameSheet = (pid) => {
  const by = besideNow(pid); sheet(`Who is ${P[pid].n}?`, nameIn(pid, true), `At ${inText(tableOf(pid))}${by ? `, ${by}` : ""}`, { foot: `<button class="btn pri" data-act="named">Add their name</button>` });
  $("#sheet").dataset.one = pid; focusOn($("#sheet [data-name]"));
};
/* ----- what the guest list has to know -----
   They hear it while they are seating: somebody can't come after all, or can, or needs something on the day. It is said right where that guest has been picked up or looked at, and it is the guest list that changes.
   Their table is in view after it, and a chair that has come free has the light. What can be said are small buttons, apart from what is true about them, which stands in front of it in grey. The way to Guests stays a link */
const tellsOf = (p) => COUPLE.includes(p.id) ? [] : p.nr ? [["yes", "Coming"], ["no", "Can't come"]] : [["", p.needs ? "Change" : "Add a need"], ["no", "Can't come"]];
const tellBtns = (p, ids = [p.id]) => tellsOf(p).map(([k, w]) => `<button class="tell" data-act="${k ? "heard" : "onday"}" data-pid="${ids.join()}"${k ? ` data-k="${k}"` : ` title="What ${esc(p.n)} needs on the day"`}>${w}</button>`).join("") + (!COUPLE.includes(p.id) && askWord(p) ? `<button class="link" data-act="to" data-part="guests" data-id="${p.id}" title="The words for it are in Guests">${askWord(p)}</button>` : "");
const askWord = (p) => p.nr && NEXT.ask?.(p.id) || ""; // they are written to in Guests, so that is where it leads. Alone there is no such way
/* one of a couple or a family that sits together is in the hand: the quiet way to take the others too. They are next then, at the table that suits them all */
const bothOf = (pid) => { const h = houseOf(pid), l = h && HH[h].people, t = tableOf(pid); return l && l.length > 1 && !l.some((id) => COUPLE.includes(id)) && l.every((id) => tableOf(id) === t) ? { h, t: l.length === 2 ? `Take ${P[l.find((id) => id !== pid)].n} too` : `Take all ${l.length}` } : null; };
const bothBtn = (pid) => { const b = bothOf(pid); return b ? `<button class="tell" data-act="both" data-h="${b.h}">${esc(b.t)}</button>` : ""; };
const TELL = 30, tellW = (p) => { const l = tellsOf(p); return l.length ? l.reduce((n, [, w]) => n + textW(w, 13) + TELL, 8) + (askWord(p) ? textW(askWord(p), 15) + 12 : 0) : 0; }; // a button is as wide as its words, 20 and the 8 to the next one
const atTheirs = (pid, id, hi = pid) => { handDown(); if (S.view === "room") S.open = id; else S.look = id; S.hi = hi; S.just = null; };
const heard = (who, v) => { // who: one, or the ones of a family who were looked at together ("p7,p8")
  const ids = who.split(","), pid = ids[0], t = tableOf(pid); if (!t) return; const no = v === "no", say = ids.length > 1 ? ids : pid, at = ids.map((id) => t.seats.indexOf(id)).filter((i) => i >= 0), ring = () => here(at.map((i) => [T(t.id), i])); if (!no && S.carry === pid) { inHand(() => answered(say, v)); drawAll(); return ring(); }
  atTheirs(pid, t.id, no ? null : pid); if (answered(say, v)) atTheirs(pid, t.id, no ? null : pid); drawAll({ turn: 1 }); ring();
};
/* Whoever is in the hand stays there, under the sheet and after it. The button is grey until something was written. Cancel, the x and Escape leave it as it was, a press beside the sheet keeps what was written */
const daySheet = (pid) => {
  const t = tableOf(pid), by = besideNow(pid), had = P[pid]?.needs || "", held = S.carry === pid; if (!t) return; let i, drop = false; const now1 = () => i.value.trim(); if (!held) { atTheirs(pid, t.id); drawAll(); }
  sheet(`What does ${P[pid].n} need on the day?`, `<div class="ed-row one"><input class="nm-in" type="text" data-needs="${pid}" value="${esc(had)}" placeholder="For example a high chair" aria-label="What ${esc(P[pid].n)} needs on the day" maxlength="120" autocomplete="off" spellcheck="false" enterkeyhint="done"></div>`, `At ${inText(t)}${by ? `, ${by}` : ""}`, { foot: `<button class="btn pri" data-act="daydone">Write it down</button><button class="btn no" data-act="closesheet">Cancel</button>`, end: () => { if (drop || now1() === had) return; if (held) { if (inHand(() => setNeeds(pid, now1()))) drawAll(); } else if (setNeeds(pid, now1())) { atTheirs(pid, t.id); drawAll({ turn: 1 }); } } });
  const s = $("#sheet"), done = $('[data-act="daydone"]', s), says = () => { done.disabled = now1() === had; done.textContent = had && !now1() ? "Nothing needed" : "Write it down"; };
  i = $("[data-needs]", s); i.addEventListener("input", says); says(); s.addEventListener("click", (e) => { if (e.target.closest(".x, .no")) drop = true; }, true); s.addEventListener("keydown", (e) => { if (e.key === "Escape") drop = true; }, true);
  i.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (had || !done.disabled) closeSheet(); } }); focusOn(i); i.select();
};
/* on a phone the keyboard comes up over the foot of the screen, where this sheet stands. It stands on the keyboard as long as that is up, so its two buttons stay in reach */
window.visualViewport?.addEventListener("resize", () => { const v = window.visualViewport, b = $("#sheet:has([data-needs]) .bs"), kb = b && isPhone() ? Math.round(innerHeight - v.height * v.scale) : 0; if (!b) return; b.style.bottom = kb > 80 ? kb + "px" : ""; if (kb > 80) scrollTo(0, 0); });
/* on a phone the same two things can be told as beside a name at a computer: what somebody needs on the day, and whether they come */
const tellFoot = (p, cls = "btn") => tellsOf(p).map(([k, w]) => `<button class="${cls}" data-act="${k ? "heard" : "onday"}" data-pid="${p.id}"${k ? ` data-k="${k}"` : ""}>${k ? w : esc(fitText([`What ${p.n} needs`, "What they need"], cls === "link" ? innerWidth - 140 : innerWidth / 2 - 36))}</button>`).join("");
const moveSheet = (pid) => {
  const from = tableOf(pid), n = P[pid].m, l = S.tables.filter((t) => t !== from).sort((a, b) => free(b) - free(a));
  S.carry = null;
  sheet(`Move ${n}`, `${P[pid].guest ? nameIn(pid) : ""}${row("beside", "", "Beside somebody", "", { sub: "Find them by name", pic: `<span class="pic">${ico("search")}</span>` })}${tableRow("atown", from, [pid], { right: free(from) ? `${free(from)} free` : "Full", sub: free(from) ? "Another chair at their own table" : "Swap at their own table" })}<h5 aria-level="3">To a free chair</h5>${l.filter(free).map((t) => tableRow("sendto", t, [pid])).join("") || `<p class="bs-none">Every other table is full.</p>`}${l.some((t) => !free(t)) ? `<h5 aria-level="3">Or swap with somebody</h5>${l.filter((t) => !free(t)).map((t) => tableRow("swapat", t, [pid], { right: "Full" })).join("")}` : ""}`, `At ${inText(from)}${P[pid].al ? `. ${ALLERGY[P[pid].al]}` : ""}${P[pid].nr ? `. ${unanswered(P[pid])}` : P[pid].needs ? `. ${needSaid(P[pid])}` : ""}`, { foot: tellFoot(P[pid]) });
  $("#sheet").dataset.pid = pid; if (P[pid].guest) $("#sheet").dataset.one = pid;
};
const swapSheet = (id) => { const pid = $("#sheet").dataset.pid, t = T(id); sheet(`Swap with ${P[pid].m}`, t.seats.filter(Boolean).map((s) => row("swapwith", `data-pid="${s}"`, esc(P[s].n), P[s].nr ? unanswered(P[s]) : "")).join(""), `Everybody at ${inText(t)}`); $("#sheet").dataset.pid = pid; };

/* a name can also be dragged straight to a table: off the card, off an open table, or from one table in the room to another. The
   household that is waiting can be dragged too, all of them together, and the table they are let go on is the one suggested */
let hold0 = null;
document.addEventListener("pointerdown", (e) => {
  byMouse = e.pointerType !== "touch"; pressedOn = e.target; if (byMouse) mouseAt = e; if (held?.how === "up") { hold0 = null; return; } // somebody is in the hand already: this press says where they go
  setTimeout(() => { if (hold0?.pid && !hold0.ph && !hold0.on && hold0.mouse !== false && !held && !sameSpot(e)) { liftUp(hold0.pid); if (S.view === "room" && !S.open) nameOver(tableOf(hold0.pid)?.id); /* the press took the focus, and the names with it */ } else if (held?.how === "up" && S.view === "room" && !S.open && held.beside) nameOver(held.beside.id); });
  const b = e.target.closest?.(".det-lab[data-pid]"), mouse = !b && !e.button && !S.carry && !isPhone() && e.pointerType !== "touch", s = !mouse ? null : e.target.closest?.("#hero .det-lab.s, #lens .det-lab.s") ? { sug: true } : e.target.closest?.("#stage") ? guestAt(e) : null, at = { x: e.clientX, y: e.clientY, when: e.timeStamp };
  hold0 = hold0 ? endHold() : b && !e.button ? { pid: b.dataset.pid, ...at, b, ph: isPhone(), mouse: e.pointerType !== "touch" } : s ? { pid: s.sug ? null : s.id, hh: !!s.sug, ...at, b: null, ph: false } : null;
});
const heldHH = () => !!(hold0?.hh && hold0.on);
/* an open table with somebody being dragged about in it: its ring of chairs, and every name and free chair round that */
const openZone = () => { const t = T(S.open), a = pose.at.get(t.id), b = $(".views").getBoundingClientRect(), [w, h] = half(t, a.turns).map((v) => v * a.s), X = a.x + b.left, Y = a.y + b.top; return { X, Y, r: t.shape === "round" ? w : 0, l: [...(t.shape === "round" ? [] : [[X - w, Y - h, X + w, Y + h]]), ...$$("#lens :is(.nmx, .det-dot)").map((e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; })] }; };
const inZone = (z, x, y, m = 28) => (z.r && Math.hypot(x - z.X, y - z.Y) < z.r + m) || z.l.some((q) => x > q[0] - m && x < q[2] + m && y > q[1] - m && y < q[3] + m);
/* whether somebody is being dragged about inside the table they sit at, open. The tables behind it are not there to be let go on */
const inOpen = () => held?.how === "up" ? S.view === "room" && !!S.open && !held.away : !!(hold0?.on && hold0.mouse && S.carry && S.view === "room" && S.open && S.open === S.from && !hold0.away);
/* Escape while the button is still down: letting go of it afterwards does nothing */
const letGo = () => { if (hold0?.on && !hold0.ph) { hold0 = { dead: true, on: true }; document.documentElement.classList.remove("holding"); } };
const dropHH = () => { hold0 = null; aimed = null; chip().classList.remove("on"); document.documentElement.classList.remove("holding", "hh-up"); $$("#tables .rt.aim").forEach((q) => q.classList.remove("aim")); };
/* on a phone the card stays as it is under the thumb: the name is lifted off it, and every chair it could go to is ringed. In Room the
   open table goes back to its size, so the whole room is there to drop it in. What the thumb went down on stays in the page, unseen,
   until it is let go: without it the browser stops telling us where the thumb is */
const endHold = () => { if (hold0?.ph && hold0.on) { document.documentElement.classList.remove("lifting"); const L = $("#lens"); if (L.classList.contains("lifted")) { L.innerHTML = ""; delete L.dataset.id; L.classList.remove("lifted"); } aimed = null; hold0.b.classList.remove("up-now"); chip().classList.remove("on"); } return null; };
document.addEventListener("pointercancel", () => { const up = hold0?.ph && hold0.on && S.carry; hold0 = endHold(); if (up) dropCarry(); else if (held?.how === "up") goHome(); });
document.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") mouseAt = e;
  if (hold0 && !hold0.on && Math.hypot(e.clientX - hold0.x, e.clientY - hold0.y) > 7) {
    hold0.on = true; if (!hold0.ph) document.documentElement.classList.add("holding"); if (hold0.hh) { peek(null); document.documentElement.classList.add("hh-up"); chip().innerHTML = `<b>${esc(andList(names(nowHH().people)))}</b>`; } else if (hold0.ph) { document.documentElement.classList.add("lifting"); hold0.b.classList.add("up-now"); chip().innerHTML = `<b>${esc(P[hold0.pid].n)}</b>`; if (S.view === "room") { keepName(); S.carry = hold0.pid; S.from = S.open; S.open = S.hi = null; S.note = null; $("#lens").classList.add("lifted"); drawRoomChrome(); drawStage(); drawHead(); } } else if (S.carry !== hold0.pid) pickUp(hold0.pid);
  }
  if (held?.how !== "up" && inOpen()) { hold0.zone ||= openZone(); if (!inZone(hold0.zone, e.clientX, e.clientY)) { S.open = aimed = null; drawAll(); } }
  if (hold0) hold0.at = e; if (held?.how === "up" && e.pointerType !== "touch") return takeAlong(e); if (hold0?.ph ? hold0.on : (S.carry || heldHH()) && e.pointerType !== "touch") aimAt(hold0?.ph ? document.elementFromPoint(e.clientX, e.clientY) : e.target);
  const c = chip(); if (hold0?.ph && hold0.on) { c.classList.add("on"); c.style.transform = `translate(${clamp(e.clientX - c.offsetWidth / 2, 8, window.realWidth - c.offsetWidth - 8)}px,${e.clientY - 60}px)`; }
  // the name stays off the search box, which is where somebody to sit beside is typed
  else if ((S.carry || heldHH()) && e.pointerType !== "touch") {
    if (rests && !hold0?.on && Math.hypot(e.clientX - rests.x, e.clientY - rests.y) < 12) return; const was = rests; chipGo();
    const on = overRoom(e.target); if (was && on) c.classList.add("on"); else chipShow(on); chipAt(e.clientX, e.clientY); if (was?.gone && on) comeUp(c, 0); else if (was && on) chipUp();
  }
});
document.documentElement.addEventListener("pointerleave", () => { if ((S.carry || heldHH()) && !hold0?.ph) chipShow(false); });
document.addEventListener("pointerup", (e) => {
  if (held?.how !== "up") liftUp(); const h = hold0, inside = inOpen(); endHold(); hold0 = null; document.documentElement.classList.remove("holding");
  // the click that follows a drop is part of the drop
  const eat = (x) => { x.stopPropagation(); x.preventDefault(); }, eaten = () => { addEventListener("click", eat, { capture: true, once: true }); setTimeout(() => removeEventListener("click", eat, true), 30); };
  if (h?.dead) return eaten(); if (!h?.on || (!S.carry && !h.ph && !h.hh)) return; if (h.ph) S.carry = h.pid; if (held?.how === "up") { eaten(); return handLets(h, e); }
  const el = document.elementFromPoint(e.clientX, e.clientY), g = el?.closest(".rt[data-id]"), nm = !g && el?.id === "stage" ? nameUnder(e) : null, n = el?.closest("[data-seat]"), d = el?.closest(".dot");
  eaten();
  if (h.hh) {
    dropHH(); const id = n?.dataset.id || g?.dataset.id || nm?.t.id, t = id && T(id); if (!t || !S.queue.length) return; const i = n?.dataset.id ? +n.dataset.seat : d ? [...d.parentNode.children].indexOf(d) : null;
    if (!fits(t)) { S.note = { text: free(t) ? `${cap1(inText(t))} has ${plural(free(t), "free chair")}, not enough for ${them()}.` : `${cap1(inText(t))} is full.` }; return drawHead(); }
    if (i != null && i >= 0 && !t.seats[i]) pickSeat(id, i); else if (t !== offerTable()) tryAt(id); return;
  }
  // a click with an unsteady hand is still a click
  if (!h.ph && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 16) { if (inside) { S.open = null; drawAll(); } return; }
  if (inside && !n) return goHome(true);
  if (nm) return moveTo(nm.t.id, nm.sug ? undefined : nm.i, true);
  if (n?.dataset.id && +n.dataset.seat >= 0) moveTo(n.dataset.id, +n.dataset.seat, true); else if (g) moveTo(g.dataset.id, d && !h.ph ? [...d.parentNode.children].indexOf(d) : undefined, true); else if (h.ph && S.view !== "room") S.carry = null; else goHome(true);
});
