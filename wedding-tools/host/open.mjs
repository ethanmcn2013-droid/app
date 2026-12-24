/* ===== the three tools in the app =====
   openTools() puts them into a box of the app's page and gives back what the app needs to know of them. It holds the shadow root, their styles, the wedding under all three (core/) and the frame that shows one of them at a time (frame/).
     host      the box. It has the size and the place of the demo's page, without its left bar and its top bar. The app draws a line around it and the demo drew its own inside, so the page may lie under that line: --wt-edge on the box says how wide it is
     made      what the build makes: { makeWhole, makeCore, frameCss }
     parts     the tools that are there already, above all the one in the address
     fetch     (name) => a promise of a tool that isn't. The frame asks for it when they press it, and before that when the page is quiet
     address   what stands for location and history, see address.mjs
     store     what stands for localStorage, see store.mjs
     door      the way to the server, or null when nothing is saved
     side      () => how wide the app's sidebar is, once it stands
     theme     "light" or "dark"
     changed   (name) => another tool is up. Told before the browser draws
     failed    (error) => a tool can't come up */
import { WRITES, makeWindow } from "./window.mjs";
import { windowWidth, withSide } from "./widths.mjs";

/* first in order: the elements that stand in for html, body and head begin as a page of their own does, whatever the app has set around them. --fade and --solid are asked for by two tools that don't have them, so nobody else's may turn up there */
const FIRST = "wt-head{display:none}wt-page{display:block;position:absolute;inset:calc(-1 * var(--wt-edge,0px))}wt-html{all:initial;display:block;--fade:initial;--solid:initial}wt-body{display:block}";
/* last in order: the window they stand in is the app's, so theirs has no edge, no bars and no room around it */
const LAST = "wt-body:focus-visible{outline:none}.app{display:block;padding:0}.panel{height:100%;border-radius:0;box-shadow:none}";

export const openTools = ({ host, made, parts, fetch, address, store, door = null, side, theme = "dark", changed, failed }) => {
  const page = host.ownerDocument, real = page.defaultView, el = (name, more = {}) => Object.assign(page.createElement(name), more), sheet = (css) => el("style", { textContent: css });
  const root = host.shadowRoot || host.attachShadow({ mode: "open" }), head = el("wt-head"), html = el("wt-html"), body = el("wt-body", { tabIndex: -1 }), first = sheet(""); let beside = side(), shut = false;
  html.setAttribute("data-my-root", ""); html.dataset.theme = theme; html.append(body); head.append(first); const ground = el("wt-page"); ground.append(html); root.replaceChildren(head, ground, sheet(LAST));
  const dress = () => { first.textContent = FIRST + windowWidth(beside) + withSide(made.frameCss, beside); }; dress();
  const { W, D, tell, shut: deaf } = makeWindow({ host, root, html, body, head, address, store, side: () => beside, real });

  /* what is typed in here is not for the app: it only sees a box, and can't tell that somebody is writing in it. The same goes for a key a tool has had. Only the app's own search opens from everywhere (Ctrl or ⌘ and K, Ctrl and the space bar).
     Heard at the box, which is after everything in it */
  const hush = (e) => { const t = e.composedPath()[0], search = (e.ctrlKey || e.metaKey) && !e.altKey && (e.key?.toLowerCase() === "k" || e.code === "Space"); if (!search && (e.defaultPrevented || t.matches?.(WRITES))) e.stopPropagation(); };
  const KEYS = ["keydown", "keyup", "keypress"]; for (const type of KEYS) host.addEventListener(type, hush);

  const CORE = made.makeCore(W, D, store, door), WHOLE = made.makeWhole(W, D, address.location, { fetch: (name) => fetch(name).then(add), failed });
  const add = (t) => { if (WHOLE.tools[t.name] || shut) return; WHOLE.add(t.name, { css: withSide(t.css, beside), title: t.title }, t.make(W, CORE, store, W.getSelection)); raw[t.name] = t.css; }, raw = {};
  const seen = new MutationObserver(() => changed?.(WHOLE.up)); seen.observe(html, { attributes: true, attributeFilter: ["data-tool"] });
  parts.forEach(add); CORE.on({ away: WHOLE.away }); WHOLE.start(CORE);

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
    show: (thing) => { const { W: w } = CORE, there = { guests: () => w.people.households.some((h) => h.id === thing.id), money: () => w.money.costs.some((c) => c.id === thing.id), seating: () => w.room.tables.some((t) => t.id === thing.id) }[thing.part]?.(); if (there) WHOLE.to(thing); },
    /** The app has changed the address: the tools go where it says. */
    moved: () => address.moved?.(tell),
    /** The sidebar was folded or opened: the same rules for another width, and everybody hears that there is more or less room. */
    sidebar: () => { const now = side(); if (now === beside) return; beside = now; dress(); for (const [name, css] of Object.entries(raw)) WHOLE.tools[name].sheet.textContent = withSide(css, beside); tell("resize"); },
    /** "light" or "dark", at once. */
    look: (to) => { html.dataset.theme = to; },
    tell,
    /** Takes everything away again. What a tool keeps when its page is closed is kept first. */
    shut: () => { if (shut) return; tell("pagehide"); shut = true; seen.disconnect(); deaf(); for (const type of KEYS) host.removeEventListener(type, hush); root.replaceChildren(); },
  };
};
