/* === ways ===
   Two things on a phone belong to whoever holds the three tools, and not to one of them: the menu that leads from one to the other, and the browser's history, where a page that lies over the list is one step.
   The demo has them here and in frame/frame.js. The app keeps its own addresses, so it puts its own in their place, one or all of them, before the tools start or later:  Object.assign(CORE.core.ways, { menu, opened, back, steps })
     menu()       the button at the top left was pressed. The demo opens its own menu, the app its drawer. Nothing here: a tool that is alone has none
     opened()     a page lies over what was there now. It is one step more in the history, so the phone's own Back closes it before it leaves the tool
     back(n, to)  n pages were closed, and not with the phone's Back: their steps go too, and no tool hears of it. to: how many are left, when it isn't simply n fewer
     steps()      how many pages the place in the history stands for where they are now
     after(f)     f, as soon as the browser has gone back. At once, when it isn't on its way
   When somebody presses Back the tools hear popstate as they always did, and the one that is up closes what has no step any more: frame/phone.js in Guests and Money, main.js in Seating */
Core.ways = (() => {
  let goal = null, late = 0, more = 0; const then = [], over = () => { const n = window.history.state?.over; return Number.isInteger(n) ? n : 0; }, steps = () => (goal ?? over()) + more; // goal: the browser goes back in its own time, and until it has it is as good as there
  /* more, then: what was opened in the meantime. Its step is made when the browser is there, or that would be the one it takes away */
  const step = () => window.history.pushState({ over: over() + 1 }, ""), there = () => { goal = null; clearTimeout(late); for (; more; more--) step(); for (const f of then.splice(0)) f(); };
  const back = (n = 1, to = Math.max(0, steps() - n)) => { const k = Math.min(n, more); more -= k; if (!(n -= k)) return; goal = to; clearTimeout(late); late = setTimeout(there, 1000); window.history.go(-n); };
  addEventListener("popstate", (e) => { if (goal === null) return; e.stopImmediatePropagation(); if (over() <= goal) there(); }, true); // two closed one right after the other are two ways back, and it is there after the second
  { const n = over() + (window.history.state?.menu === true ? 1 : 0); if (n) back(n, 0); } // the page was loaded again while something lay open. It is closed now, and Back would have done nothing the first time
  return { menu: null, steps, back, opened: () => { if (goal === null) step(); else more++; }, after: (f) => { if (goal === null) f(); else then.push(f); } };
})();
