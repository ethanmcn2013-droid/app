/* ===== a page of Print, closer, on a phone =====
   As in Seating: the paper grows out of its place until its words can be read, and goes back into it. A press on it steps back to the whole page, and in again to where they pressed. Two fingers hold it at any size, and one moves what is larger than the glass.
   It is drawn once more for this, as live text, so it is sharp at every size. It lies over everything, and for Back it is one step, as a sheet from the foot is (besides, in phone.js).
     UI.near   the one that is open, or null: { e, box, doc, k, k0, steps, in, rev }
     k         points of the screen for a millimetre of the paper.   k0   the same where it came from
     steps     its two sizes: the whole page, and one at which a line of words is 14 high. Is the whole page nearly that large, as on a tablet, then there is only that */
UI.near = null;
const FAR = 320, OVER = 60, AIR = 12, papers = () => $$("#root .paper"), rectOf = (l) => { const a = l[0].getBoundingClientRect(), z = l.at(-1).getBoundingClientRect(); return { left: a.left, top: a.top, width: a.width, bottom: z.bottom }; };
const pagesIn = (S, l) => l.map((e, i) => `<div>${sheetDrawing(S, e.dataset.sheet, i)}</div>`).join("");
const stepsIn = (box) => { const W = box.clientWidth, H = box.clientHeight, x = (W - 2 * AIR) / 210, y = (H - OVER - 2 * AIR) / 297, all = H > W ? Math.min(x, y) : x, read = 14 / 3.75; return [all, read < all * 1.2 ? all : read]; };
const sizeTo = (k) => { UI.near.k = k; UI.near.doc.style.setProperty("--k", k); };
/* the place mx, my of the paper comes to px, py of the glass */
const putAt = (mx, my, px, py) => { const { box, doc } = UI.near; box.scrollLeft = doc.offsetLeft + mx * doc.offsetWidth - px; box.scrollTop = doc.offsetTop + my * doc.offsetHeight - py; };
/* a whole page: the one that was pressed, in the middle of what is free */
const putPage = (my) => { const { box, doc } = UI.near, y = my * doc.offsetHeight, l = [...doc.children], p = l.findLast((x) => x.offsetTop <= y) || l[0], free = box.clientHeight - OVER; box.scrollLeft = 0; box.scrollTop = doc.offsetTop + p.offsetTop - OVER - Math.max(AIR, (free - p.offsetHeight) / 2); };
const sayNear = () => { const { e, steps, in: near } = UI.near; $("p", e).textContent = steps[0] === steps[1] ? "Pinch to look closer" : near ? "Tap to step back" : "Tap to look closer"; };
/* from where the paper was to where it is now, as one thing */
const grow = (was, o = {}) => { const { doc } = UI.near, r = doc.getBoundingClientRect(); return move(doc, [{ transform: `translate(${was.left - r.left}px, ${was.top - r.top}px) scale(${was.width / r.width})` }, { transform: "none" }], FAR, { ease: "travel", ...o }); };
/* where the paper is seen on its page. It comes out of there, and not over the button at the foot */
const windowOf = (l) => { const a = l[0].closest("[data-scroll]").getBoundingClientRect(); return `inset(${Math.max(0, a.top)}px ${Math.max(0, innerWidth - a.right)}px ${Math.max(0, innerHeight - a.bottom)}px ${Math.max(0, a.left)}px)`; };
const nearer = (x, y) => {
  const l = papers(), S = Store.S; if (UI.near || !isPhone() || !l.length) return; land();
  const was = rectOf(l), k0 = was.width / 210, called = sheetsOf(S).find((q) => q.id === l[0].dataset.sheet).name, name = esc(called), e = document.createElement("section"); e.className = "closer"; for (const [k, v] of [["role", "dialog"], ["aria-modal", "true"], ["aria-label", called]]) e.setAttribute(k, v);
  e.innerHTML = `<div class="cl-bg"></div><div class="cl-box" tabindex="0"><div class="cl-in"><div class="cl-doc">${pagesIn(S, l)}</div></div></div><header class="cl-b"><div><h2>${name}</h2><p></p></div><button type="button" class="x" data-do="closer" aria-label="Close ${name}">${ico("cross")}</button></header>`;
  document.body.append(e); const box = $(".cl-box", e), doc = $(".cl-doc", e), steps = stepsIn(box); doc.style.setProperty("--gap", l[1] ? (l[1].getBoundingClientRect().top - l[0].getBoundingClientRect().bottom) / k0 : 0); UI.near = { e, box, doc, k: 0, k0, steps, in: true, rev: S.rev }; sizeTo(steps[1]);
  if (x == null) { box.scrollLeft = doc.offsetLeft + 18 * steps[1] - 16; box.scrollTop = 0; } /* on its first words */ else putAt((x - was.left) / was.width, (y - was.top) / (was.bottom - was.top), x, y);
  sayNear(); grow(was); move(box, [{ clipPath: windowOf(l) }, { clipPath: "inset(0px)" }], FAR, { ease: "travel" }); move($(".cl-bg", e), [{ opacity: 0 }, { opacity: 1 }], NEW); /* its heading is there in the first frame, on a solid ground: never two of them through each other */ $("#root").inert = true; $(".x", e).focus({ preventScroll: true, focusVisible: false });
};
/* back into its place, and out of the way at once: the next press is for what is under it. The page is there again with the press, and the paper goes back over it */
const farther = () => {
  const n = UI.near, l = papers(); if (!n) return; land(); const { e, box, doc } = n, r = doc.getBoundingClientRect(); UI.near = null; $("#root").inert = false; $('#root [data-k="closer"]')?.focus({ preventScroll: true, focusVisible: false }); if (!l.length || !isPhone() || still() || swiped) return e.remove(); /* a swipe from the edge has shown the way back already */
  const to = rectOf(l), o = { ease: "travel", fill: "both" }; e.inert = true; e.style.pointerEvents = "none"; $(".cl-b", e).remove(); l.forEach((x) => { x.style.visibility = "hidden"; }); move($(".cl-bg", e), [{ opacity: 1 }, { opacity: 0 }], NEW, { fill: "both" }); move(box, [{ clipPath: "inset(0px)" }, { clipPath: windowOf(l) }], FAR, o);
  move(doc, [{ transform: "none" }, { transform: `translate(${to.left - r.left}px, ${to.top - r.top}px) scale(${to.width / r.width})` }], FAR, { ...o, done: () => { e.remove(); l.forEach((x) => { x.style.visibility = ""; }); } });
};
ACT.closer = (at) => (UI.near ? farther() : nearer(...(at ? spot : [])));
/* one step in, or out, round the place they pressed */
const stepTo = (near, x, y) => {
  const n = UI.near, r = n.doc.getBoundingClientRect(), mx = (x - r.left) / r.width, my = (y - r.top) / r.height; land(); Object.assign(n, { in: near }); sizeTo(n.steps[+near]); near ? putAt(mx, my, x, y) : putPage(my); grow(r); sayNear();
};
addEventListener("click", (e) => { const n = UI.near; if (n && n.steps[0] < n.steps[1] && e.target.closest?.(".cl-doc")) stepTo(!n.in, e.clientX, e.clientY); });
addEventListener("keydown", (e) => { if (UI.near && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); farther(); } }, true);
/* two fingers: the paper follows them, and stays as large as they left it */
{
  let g = null; const mid = ([a, b]) => [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)];
  addEventListener("touchstart", (e) => { const n = UI.near; if (!n || e.touches.length !== 2) return; land(); const [x, y, d] = mid(e.touches), r = n.doc.getBoundingClientRect(); g = { r, d, k: n.k, q: 1, px: (x - r.left) / r.width, py: (y - r.top) / r.height, x, y }; }, { passive: true });
  addEventListener("touchmove", (e) => { const n = UI.near; if (!g || !n || e.touches.length !== 2) return; e.preventDefault(); const [x, y, d] = mid(e.touches); Object.assign(g, { x, y, q: Math.min(Math.max(d / g.d, n.steps[0] * .9 / g.k), 12 / g.k) }); n.doc.style.transform = `translate(${x - g.px * g.r.width * g.q - g.r.left}px, ${y - g.py * g.r.height * g.q - g.r.top}px) scale(${g.q})`; }, { passive: false });
  const up = (e) => { const n = UI.near; if (!g || e.touches.length > 1) return; const { px, py, x, y, k, q } = g; g = null; if (!n) return; n.doc.style.transform = ""; n.in = k * q > Math.sqrt(n.steps[0] * n.steps[1]); sizeTo(Math.max(k * q, n.steps[0])); putAt(px, py, x, y); sayNear(); };
  for (const t of ["touchend", "touchcancel"]) addEventListener(t, up);
}
/* the phone was turned, or the other one of the two has changed what stands on it */
addEventListener("resize", () => { const n = UI.near; if (!n) return; if (!isPhone()) return farther(); n.steps = stepsIn(n.box); sizeTo(n.steps[+n.in]); sayNear(); });
AFTER.push((S) => { const n = UI.near, l = papers(); if (!n || n.rev === S.rev) return; if (!l.length) return farther(); n.rev = S.rev; n.doc.innerHTML = pagesIn(S, l); });
