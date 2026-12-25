/* ===== Home: what is next =====
   One step with its button, the offers of a choice, or the week with nothing left. It draws what the view says (view.next, view.calm, in model.js) and decides nothing itself.
     Panel.put(e)            its place on the page
     Panel.show(view, UI)    true when another step stands there now. Then it rises, a line after the other
     Panel.pen()             where the dot in front of "Next" is, as a box: from there it flies to the thing
     Panel.focus(keys)       after a press: the button of the new step for whoever uses the keyboard, and else its heading, so that a space bar presses nothing
   What is pressed in here is read by start.js from data-press, data-pick, data-undo, data-again and data-open */
const Panel = (() => {
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;").replace(/'/g, "\u2019"), end = (s) => (/[.?!\u2026]$/.test(s) ? s : s + "."); let place = null, was = "", key = "";
  /* what comes when. Something that stands in the picture steps forward there. The rest is a link */
  const dates = (view, l) => !l?.length ? "" : `<ul class="menu">${l.map((x) => { const there = x.thing === "photo" ? view.photo : view.things.some((t) => t.id === x.thing), inside = `<span>${esc(x.when)}</span><b>${esc(x.what)}</b>`; return `<li>${there ? `<button type="button" data-open="${esc(x.thing)}">${inside}</button>` : x.href ? `<a href="${esc(x.href)}">${inside}</a>` : `<p>${inside}</p>`}</li>`; }).join("")}</ul>`;
  const list = (l) => !l?.length ? "" : `<ul class="menu">${l.map((x) => `<li><p>${esc(x)}</p></li>`).join("")}</ul>`;
  const picks = (view, l) => !l?.length ? "" : `<div class="picks">${l.map((o, i) => { const inside = `<b>${esc(o.name)}</b><b>${esc(o.price)}</b><span>${esc(o.note)}</span><span>${esc(o.leaves)}</span>`; return view.can ? `<button type="button" class="pick" data-pick="${i}">${inside}</button>` : `<div class="pick">${inside}</div>`; }).join("")}</div>`;
  /* the button. Filled only when it is theirs and soon. A step that is done elsewhere has a link that looks like one */
  const acts = (view, n) => { const does = view.can && n.do, far = n.soon ? "" : " soft"; return !does && !n.more ? "" : `<div class="acts">${does ? `<button type="button" class="btn${far}" data-press>${esc(n.do.word)}</button>` : ""}${n.more ? `<a class="${does || n.choices?.length ? "lnk" : `btn${far}`}" href="${esc(n.more.href)}">${esc(n.more.word)}</a>` : ""}</div>`; };
  const said = (s) => !s ? "" : `<div class="said"><span>${esc(end(s.text))}</span>${s.undo ? `<button type="button" class="lnk" data-undo>Undo</button>` : s.again ? `<button type="button" class="lnk" data-again>Change it</button>` : ""}</div>`;
  const step = (view) => {
    const n = view.next, c = view.calm; if (n) return `<p class="lb">${esc(n.when)}</p><h2 tabindex="-1">${esc(n.title)}</h2>${n.line ? `<p class="sub">${esc(n.line)}</p>` : ""}${list(n.list)}${dates(view, n.dates)}${picks(view, n.choices)}${acts(view, n)}`;
    return !c ? "" : `<h2 tabindex="-1">${esc(c.title)}</h2>${c.line ? `<p class="sub">${esc(c.line)}</p>` : ""}${dates(view, c.dates)}${c.more ? `<div class="acts"><a class="btn soft" href="${esc(c.more.href)}">${esc(c.more.word)}</a></div>` : ""}`;
  };
  const show = (view, state) => {
    const now = view.next?.key || (view.calm ? `calm ${view.calm.title}` : ""), html = said(state.said) + step(view), other = now !== key, first = !was; key = now; if (html === was) return false; was = html;
    /* whoever was in here with the keyboard stays: at the same place when it is only written anew, and at the heading of another step */
    const e = document.activeElement, inside = place.contains(e), at = [...place.querySelectorAll("a, button, h2")].indexOf(e); place.innerHTML = html; if (inside) { const l = [...place.querySelectorAll("a, button, h2")], to = !other && at >= 0 && (l[at] || l.at(-1)); if (to) to.focus({ preventScroll: true }); else focus(false); }
    if (other && !first && !state.calm) [...place.children].filter((e) => !e.matches(".said")).forEach((e, i) => e.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: 16 * i, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "backwards" }));
    return other && !first;
  };
  const pen = () => { const r = place.querySelector(".lb")?.getBoundingClientRect(); return r ? new DOMRect(r.x, r.y + 7, 8, 8) : null; };
  const focus = (keys) => { const e = (keys && (place.querySelector("[data-press], button.pick") || place.querySelector("[data-undo]"))) || place.querySelector("h2") || place.querySelector("a, button"); e?.focus({ preventScroll: true, focusVisible: keys }); };
  /* how far it reaches, in px: high all of it, wide what goes to its right edge, reach how far the last line with the button goes. The picture has the room under it */
  const size = () => { const a = place.querySelector(".acts"), last = a?.lastElementChild; return { high: place.offsetHeight, wide: a ? a.previousElementSibling.offsetTop + a.previousElementSibling.offsetHeight : place.offsetHeight, reach: last ? last.offsetLeft + last.offsetWidth : 0 }; };
  return { put: (e) => { place = e; }, show, pen, focus, esc, end, get size() { return size(); } };
})();
