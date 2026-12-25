/* ===== the frame =====
   One page, four tools, one of them up. Only the tool on the screen is in the page. The others lie in a box outside it, with their style sheet, their listeners and their clock switched off.
   Each tool's script runs letter for letter as in its own page. It is handed its own addEventListener, setTimeout, document and so on, under the names it uses anyway (build.mjs writes the wrapper).
   HOW.md section 3 says what was decided and why. checks/whole.mjs asks for all of it.
     only: the one tool it opens on: Home, which stands alone, and a tool in a test copy.   doors: false shuts the way to the others, so a tool's own checks see what they see when it is alone
     fetch: (name) => a promise that add() has been called for it. Without it all of them are there from the start.   failed: what happens when a tool can't come up. Without it the page loads itself again */
const makeWhole = (W, D, L, { only = null, doors = true, fetch = null, failed = null } = {}) => {
  const HTML = D.documentElement, tools = {}, now = () => W.performance.now(), WORD = { guests: "guests", money: "money", seat: "seating", room: "seating", print: "seating", seating: "seating", run: "run", home: "home" }, NAME = { Guests: "guests", Money: "money", Seating: "seating", "Run sheet": "run" }, LAST = "signal-wedding-part";
  const house = new Set(D.body.childNodes), its = () => [...D.body.childNodes].filter((n) => !house.has(n)); // house: what the page itself has in its body. It stays
  let up = null, last = 0, at = -1e4, dead = false, spot = null, again = "", struckKey = "", held = false, writing = false, wrote = "", struck = -1e4, down = false;
  const kept = { get: () => { try { return W.localStorage.getItem(LAST); } catch { return null; } }, set: (v) => { try { W.localStorage.setItem(LAST, v); } catch { /* nothing may be kept here: then it opens in Guests */ } } };

  /* ---------- the address ----------
     #guests #money #seat #room #print #run. Nothing: the part that was up last, and Guests the first time. Anything else is one guest's own link, six letters, and that is Guests' business */
  const word = () => { let h = L.hash.slice(1); try { h = decodeURIComponent(h); } catch { /* half an address */ } return h.toLowerCase(); }, ours = (h) => Object.hasOwn(WORD, h), isGuest = () => { const h = word(); return !!h && !ours(h); };
  const whose = () => { const h = word(), k = kept.get(); return only || (ours(h) ? WORD[h] : !h && Object.hasOwn(tools, k || "") ? k : "guests"); };
  const PLACE = { get hash() { return ours(word()) ? "" : L.hash; }, get search() { return L.search; }, get href() { return L.href; } }; // Guests reads every word behind the # as somebody's own link, so it doesn't get to see ours

  /* ---------- what a tool listens to ----------
     On the window, the document and the letters. Asleep it hears nothing, and it gets them back in the same order */
  const cap = (o) => o === true || !!o?.capture, on = (e) => e.at.addEventListener(e.type, e.g, e.o), off = (e) => e.at.removeEventListener(e.type, e.g, cap(e.o));
  const hear = (t, where, type, f, o) => { const e = { at: where, type, f, o, g: f }; if (o?.once) e.g = (x) => { t.listens.delete(e); return f.call(where, x); }; t.listens.add(e); if (t.up) on(e); };
  const deaf = (t, where, type, f, o) => { for (const e of t.listens) if (e.at === where && e.type === type && e.f === f && cap(e.o) === cap(o)) { off(e); t.listens.delete(e); } };
  const tellIt = (t, type) => { for (const e of [...t.listens]) if (e.type === type) e.f(new Event(type)); };

  /* ---------- its clock ----------
     It stands still while the tool sleeps: a note with 5 of its 8 seconds left still has 5 when they come back. W.setTimeout is looked up each time, because the checks put their own in its place */
  const SET = { after: "setTimeout", frame: "requestAnimationFrame", quiet: "requestIdleCallback" }, CLEAR = { after: "clearTimeout", frame: "cancelAnimationFrame", quiet: "cancelIdleCallback" };
  const wind = (t, id, d) => { d.from = now(); d.real = W[SET[d.kind]]((...x) => { t.due.delete(id); d.f(...(d.kind === "after" ? d.a : x)); }, d.kind === "after" ? d.left : d.a[0]); };
  const ask = (t, kind) => (f, ms, ...a) => { const id = ++last, d = { kind, f, left: Math.max(0, +ms || 0), a: kind === "after" ? a : [ms] }; t.due.set(id, d); if (t.up || t.busy) wind(t, id, d); return id; };
  const forget = (t, kind) => (id) => { const d = t.due.get(id); if (d) { W[CLEAR[kind]](d.real); t.due.delete(id); } };
  const halt = (t) => { for (const d of t.due.values()) { W[CLEAR[d.kind]](d.real); if (d.kind === "after") d.left = Math.max(0, d.left - (now() - d.from)); } }, goOn = (t) => { for (const [id, d] of t.due) wind(t, id, d); };

  /* ---------- its document ----------
     The real one while it is up, its own box while it sleeps: something that ends late (a promise, a picture) draws there, and nobody sees it */
  const docOf = (t) => {
    const find = (k) => (...a) => t.box[k](...a), AWAY = { body: () => t.box, activeElement: () => t.box, documentElement: () => t.html, hidden: () => true, visibilityState: () => "hidden", getElementById: () => (id) => t.box.querySelector("#" + W.CSS.escape(id)), querySelector: () => find("querySelector"), querySelectorAll: () => find("querySelectorAll"), getAnimations: () => () => [] };
    const face = (x, more = {}) => { const bound = new Map(); return new Proxy(x, {
      get: (_, k) => {
        if (k === "addEventListener") return (...a) => hear(t, x, ...a); if (k === "removeEventListener") return (...a) => deaf(t, x, ...a);
        if (!t.up && x === D && Object.hasOwn(AWAY, k)) return AWAY[k](); if (Object.hasOwn(more, k)) return more[k];
        const v = x[k]; if (typeof v !== "function") return v; let b = bound.get(k); if (!b || b.v !== v) bound.set(k, b = { v, f: v.bind(x) }); return b.f;
      },
      set: (_, k, v) => { if (t.up || k !== "title") x[k] = v; return true; } }); };
    return face(D, D.fonts && { fonts: face(D.fonts, { get ready() { return D.fonts.ready.then((f) => (t.up ? f : new Promise((go) => t.back.push(() => go(f))))); } }) }); // its letters are often there only when it sleeps again after it was made ahead. In the box nothing has a width, so it hears of them when it is up
  };

  /* ---------- up and asleep ---------- */
  const move = (a, b) => { for (const { name, value } of [...a.attributes]) if (name !== "lang" && name !== "data-tool" && name !== "data-theme" && !name.startsWith("data-my-")) { b.setAttribute(name, value); a.removeAttribute(name); } };
  const view = D.querySelector('meta[name="viewport"]'), PLAIN = view?.content;
  /* o: css, title, view (what it says to a phone about the size), head (links that come with it, once: the two faces of the prints) */
  const add = (name, o, run) => { const sheet = D.createElement("style"), root = D.createElement("div"); sheet.textContent = o.css; root.id = "root"; const t = tools[name] = { name, o, sheet, run, html: D.createElement("html"), box: D.createElement("div"), listens: new Set(), due: new Map(), back: [], busy: 0, up: false, begun: false, seen: false, joint: {} }; t.box.append(root); t.doc = docOf(t); };
  const sleep = (t) => {
    if (due?.t === t) { W.clearTimeout(due.id); due = null; } t.size = size(); // it hasn't been told yet, so it is told the next time
    if (t.begun) { const e = D.activeElement; if (e && e !== D.body) e.blur?.(); tellIt(t, "pagehide"); t.joint.land?.(); } // the field they are in is left, and that saves it. pagehide: what a tool keeps when its page is closed, such as half a list of names. Then what moves is landed
    t.at = its().flatMap((n) => [n, ...(n.querySelectorAll?.("*") || [])]).filter((e) => e.scrollTop || e.scrollLeft).map((e) => [e, e.scrollTop, e.scrollLeft]);
    for (const e of t.listens) off(e); t.up = false; if (!t.busy) halt(t); move(HTML, t.html); t.box.append(...its()); t.sheet.remove();
  };
  /* same: put back within the same breath, so nothing can have changed and nothing is drawn again */
  const wake = (t, same) => {
    const first = !t.begun; D.head.append(t.sheet); move(t.html, HTML); HTML.dataset.tool = t.name; D.body.append(...t.box.childNodes); t.up = t.begun = true; if (view) view.content = t.o.view || PLAIN; if (t.o.title) D.title = t.o.title;
    if (first) { if (t.o.head) D.head.append(D.createRange().createContextualFragment(t.o.head)); return t.run((...a) => hear(t, W, ...a), (...a) => deaf(t, W, ...a), ask(t, "after"), forget(t, "after"), ask(t, "frame"), forget(t, "frame"), ask(t, "quiet"), forget(t, "quiet"), t.doc, t.name === "guests" ? PLACE : L, api(t)); }
    for (const a of D.getAnimations()) try { a.finish(); } catch { /* one that never ends */ } // ticks and drawers are only put back: they don't draw themselves again
    for (const e of t.listens) on(e); if (!t.busy) goOn(t); for (const f of t.back.splice(0)) f();
    if (!same) { if (t.seen && moves() && t.size === size() && atHome(t) && t.joint.news?.()) wait(t, true); else { // what the tool does anyway when somebody comes back to its window: it looks for a newer plan, for another address and another size. And it is drawn before anybody sees it
      const had = new Set(t.due.keys()); for (const type of ["hashchange", "pageshow", "visibilitychange", "resize"]) tellIt(t, type);
      for (const [id, d] of [...t.due]) if (d.kind === "frame" && !had.has(id)) { W[CLEAR.frame](d.real); t.due.delete(id); d.f(now()); }
    } }
    for (const [e, y, x] of t.at || []) { e.scrollTop = y; e.scrollLeft = x; }
  };

  /* ---------- arriving ----------
     What was done elsewhere isn't simply different when they come. The part comes up as they left it, and ARRIVE later it hears of it and draws itself with its own movement. So they see which figure it was, and the reason stands beside Undo.
     Only what is little enough to follow (the tool's joint says so), and only when nothing else is different: with another size, another address or another wedding all of it is simply there. The first press, key or turn of the wheel has it drawn at once, without the way to it.
     Nor on the first visit: it was made ahead, and nobody has seen what it looked like before.
     f: something to do there, such as Undo, so that they see that too */
  const ARRIVE = 200, size = () => `${W.innerWidth}x${W.innerHeight}${HTML.hasAttribute("data-my-shut") ? " shut" : ""}` /* the line that says why nothing can be changed takes some of it on a phone (host/open.mjs) */, moves = () => !D.hidden && !!D.body.animate && !W.matchMedia?.("(prefers-reduced-motion: reduce)").matches, atHome = (t) => (t.name === "seating" ? word() === (HTML.getAttribute("data-view") || "seat") : !isGuest()); let due = null;
  const wait = (t, news, f) => { if (due) W.clearTimeout(due.id); due = { t, news: news || !!due?.news, f, id: W.setTimeout(() => arrive(), ARRIVE) }; };
  const arrive = (plain) => { if (!due) return; const { t, id, news, f } = due; W.clearTimeout(id); due = null; if (news) for (const type of ["pageshow", "visibilitychange"]) tellIt(t, type); f?.(); if (plain) t.joint.land?.(); };
  for (const k of ["pointerdown", "keydown", "wheel"]) W.addEventListener(k, (e) => { if (!e.repeat) arrive(true); }, { capture: true, passive: true });

  /* a tool that isn't there yet is waited for. Whatever they press in the meantime counts instead */
  let wish = 0; const here = (name, f) => { const n = ++wish; return tools[name] ? f() : fetch(name).then(() => { if (n === wish && tools[name]) f(); }, (e) => { if (n === wish) failed?.(e); }); };

  /* ---------- from one to another ----------
     The net under it: when anything goes wrong on the way, the page loads itself again at that address. Every tool saves after each change, so nothing is lost but the place they were at. Never at the first start, or it would go round for ever */
  /* What it looks like: what both parts have stays where it is, the light in the left bar glides to where they pressed, and what is new stands there at once and comes up from .6 to full in 120 ms. From nothing it was a dark page each time. The old one is gone at once, so two tables of text never lie over each other.
     The browser has a transition of its own for this (startViewTransition). It was tried and showed one white frame on the way out of Seating */
  const lit = () => D.querySelector('.sb [aria-current="page"]'), NEW = ".content > :not(.titlerow), .panel > .views";
  const go = (name, pressed, keys, f) => {
    if (!tools[name]) return here(name, () => go(name, pressed, keys, f)); if (tools[name] === up) return f?.(); wish++; /* also Back: another one they were waiting for doesn't come over it any more */ if (due?.f) arrive(true); const was = up, first = !tools[name].seen, whom = !f && up?.joint.who?.() /* whose card is open there: their chairs have the light when they come to Seating */, glides = up && moves(), from = glides && lit()?.getBoundingClientRect(), half = !f && up?.joint.half?.(); // half: what they leave there half typed, in words. It is kept, and the next part says so beside Undo, with the way back to it
    swap(name, pressed, keys); if (tools[name] === up) f ? f() : half && !due && up.joint.say?.(half); if (was && !f && !due && tools[name] === up) { const t = up, none = () => 0; Promise.resolve().then(none).then(none).then(() => { if (up === t) t.joint.came?.(first, whom); }); } /* after it has landed (swap), and still before the first frame */ if (!glides || tools[name] !== up) return;
    for (const e of D.querySelectorAll(NEW)) e.animate([{ opacity: .6 }, { opacity: 1 }], { duration: 120, easing: "cubic-bezier(0, 0, .3, 1)" }); glide(from, lit());
  };
  const glide = (from, e) => { const to = e?.getBoundingClientRect(); if (!from?.height || !to?.height || from.width !== to.width) return; const light = D.createElement("i"); light.className = "frame-light"; light.setAttribute("aria-hidden", "true"); Object.assign(light.style, { left: to.x + "px", top: to.y + "px", width: to.width + "px", height: to.height + "px" }); house.add(light); D.body.append(light); HTML.dataset.myTurn = "";
    const end = () => { light.remove(); house.delete(light); if (!D.querySelector(".frame-light")) delete HTML.dataset.myTurn; }; light.animate([{ transform: `translateY(${from.y - to.y}px)` }, { transform: "none" }], { duration: 180, easing: "cubic-bezier(.2, 0, 0, 1)" }).finished.then(end, end); };
  const swap = (name, pressed, keys) => {
    const t = tools[name], was = up, first = !t.begun;
    if (pressed) { writing = true; L.hash = name === "seating" ? t.html.getAttribute("data-view") || "seat" : name; writing = false; wrote = L.href; } // a page gets popstate at once, while its address is written. That is this very change of part, and not another one
    try { if (t.bad) throw t.bad; /* it broke when it was made ahead, and what is there of it is empty */ if (was) { was.joint.leave?.(); sleep(was); at = now(); held = true; } up = t; wake(t); if (was) at = now(); /* once more, now that it stands there: on a slow computer drawing it took longer than a double-click */ t.seen = true; } catch (e) { if (!was) throw e; W.console?.error(e); try { W.sessionStorage.setItem("signal-wedding-net", 1 + +(W.sessionStorage.getItem("signal-wedding-net") || 0)); } catch { /* only the checks count it */ } return failed ? failed(e) : L.reload(); }
    if (was && first) { const land = () => { if (up === t) t.joint.land?.(); }; land(); Promise.resolve().then(() => 0).then(land); } // a ring draws itself when the page is opened. Whoever comes from another part finds it drawn, whether this one was made ahead or not
    if (!only && !isGuest()) kept.set(name); tags(); t.joint.keys?.(!!keys); /* one answer for all of them to whether they get about with the keyboard: how they came here */ if (keys) keys === "in" ? into() : lit()?.focus({ preventScroll: true }); // with the keyboard they stay where they were in the left bar
  };
  /* never in the middle of a press: the field is left and saved first, and the press is over */
  const later = (f) => { const e = D.activeElement; if (e && e !== D.body) e.blur?.(); W.setTimeout(f); };
  /* Undo and Redo of what was done in another part: there first, to the screen it was done on, so that they see it going back. CORE.on({ away: WHOLE.away }) */
  const away = (h, again) => { const keys = pressed(); later(() => here(h.part, () => {
    const t = tools[h.part], f = () => { t.joint[again ? "redo" : "undo"]?.(); if (keys) (D.querySelector('[data-k="undo"], #undoB:not([hidden])') || D.querySelector(".undo1:not([hidden])"))?.focus({ preventScroll: true }); }; // whoever pressed Undo with the keyboard is on Undo there too
    go(h.part, true, keys, () => t.joint.at?.(h.at)); if (moves()) wait(t, false, f); else f();
  })); };
  /* one thing in another part, and it is open in the first frame. d: what CORE.door gives. f: what the tool they leave puts away for it, such as the words in Find. It happens in the same breath, so nobody sees it */
  const to = (d, f) => { if (!d || !doors) return; const keys = pressed() || W.event?.type === "keydown"; if (keys) again = struckKey; /* Enter in Find counts as well */ later(() => here(d.part, () => { const { joint } = tools[d.part]; f?.(); go(d.part, true, keys, () => { arrive(true); joint.open?.(d, keys); joint.land?.(); }); })); };
  /* what led here, so that the same press isn't one there as well. True when it was a button pressed with the keyboard */
  const pressed = () => { const x = W.event, keys = x?.type === "click" && !x.detail; spot = !keys && x && "clientX" in x ? [x.clientX, x.clientY] : null; again = keys ? struckKey : ""; return keys; };
  const open = (label) => { const name = NAME[label]; if (!doors || !name) return false; wish++; if (!tools[name] || tools[name] !== up) { const keys = pressed(); if (!keys) W.event?.target?.closest?.("button, a")?.blur?.(); /* pressed with the mouse: the line in the menu lets the keyboard go, so Enter does at once what the button in there says. It only led from the menu into the tool, and nothing was to be seen */ later(() => go(name, true, keys)); } return true; };

  /* ---------- with the keyboard ----------
     Alt and 1, 2, 3 or 4 lead to Guests, Money, Seating and Run sheet from wherever they are, out of a field too. The keyboard is then where it was in that part the last time, or at its beginning (the joint's begin). Enter on the line in the left bar that is lit already leads in there as well.
     Whoever uses Tab sees these keys behind the names (frame.css) */
  const ORDER = ["guests", "money", "seating", "run"], mac = /^(Mac|iP)/.test(W.navigator?.platform || ""), tags = () => { for (const b of D.querySelectorAll(".sb .nv")) { const i = ORDER.indexOf(NAME[b.textContent.trim()]); if (i >= 0) { b.dataset.myKey = (mac ? "⌥" : "Alt ") + (i + 1); b.setAttribute("aria-keyshortcuts", "Alt+" + (i + 1)); } } };
  const into = () => { const o = up.had, e = o?.isConnected ? o : o?.dataset?.k ? D.querySelector(`[data-k="${W.CSS.escape(o.dataset.k)}"]`) : null; if (e?.getClientRects().length && !e.disabled && (e.value || !e.matches('input[data-k="find"], #find'))) e.focus({ preventScroll: true }); else up.joint.begin?.(); }; // an empty Find isn't gone back into: its list opened over half of what they had come to see
  W.addEventListener("focusin", (e) => { if (up && !e.target.closest?.(".sb")) up.had = e.target; }, true);
  W.addEventListener("click", (e) => { if (e.detail || !doors || !e.target.closest?.('.sb .nv[aria-current="page"]')) return; pressed(); at = now(); held = true; into(); }); // the same press isn't one in there as well
  W.addEventListener("pointerdown", () => { delete HTML.dataset.myKeys; }, true);
  W.addEventListener("keydown", (e) => {
    if (e.key === "Tab") HTML.dataset.myKeys = ""; const i = e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey ? ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(e.code) : -1; if (i < 0 || !doors || !up || isGuest()) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; HTML.dataset.myKeys = ""; spot = null; again = ""; const name = ORDER[i], there = tools[name] === up; later(() => { if (there) into(); else go(name, true, "in"); });
  }, true);

  /* ---------- a word in Find ----------
     It is for this one time. It doesn't stay behind when they go to another part (the joint's leave), and whoever goes back into the field wants to look for something else: what stands there is marked, and the next letter takes its place */
  let marks = null, wroteAt = -1e4; const finds = (e) => (e?.matches?.('input[data-k="find"], #find') && e.value ? e : null);
  W.addEventListener("input", () => { wroteAt = now(); }, true);
  /* coming back from another window is not going into it: they write on where they were */
  let aside = null; W.addEventListener("focusout", (e) => { if (D.activeElement === e.target) aside = e.target; }, true);
  W.addEventListener("focusin", (e) => { const f = finds(e.target), same = aside === e.target; aside = null; if (f && !same && !down && now() - wroteAt > 300) f.select(); }, true);
  W.addEventListener("pointerdown", (e) => { const a = e.target, f = a.closest?.("button, #found") ? null : finds(a.closest?.(".find, .finder")?.querySelector("input")); marks = f && D.activeElement !== f ? f : null; }, true);
  W.addEventListener("click", () => { if (marks && D.activeElement === marks && marks.selectionStart === marks.selectionEnd) marks.select(); marks = null; }, true);
  const look = (e) => {
    if (writing || e.type === "hashchange" && wrote && e.newURL === wrote) { if (!writing) wrote = ""; return e.stopImmediatePropagation(); } // our own writing, and the tool has been told already
    const name = whose(), keys = now() - backAt < 1000; if (up && name !== up.name) { e.stopImmediatePropagation(); spot = null; again = ""; later(() => { go(whose(), false, keys); chill(); }); } // Back with the keyboard: then the keyboard is on the lit line in the left bar, as on the way there
  };
  for (const k of ["popstate", "hashchange"]) W.addEventListener(k, look, true);
  let backAt = -1e4; W.addEventListener("keydown", (e) => { if ((e.altKey || e.metaKey) && /^Arrow(Left|Right)$/.test(e.key) || e.metaKey && /^[[\]]$/.test(e.key) || /^Browser(Back|Forward)$/.test(e.key)) backAt = now(); }, true);
  /* the second press of a double-click, and the key that led here when it is still down or is struck twice, are not for the tool that has just come. Any other press counts at once: whoever is quick isn't held up. With a finger it is 300 ms, and the menu always answers */
  let finger = false; W.addEventListener("pointerdown", (e) => { finger = e.pointerType === "touch"; }, true); const asked = (e) => !!e.target.closest?.(".ph-menu, .head > .menu");
  for (const k of ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick", "keydown"]) W.addEventListener(k, (e) => {
    const near = k === "keydown" ? !!again && e.key === again : !!spot && !asked(e) && Math.hypot(e.clientX - spot[0], e.clientY - spot[1]) < 9, young = near && (e.timeStamp || now()) /* when it was pressed, and not when its turn came */ - at < (finger && k !== "keydown" ? 300 : 350); if (k === "keydown" && !e.repeat && !young) struckKey = e.key; if (k === "pointerdown") { dead = young; down = true; } if (k === "pointerup") down = false; struck = now();
    if (k === "keydown" ? young || held && e.repeat : young || dead) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  /* ---------- a pointer that rests ----------
     After a press the screen changes under a pointer that hasn't moved. What comes under it then must not light up: nobody pointed at it, and it reads as the next step, or as an answer. So it is cool until the pointer has moved 4 px. Every :hover in the style sheets leaves out what is cool (build.mjs),
     and the tools don't hear that the pointer is over it. What was pressed keeps its light, also when it has been drawn anew. Who turns the wheel does point */
  const COOL = "data-my-cool", cool = new Set(), called = (e) => e.id || e.dataset?.k || e.dataset?.do || ""; let rested = null, over = null, muted = false, px = -99, py = -99;
  const chain = (e) => { const l = []; if (HTML.contains(e)) for (; e && e !== HTML; e = e.parentElement) l.push(e); return l; }, warm = () => { for (const e of cool) e.removeAttribute(COOL); cool.clear(); rested = null; };
  const settle = (e) => { const l = chain(e); rested = { x: px, y: py, had: new Set(l), names: new Set(l.map(called).filter(Boolean)) }; };
  const chill = () => { if (px < 0) return; warm(); rested = { x: px, y: py, had: new Set(), names: new Set() }; muted = true; for (const n of chain(D.elementFromPoint(px, py))) { n.setAttribute(COOL, ""); cool.add(n); } }; // after Back and Forward nothing was pressed in the page, so whatever lies under the pointer has come there by itself
  W.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") return; warm(); muted = false; [px, py] = [e.clientX, e.clientY]; settle(e.target); }, true);
  W.addEventListener("keydown", () => { if (!rested) settle(over); }, true); W.addEventListener("wheel", warm, { capture: true, passive: true });
  W.addEventListener("pointermove", (e) => { [px, py] = [e.clientX, e.clientY]; if (!rested || Math.hypot(px - rested.x, py - rested.y) < 4) return; warm(); if (muted) { muted = false; if (HTML.contains(e.target)) e.target.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, composed: true, clientX: px, clientY: py, pointerType: e.pointerType, isPrimary: true })); } }, { capture: true, passive: true });
  W.addEventListener("pointerover", (e) => {
    over = e.target; if (!rested || e.pointerType === "touch") return; if (Math.hypot(e.clientX - rested.x, e.clientY - rested.y) >= 4) return warm();
    for (const n of chain(e.target)) if (!rested.had.has(n) && !rested.names.has(called(n) || " ")) { n.setAttribute(COOL, ""); cool.add(n); } muted = e.target.hasAttribute?.(COOL) || !!e.target.closest?.(`[${COOL}]`) && !rested.had.has(e.target); if (muted) e.stopImmediatePropagation();
  }, true);
  W.addEventListener("pointercancel", () => { down = false; }, true); W.addEventListener("keyup", () => { held = false; }, true); W.addEventListener("wheel", () => { struck = now(); }, { capture: true, passive: true });

  /* ---------- the first visit, made ahead ----------
     It costs most, so it happens in a quiet moment and nobody sees it: in the page and out again before the browser draws. Never in the box, where nothing has a size. Never while they are in a field, or doing something.
     The awaits let through what a tool does as soon as its letters are there */
  const quiet = () => !D.hidden && !down && now() - struck > 1200 && now() - at > 1200 && (!D.activeElement || D.activeElement === D.body) && (!D.fonts || D.fonts.status === "loaded") && !String(W.getSelection?.() || "") && !D.getAnimations().some((a) => a.playState === "running" && a.effect?.getComputedTiming().endTime < 1e7);
  const ahead = async (name) => {
    const back = up, t = tools[name]; if (!back || t.begun) return; const was = [at, held], title = D.title; let bad = null; sleep(back); up = t;
    try { wake(t); await null; await null; } catch (e) { bad = e; }
    if (up === t) { sleep(t); up = back; wake(back, true); D.title = title; [at, held] = was; } if (bad) { t.bad = bad; W.console?.error(bad); }
  };
  const soon = (names) => { if (!names.length) return; const again = () => W.setTimeout(() => (W.requestIdleCallback || W.setTimeout)(() => { if (tools[names[0]]?.begun) return soon(names.slice(1)); if (!quiet()) return again(); if (!tools[names[0]]) return void fetch(names[0]).then(again, () => 0); /* what can't be had now is asked for again when they press it */ ahead(names[0]).then(() => soon(names.slice(1))); }), 400); again(); };

  /* what a tool's joint can ask for. stay: something that has to be finished although they go somewhere else, such as a PDF: its clock goes on until then */
  const api = (t) => ({ open, to, doors, /* how long ago they last pressed, typed or scrolled, in any of the three */ since: () => now() - struck, joint: (o) => Object.assign(t.joint, o), stay: (p) => { t.busy++; return Promise.resolve(p).finally(() => { if (!--t.busy && !t.up) halt(t); }); }, of: (name) => tools[name]?.joint });
  for (const k of ["__t", "__scenes", "__scene", "__plans"]) { const own = new Map(); Object.defineProperty(W, k, { configurable: true, get: () => own.get(up), set: (v) => { own.set(up, v); } }); } // the checks' door opens on the tool that is up
  const start = () => { D.body.addEventListener("click", () => {}); /* Safari on a phone makes a click only where something in the page listens for one, and the tools listen at the window. With this it counts for all that has the hand, like what lies dark beside a sheet */ for (const n of D.body.childNodes) house.add(n); /* by now the tools' scripts are in the page too, and they stay where they are */ const name = whose(); if (!only && !word()) try { W.history.replaceState(null, "", "#" + (name === "seating" ? "seat" : name)); } catch { /* an address that can't be written: Back is then as good as it gets */ } go(name); if (!only && !isGuest()) D.fonts?.load?.('20px "Geist Field"'); /* the letters of Money's large fields, or its first frame would come without them */ if (!only && !isGuest()) soon(["seating", "money", "guests", "run"].filter((n) => n !== name)); };
  const enter = () => { if (!up) return; pressed(); at = now(); held = true; into(); }; // the lit row of a left bar that isn't in here (the app's), pressed with the keyboard
  return { add, start, go, ahead, open, enter, to, away, get up() { return up?.name; }, get due() { return !!due; }, tools };
};
if (typeof module !== "undefined") module.exports = makeWhole;
