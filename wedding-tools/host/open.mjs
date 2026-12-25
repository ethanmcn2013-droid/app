/* ===== the tools in the app =====
   openTools() puts them into a box of the app's page and gives back what the app needs to know of them. It holds the shadow root, their styles, the wedding under all of them (core/) and the frame that shows one of them at a time (frame/).
     host      the box. It has the size and the place of the demo's page, without its left bar and its top bar. The app draws a line around it and the demo drew its own inside, so the page may lie under that line: --wt-edge on the box says how wide it is
     made      what the build makes: { makeWhole, makeCore, frameCss }
     parts     the tools that are there already, above all the one in the address
     fetch     (name) => a promise of a tool that isn't. The frame asks for it when they press it, and before that when the page is quiet
     address   what stands for location and history, see address.mjs
     store     what stands for localStorage, see store.mjs
     door      the way to the server, or null when nothing is saved
     sample    without a door: the wedding that opens
     side      () => how wide the app's sidebar is in this frame. Not a whole number while it folds
     theme     "light" or "dark"
     changed   (name) => another tool is up. Told before the browser draws
     keys      (shown) => whether the keys that lead to the tools stand beside their names. They do for whoever gets about with the keyboard (frame/frame.js)
     ways      where things are in the app that the tools only speak of: addresses for { date, name, money, reopen, reply }, and menu(), which brings the app's own menu on a small window
     leaves    the leaves on Seating's tables, LEAVES in host/leaves.mjs. Without them the tables have none
     venue     { venue, door }: what the couple's venue has told them and the way to answer it, for Seating. Or null
     only      "home": Home stands alone. The other three aren't made with it, and it has no way of its own to them, only links
     home      with it: what Home knows besides the wedding, see besides.mjs
     can       without a door: whether anything can be changed here (ToolsCan in src/lib/wedding/tools/door.ts). Everything can when it isn't given
     refused   (words) => something was pressed that can't be done in this wedding any more. words: why, as it stands on the page for as long as that holds. They don't change, so nothing would read them aloud again
     failed    (error) => a tool can't come up */
import { onPaper } from "./print.mjs";
import { WRITES, makeWindow } from "./window.mjs";
import { saysTheSame, turnsAt, windowWidth, withSide } from "./widths.mjs";

/* first in order: the elements that stand in for html, body and head begin as a page of their own does, whatever the app has set around them. --fade and --solid are asked for by two tools that don't have them, so nobody else's may turn up there */
const FIRST = "wt-head{display:none}wt-page{display:block;position:absolute;inset:calc(-1 * var(--wt-edge,0px))}wt-html{all:initial;display:block;--fade:initial;--solid:initial}wt-body{display:block}";
/* last in order: the window they stand in is the app's, so theirs has no edge, no bars and no room around it. --menu is what lies beside the page: what is fixed to the window begins there.
   The widths of the page end at Seating's room and at its papers. Nothing in them asks for them, and while the sidebar folds they change in every frame: hundreds of tables, chairs and names would take their style anew for nothing */
const LAST = "wt-body:focus-visible{outline:none}.app{display:block;padding:0}.panel{height:100%;border-radius:0;box-shadow:none}#stage,.deckw{--wt-window:0px;--menu:0px;--side:0px;--g:0px}";

/* made.makeCore or a tool's make, read through by the browser now, and not on the press that opens the tool. Called with nothing they return at once (build.mjs). A tool is one long function inside another */
export const readAhead = (make) => { make(null)?.(); };

export const openTools = ({ host, made, parts, fetch, address, store, door = null, sample = null, side, theme = "dark", changed, keys, ways = {}, leaves = null, venue = null, only = null, home = null, can = null, refused, failed }) => {
  const page = host.ownerDocument, real = page.defaultView, el = (name, more = {}) => Object.assign(page.createElement(name), more), sheet = (css) => el("style", { textContent: css });
  const root = host.shadowRoot || host.attachShadow({ mode: "open" }), head = el("wt-head"), html = el("wt-html"), body = el("wt-body", { tabIndex: -1 }), first = sheet(""), last = sheet(""); let beside = side(), shut = false; const paper = onPaper(page, root);
  html.setAttribute("data-my-root", ""); html.dataset.theme = theme; html.append(body); head.append(first); const ground = el("wt-page"); ground.append(html); root.replaceChildren(head, ground, last);
  /* While the sidebar folds, the page has another width in every frame, and so has what is laid out by it. The small sheet (last) is written each time. A big one only when one of its rules turns on or off, and all of them once it stands: to read them all takes longer than a frame has */
  const sheets = [], whole = () => Math.round(beside), write = (s) => { if (s.side === whole()) return; s.side = whole(); s.el.textContent = s.before + withSide(s.css, s.side); }, put = (el, css, before = "") => { const s = { el, css, before, turns: turnsAt(css), side: null }; sheets.push(s); write(s); };
  const measure = () => { last.textContent = `${LAST}${windowWidth(beside)}[data-my-root]{--menu:${beside}px}`; }; measure(); put(first, made.frameCss, FIRST); let stands = 0;
  /* the app gives the keyboard back to whoever had it, when its search or a dialog closes. It only knows the box, so the box hands it on. Before anybody else listens: the window takes away what happens to the ground */
  let had = null; const hold = (e) => { had = e.target === body ? null : e.target; }; root.addEventListener("focusin", hold, true); host.focus = (o) => (had?.isConnected ? had : body).focus({ preventScroll: true, ...o });
  const { W, D, tell, tellNow, shut: deaf } = makeWindow({ host, root, html, body, head, address, store, side: whole, after: paper, real });

  /* what is typed in here is not for the app: it only sees a box, and can't tell that somebody is writing in it. The same goes for a key a tool has had. Only the app's own search opens from everywhere: Ctrl or ⌘ and K, and Ctrl and the space bar while nobody writes, as everywhere in the app (src/lib/palette-shortcut.ts).
     Heard at the box, which is after everything in it */
  const hush = (e) => { const writes = !!e.composedPath()[0].matches?.(WRITES), search = !e.altKey && !e.shiftKey && ((e.ctrlKey || e.metaKey) && e.key?.toLowerCase() === "k" || !writes && e.ctrlKey && !e.metaKey && e.code === "Space"); if (!search && (writes || e.defaultPrevented)) e.stopPropagation(); };
  const KEYS = ["keydown", "keyup", "keypress"]; for (const type of KEYS) host.addEventListener(type, hush);

  const CORE = made.makeCore(W, D, store, door, sample), WHOLE = made.makeWhole(W, D, address.location, { only, doors: !only, fetch: (name) => fetch(name).then(add), failed });
  CORE.core.leaves = leaves; CORE.core.home = home; if (can) CORE.core.can = can; if (home) CORE.core.start(); /* the three open the wedding when the first of them starts. Home has nothing of its own for that */
  CORE.core.ways = Object.assign(CORE.core.ways || {}, ways); /* What the venue has told them came with the page. Once something has gone through its door that page is an old one, and shut() says so. The look for news sees it too (core/net.js), but only up to 20 seconds later */
  let asked = null; const through = ([name, f]) => [name, (...a) => { const said = f(...a); asked = Promise.allSettled([asked, said]); return said; }], hears = (v) => CORE.core.venue?.set?.(v?.venue ?? null, v?.door ? Object.fromEntries(Object.entries(v.door).map(through)) : null); hears(venue);
  /* Nothing can be changed in this wedding (Core.can). The words that say why stay, and data-my-shut makes room for them. It is told here before the tools are, so they find it when they draw. A press that can't be makes the words blink once, after the tool has drawn */
  const shuts = () => { const on = CORE.core.can?.edit === false; if (on !== html.hasAttribute("data-my-shut")) { html.toggleAttribute("data-my-shut", on); return true; } }; shuts(); let blink = null;
  CORE.core.on((why) => {
    if (shuts()) Promise.resolve().then(() => tell("resize"));
    if (why.refused) Promise.resolve().then(() => { const e = body.querySelector(".said > *"); if (!e) return; refused?.(e.textContent); if (blink?.playState !== "running") blink = e.animate([{ opacity: 1 }, { opacity: .3 }, { opacity: 1 }], 360); });
  });
  const add = (t) => { if (WHOLE.tools[t.name] || shut) return; WHOLE.add(t.name, { css: "", title: t.title }, t.make(W, CORE, store, W.getSelection)); put(WHOLE.tools[t.name].sheet, t.css); };
  const seen = new MutationObserver((l) => { const has = (name) => l.some((r) => r.attributeName === name); if (has("data-tool")) changed?.(WHOLE.up); if (has("data-my-keys")) keys?.("myKeys" in html.dataset); }); seen.observe(html, { attributes: true, attributeFilter: ["data-tool", "data-my-keys"] });
  parts.forEach(add); CORE.on({ away: WHOLE.away }); WHOLE.start();

  return {
    W, D, root, WHOLE, CORE,
    get up() { return WHOLE.up; },
    /** Another tool, by the word on its row: Guests, Money or Seating. False when there is no such tool. */
    open: (label) => WHOLE.open(label),
    /** The row of the tool that is up already was pressed with the keyboard: it leads into the tool. */
    enter: () => WHOLE.enter(),
    /** The keyboard goes to the ground of the tool that is up, as it is after a press with the mouse in a page of its own. */
    focus: () => body.focus({ preventScroll: true }),
    /** One family, cost or table, open in its tool. Nothing happens when it isn't there any more. */
    show: (thing) => { const { W: w } = CORE, there = { guests: () => w.people.households.some((h) => h.id === thing.id), money: () => w.money.costs.some((c) => c.id === thing.id), seating: () => w.room.tables.some((t) => t.id === thing.id), run: () => !!CORE.door("run", thing.id) }[thing.part]?.(); if (there) WHOLE.to(thing); },
    /** What the couple's venue has told them is something else now. */
    venue: hears,
    /** The wedding has this day, and what is open can be drawn with it. Without a door that is at once. With one the project has it by now, and the look for news brings it. A promise: true when it is here, false when it still isn't after six seconds */
    day: async (iso) => {
      const here = () => CORE.W.day.day === iso; if (here()) return true; if (!door) { CORE.core.note({ ...CORE.W, day: { ...CORE.W.day, day: iso } }); CORE.core.say(""); return true; }
      const until = Date.now() + 6000; let stop = null, wait = 0; const come = new Promise((then) => { stop = CORE.core.on(() => { if (here()) then(); }); const look = () => { if (shut || here() || Date.now() > until) return then(); tell("visibilitychange"); wait = setTimeout(look, 900); }; look(); });
      await come; clearTimeout(wait); stop(); return here();
    },
    /** The app has changed the address: the tools go where it says. */
    moved: () => address.moved?.(tell),
    /** The sidebar has another width, in every frame while it folds. Told before the browser draws, and what they lay out by it is done in the same frame. */
    sidebar: () => {
      const now = side(); if (now === beside) return; beside = now;
      measure(); for (const s of sheets) if (!saysTheSame(s.turns, s.side, whole(), real.innerWidth)) write(s);
      real.clearTimeout(stands); stands = real.setTimeout(() => { if (!shut) sheets.forEach(write); }, 150);
      tellNow("resize");
    },
    /** "light" or "dark", at once. */
    look: (to) => { html.dataset.theme = to; },
    tell,
    /** What isn't saved yet goes to the server now. A promise: is all of it there, before so many milliseconds are over? */
    saved: (within) => CORE.core.net?.all?.(within) ?? Promise.resolve(true),
    /** Takes everything away again. What a tool keeps when its page is closed is kept first. A promise: whether the app's pages are old now, once nothing is on its way to the server any more (core/net.js). They are when it has kept anything they did, or when they have told the venue something. */
    shut: async () => { if (shut) return false; tell("pagehide"); const sent = CORE.core.net?.left?.(); shut = true; paper.afterprint(); seen.disconnect(); deaf(); root.removeEventListener("focusin", hold, true); delete host.focus; for (const type of KEYS) host.removeEventListener(type, hush); root.replaceChildren(); if (leaves) leaves.late = null; /* they stay with the app, and would hold on to this wedding */ const told = await asked; return (await sent) === true || !!told; },
  };
};
