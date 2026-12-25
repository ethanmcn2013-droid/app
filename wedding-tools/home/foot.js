/* ===== Home: the large number, and the four figures =====
   Head.put(e, along), Foot.put(e)   their places.   Head.show(view, UI), Foot.show(view, UI)   as the view has them (model.js). The same once more moves nothing
   Head.count(from)                  the first visit of a day: the number comes down from what it was when they last looked
   The first evening is Head's too, because it stands where the number will be: a year, the twelve months along the line, then the days of one. On a phone the months lie side by side and the days are a small calendar.
   What is pressed there is read by start.js from data-year, data-month, data-months, data-day, data-unknown and data-again */
const Head = (() => {
  const { esc } = Panel, WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const F = { year: null, month: null, day: null, wrong: null }; let place = null, along = null, was = "", run = 0;
  const two = (n) => String(n).padStart(2, "0"), length = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(), dayOf = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay(), said = (iso) => `${WEEK[dayOf(iso)]} ${+iso.slice(8)} ${MONTH[+iso.slice(5, 7) - 1]}`;
  /* the months of a year that still have a day after today */
  const months = (y, today) => Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => `${y}-${two(m)}-${two(length(y, m))}` > today);

  const number = (h) => { const w = home().classList, big = String(h.big), clock = /^\d+:\d\d$/.test(big), word = !clock && !/^\d+$/.test(big); w.toggle("clock", clock); w.toggle("word", word); if (word) home().style.setProperty("--word", Math.min(.72, 5.1 / big.length).toFixed(2)); const line = UI.at.small || UI.at.phone ? h.short || h.line : h.line;
    return `<h1 class="vh">${esc([`${big} ${h.words}`, h.line].filter(Boolean).join(", "))}</h1><div class="big" aria-hidden="true"><div class="n">${esc(big)}</div><div class="w"><b>${esc(h.words)}</b><span>${esc(line)}</span></div></div>`; };
  const none = (view) => `<div class="none"><h1>No day yet</h1>${view.canDate ? `<button type="button" class="lnk" data-again>When is the day?</button>` : ""}</div>`, home = () => place.closest("#home");

  /* ---------- when is the day? ---------- */
  const ask = (view) => {
    const now = +view.today.slice(0, 4), y = F.year ??= view.day ? +view.day.slice(0, 4) : months(now, view.today).length > 2 ? now : now + 1, l = months(y, view.today), m = l.includes(F.month) ? F.month : null, n = m && length(y, m), phone = UI.at.phone;
    const years = [now, now + 1, now + 2].filter((x) => months(x, view.today).length).map((x) => `<button type="button" data-year="${x}" aria-pressed="${x === y}">${x}</button>`).join(""), unknown = `<button type="button" class="lnk" data-unknown>${view.day ? "Leave it as it is" : "We don\u2019t know yet"}</button>`, wrong = F.wrong ? `<p class="wrong" role="alert">${esc(F.wrong)}</p>` : "";
    const days = m ? Array.from({ length: n }, (_, i) => `${y}-${two(m)}-${two(i + 1)}`) : [], day = (iso, inside, more = "") => `<button type="button" data-day="${iso}" class="d${dayOf(iso) === 6 ? " sat" : ""}" aria-label="${said(iso)}" aria-pressed="${iso === F.day}"${iso < view.today ? " disabled" : ""}${more}>${inside}</button>`, at = (i, of) => ` style="--i:${i};--of:${of}" tabindex="${i ? -1 : 0}"`;
    if (phone) { along.innerHTML = ""; return `<div class="ask"><h1 tabindex="-1">When is the day?</h1><div class="years">${years}${unknown}</div><div class="months" role="group" aria-label="${y}">${l.map((x) => `<button type="button" data-month="${x}" aria-pressed="${x === m}">${MONTH[x - 1]}</button>`).join("")}</div>${m ? `<div class="days" role="group" aria-label="${MONTH[m - 1]} ${y}">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => `<i aria-hidden="true">${d}</i>`).join("")}${"<i></i>".repeat((dayOf(days[0]) + 6) % 7)}${days.map((iso) => day(iso, +iso.slice(8))).join("")}</div>` : ""}${wrong}</div>`; }
    along.innerHTML = m ? days.map((iso, i) => day(iso, `<i>${WEEK[dayOf(iso)].slice(0, 2)}</i>${i + 1}`, at(i, n))).join("") : l.map((x, i) => `<button type="button" data-month="${x}"${at(i, l.length)}>${MONTH[x - 1]}</button>`).join(""); const first = along.querySelector("button:not(:disabled)"); if (first) first.tabIndex = 0;
    return `<div class="ask"><h1 tabindex="-1">When is the day?</h1><div class="years">${m ? `<b>${MONTH[m - 1]} ${y}</b><button type="button" class="lnk" data-months>Another month</button>` : years}${unknown}</div>${wrong}</div>`;
  };
  /* what came anew along the line, or in the calendar, from where was pressed to both sides */
  const spread = (from = 0) => { const l = [...home().querySelectorAll(".along button, .days button")], line = !!along.firstChild; if (!UI.calm) l.forEach((e, i) => e.animate([{ opacity: 0, transform: `translateY(${line ? 8 : -6}px)` }, { opacity: 1, transform: "none" }], { duration: 260, delay: line ? Math.abs(i / l.length - from) * 220 : i * 6, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "backwards" })); };

  const show = (view, state) => {
    if (!state.asks) { F.month = F.day = F.wrong = null; F.year = null; along.innerHTML = ""; } const html = state.asks ? ask(view) : view.head.big ? number(view.head) : none(view); if (!view.head.big || state.asks) home().classList.remove("clock", "word"); if (html === was) return; was = html; clearTimeout(run); /* only now: the same once more lets it count on to the end */
    const chips = place.querySelector(".months")?.scrollLeft; place.innerHTML = html; const m = place.querySelector(".months"); if (m) { m.scrollLeft = chips || 0; const on = m.querySelector('[aria-pressed="true"]'); if (on && (on.offsetLeft < m.scrollLeft || on.offsetLeft + on.offsetWidth > m.scrollLeft + m.clientWidth)) m.scrollLeft = on.offsetLeft - 20; }
  };
  /* 81, 80, 79 in less than half a second. Only when both have as many digits, or the words beside it would jump */
  const count = (from) => { const e = place.querySelector(".n"), to = +e?.textContent, l = []; if (!e || UI.calm || !/^\d+$/.test(from) || String(from).length !== String(to).length || +from <= to) return; const n = Math.min(8, from - to); for (let i = 0; i <= n; i++) l.push(Math.round(from - (from - to) * i / n)); const next = () => { if (!l.length) return; e.textContent = l.shift(); run = setTimeout(next, 460 / (n + 1)); }; next(); };
  return { put: (e, line) => { place = e; along = line; }, show, count, spread, F, said, get low() { return place.offsetTop + place.offsetHeight; } };
})();

const Foot = (() => {
  const { esc } = Panel, AT = [0, 404, 762, 1134, 1568], WHERE = { guests: "Guests", chairs: "Seating", money: "Money", tasks: "Tasks" }; let place = null, was = "", had = {};
  const fig = (f, i) => { const few = /^\d+ new/.exec(f.news || "")?.[0]; return `<a class="fig" data-fig="${esc(f.id)}" href="${esc(f.href)}" style="--at:${AT[i]};--wide:${AT[i + 1] - AT[i]}" aria-label="${esc([`${f.big ? `${f.big} ` : ""}${f.words}`, f.line, f.news].filter(Boolean).join(". "))}. ${WHERE[f.id] || ""}"><p>${f.big ? `<b>${esc(f.big)}</b>` : ""}<i>${esc(f.words)}</i>${few ? `<em class="few">${few}</em>` : ""}</p>${f.line ? `<span>${esc(f.line)}</span>` : ""}${f.news ? `<em>${esc(f.news)}</em>` : ""}</a>`; };
  const show = (view, state) => {
    const l = view.foot.filter(Boolean), html = l.map(fig).join(""), first = !was; if (html === was) return; was = html; const e = document.activeElement?.dataset?.fig; place.innerHTML = html; if (e) place.querySelector(`[data-fig="${e}"]`)?.focus({ preventScroll: true });
    /* a figure that has become another one comes up from below, so that one sees which it was */
    for (const f of l) { if (!first && f.big && had[f.id] !== undefined && had[f.id] !== f.big && !state.calm) place.querySelector(`[data-fig="${f.id}"] b`).animate([{ opacity: 0, transform: "translateY(9px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.22, 1, .36, 1)" }); had[f.id] = f.big; }
  };
  return { put: (e) => { place = e; }, show };
})();
