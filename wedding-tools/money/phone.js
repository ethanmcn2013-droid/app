/* ===== Money on a phone =====
   What the first screen says, and why, stands at the head of phone.css. What Money has in common with Guests here is in frame/phone.js.
   The list is home. The sum, the ring and what to pay next stand over it and are scrolled with it. Everything that stands in the column on the right at a computer is a page here, in the same .col.
     UI.side   has two more here: "pays", all there is to pay by month, which is what the column shows anyway in a wide window, and "guesses", the costs whose price is still a guess, which Find shows there
     UI.over   "pays", "add" or "guesses": the cost that is open was opened from that page, and Back leads there again */
UI.over = null; NARROW.down = [DOWN, WAY, 0, null, "travel"];
const SIDES = { add: "Add a cost", who: "Your budget", print: "Print", pays: "All there is to pay", guesses: "Guesses" };
const lies = (S) => { if (!inPages()) return []; const c = UI.open && costBy(S, UI.open); return [c && UI.over, c ? "one" : UI.side in SIDES && UI.side, c && UI.more && "more"].filter(Boolean); };
const besides = () => +!!UI.pop + +inFind() + +!!UI.near; // UI.near: a page of Print, closer (closer.js)
/* at: what VIEW can make, each of them asked for only when it is shown.  The page stands before the list in the document: whatever looks for the ring, the card or the main button finds the one they are looking at */
const named1 = (t, html) => `<header class="ph-t" data-k="ph-t"><h2 tabindex="-1">${t}</h2></header>${html}`; // the name of a page that has none at a computer, where it is a part of something else
const phoneView = (S, f, c, at) => {
  const on = lies(S), top = on.at(-1), q = UI.find.trim(), what = { add: at.add, who: at.budget, print: at.print, guesses: at.guesses, pays: () => named1(SIDES.pays, at.pays()), more: () => { const l = at.cost(); return named1("Phone, notes, more", l.slice(l.indexOf('<div class="pane one'))); } }[top] || at.cost;
  const next = q ? null : at.next(), over = q ? "" : `<div class="ph-top" data-k="ph-top">${at.sum()}${f.costs || f.budget != null ? at.ring() : ""}${next?.top ? `<div class="ph-next" data-k="ph-next">${next.top}</div>` : ""}${next?.tip || ""}</div>`;
  const home = `<div class="duo" data-k="duo"${top ? " inert" : ""}><div class="left" data-k="left">${at.list(over, !!next?.more)}</div></div>`;
  /* the page scrolls as one, so its panes don't */
  const page = top ? `<section class="ph-page" data-k="page" aria-label="${esc(SIDES[top] || c.name)}">${backRow(top === "more" ? c.name : SIDES[on.at(-2)] || "Money")}<aside class="col" data-k="col" data-scroll>${what().replaceAll(" data-scroll", "")}</aside>${top === "print" ? `<div class="ph-foot" data-k="ph-foot">${at.save()}</div>` : ""}</section>` : "";
  return titleRow(S, at.tools) + page + (top ? home.replaceAll(" data-fly=", " data-lies=") /* under a page nothing moves: it would be seen over it */ : home);
};
/* the list is home again: the light is on what is different from when they left it, and a cost that was added meanwhile can be seen */
NARROW.home = (was) => {
  UI.over = null; if (!was || was === Store.S) return; queueMicrotask(() => {
    const c = Store.S.costs.findLast((x) => !costBy(was, x.id)), r = c && $(`#root .left [data-k="r-${CSS.escape(c.id)}"]`), l = r && within($("#root .left"));
    if (l) { const a = r.getBoundingClientRect(), b = l.getBoundingClientRect(); if (a.bottom > b.bottom - 8) l.scrollTop += a.bottom - b.bottom + a.height; else if (a.top < b.top + 56) l.scrollTop -= b.top + 64 - a.top; }
    Move.back(was, 1200);
  });
};

/* ---------- Back ---------- */
let added1 = []; // who had just been added when one of them was opened from there
const stepBack = () => {
  if (UI.near) return farther(); if (UI.pop) return leavePop(); if (inFind()) return noFinding(); const top = lies(Store.S).at(-1), to = UI.over; if (!top) return; if (top === "more") return ACT.more(); UI.over = null;
  if (!to) return ACT.shut(); ACT.side(to); if (to === "add") { UI.added = added1; draw({ plain: true }); }
};
{
  const { open, choose, shut, guesses } = ACT;
  Object.assign(ACT, {
    open: (id, ...a) => { const from = inPages() && !UI.open && /^(pays|add|guesses)$/.test(UI.side || "") ? UI.side : null; added1 = UI.added; if (from) UI.over = from; open(id, ...a); if (!UI.open) UI.over = null; },
    choose: (id) => { UI.over = null; choose(id); }, shut: () => { if (isPhone()) UI.viaFind = false; shut(); }, // viaFind: the keyboard would come up over the list
    guesses: () => (inPages() ? ACT.side("guesses") : guesses()),
  });
}
