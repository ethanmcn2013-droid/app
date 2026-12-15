/**
 * The walkthrough's hand.
 *
 * It finds a control the way a person would name it, glides a cursor to it
 * along an eased arc, and dispatches the pointer events a real press makes, so
 * the tools' own handlers do the work. Nothing here reaches into a tool's
 * state. Coordinates are this document's own, so it works the same inside a
 * scaled iframe.
 *
 * On a phone-width stage there is no cursor: a press shows as a ring that
 * fades where the finger would have landed.
 */

export type TourTarget =
  | Readonly<{ role: "button" | "tab" | "link" | "menuitem" | "radio"; name: string | RegExp; within?: string }>
  | Readonly<{ tour: string }>
  /** With `text`, the first match of the selector whose text matches. */
  | Readonly<{ css: string; text?: string | RegExp }>;

export type TourDriverOptions = Readonly<{
  cursor: HTMLElement;
  /** Where the tour draws its own marks (underlines, press rings). Never inside a tool. */
  overlay: HTMLElement;
  signal: AbortSignal;
  /** True while the host has asked for a pause. The driver holds at the next safe point. */
  paused: () => boolean;
  /** Told when the driver has come to rest at a safe point, and when it moves again. */
  onHeld: (held: boolean) => void;
  /** No waits and no pointer: reduced motion, and the silent replay behind a seek. */
  instant: () => boolean;
  /** Every tour wait and pointer move takes this many times longer. The tools keep their own speeds. */
  slow: number;
  /** A phone-width stage: a press ring, no cursor. */
  phone: boolean;
  /** Fades the product's confirmation line at the foot of the screen, or lets it back in. The line is the product's; only its opacity is the tour's. */
  footFading: (fading: boolean) => void;
  /** Takes the product's confirmation line away, the way the product does when a change is reversed elsewhere. */
  dismissFoot: () => void;
}>;

/** Where in a target's box a press lands, as fractions of its width and height. The centre when not given. */
export type TourAim = Readonly<{ x: number; y: number }>;

type Point = Readonly<{ x: number; y: number }>;

const ROLE_SELECTOR: Record<string, string> = {
  button: 'button, [role="button"]',
  tab: '[role="tab"]',
  link: "a[href]",
  menuitem: '[role="menuitem"]',
  radio: '[role="radio"]',
};

/** How long the hand looks for something before the tour gives up and rests. */
const FIND_MS = 3000;
const MOVE_MIN_MS = 460;
const MOVE_MAX_MS = 720;
const REST_MS = 130;
const PRESS_MS = 80;
const UNDERLINE_MS = 380;
/** A finger's press on a phone: the ring is on screen this long, and the press lands part of the way through it. */
const RING_MS = 300;
const RING_LANDS_MS = 170;
const FADE_MS = 200;
/** Whatever the hand brings into view keeps at least this much clear of its scroller's edge. */
const EDGE_MARGIN = 32;
const CENTRE: TourAim = { x: 0.5, y: 0.5 };

const clean = (text: string): string => text.replace(/\s+/g, " ").trim();

/** aria-label when there is one, the text otherwise: enough for the tools' own controls. */
function accessibleName(node: Element): string {
  return clean(node.getAttribute("aria-label") ?? node.textContent ?? "");
}

function visible(node: HTMLElement): boolean {
  const box = node.getBoundingClientRect();
  return box.width > 0 && box.height > 0 && getComputedStyle(node).visibility !== "hidden";
}

const says = (text: string, wanted: string | RegExp): boolean =>
  typeof wanted === "string" ? text === wanted || text.startsWith(wanted) : wanted.test(text);

/** A tool that is fading out during a hand-off is still on the page; the hand never reaches for it. */
const leaving = (node: Element): boolean => node.closest("[data-tour-leaving]") !== null;

export function queryTarget(target: TourTarget): HTMLElement | null {
  if ("tour" in target) return document.querySelector<HTMLElement>(`[data-tour="${CSS.escape(target.tour)}"]`);
  if ("css" in target) {
    for (const node of document.querySelectorAll<HTMLElement>(target.css)) {
      if (leaving(node) || !visible(node)) continue;
      if (target.text === undefined || says(clean(node.textContent ?? ""), target.text)) return node;
    }
    return null;
  }
  const scope: ParentNode = target.within ? document.querySelector(target.within) ?? document : document;
  for (const node of scope.querySelectorAll<HTMLElement>(ROLE_SELECTOR[target.role]!)) {
    if (leaving(node)) continue;
    if (says(accessibleName(node), target.name) && visible(node) && !(node as HTMLButtonElement).disabled) return node;
  }
  return null;
}

const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);
/** The hand's own pace: it leaves briskly and slows a long way into the target. cubic-bezier(0.36, 0, 0.12, 1). */
function easeHand(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const x1 = 0.36, x2 = 0.12, y2 = 1;
  const curve = (a: number, b: number, u: number) => 3 * a * u * (1 - u) * (1 - u) + 3 * b * u * u * (1 - u) + u * u * u;
  let lo = 0, hi = 1, u = t;
  for (let i = 0; i < 16; i++) {
    const x = curve(x1, x2, u);
    if (Math.abs(x - t) < 0.0005) break;
    if (x < t) lo = u; else hi = u;
    u = (lo + hi) / 2;
  }
  return curve(0, y2, u);
}

class TourAborted extends Error {
  constructor() { super("wedding-tour: stopped"); this.name = "TourAborted"; }
}

export const isTourAborted = (error: unknown): boolean => error instanceof TourAborted || (error instanceof Error && error.name === "TourAborted");

/** The nearest thing that scrolls up and down around a node, or null when nothing does. */
function scrollerOf(node: HTMLElement): HTMLElement | null {
  for (let at = node.parentElement; at; at = at.parentElement) {
    if (at === document.body || at === document.documentElement) break;
    const flow = getComputedStyle(at).overflowY;
    if ((flow === "auto" || flow === "scroll") && at.scrollHeight > at.clientHeight + 1) return at;
  }
  return null;
}

type Line = { left: number; right: number; bottom: number };

/** The lines a run of text sits on: one box per line, however many text nodes it is made of. */
function linesOf(range: Range): Line[] {
  const lines: Line[] = [];
  for (const box of range.getClientRects()) {
    if (box.width < 1) continue;
    const line = lines.find((l) => Math.abs(l.bottom - box.bottom) < 4);
    if (line) { line.left = Math.min(line.left, box.left); line.right = Math.max(line.right, box.right); line.bottom = Math.max(line.bottom, box.bottom); }
    else lines.push({ left: box.left, right: box.right, bottom: box.bottom });
  }
  return lines.sort((a, b) => a.bottom - b.bottom);
}

/** The range of the first run of text inside `root` that matches, across text nodes. */
function rangeOfText(root: HTMLElement, wanted: string | RegExp | undefined): Range | null {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  const whole = nodes.map((node) => node.data).join("");
  let start = 0;
  let end = whole.length;
  if (wanted !== undefined) {
    if (typeof wanted === "string") {
      start = whole.indexOf(wanted);
      end = start + wanted.length;
    } else {
      const found = wanted.exec(whole);
      start = found ? found.index : -1;
      end = found ? found.index + found[0].length : -1;
    }
    if (start < 0) return null;
  }
  // Leading and trailing spaces are not underlined.
  while (start < end && /\s/.test(whole[start]!)) start++;
  while (end > start && /\s/.test(whole[end - 1]!)) end--;
  if (end <= start) return null;
  const range = document.createRange();
  let seen = 0;
  let begun = false;
  for (const node of nodes) {
    const next = seen + node.data.length;
    if (!begun && start < next) { range.setStart(node, start - seen); begun = true; }
    if (begun && end <= next) { range.setEnd(node, end - seen); return range; }
    seen = next;
  }
  return null;
}

type Underline = { locate: () => Range | null; range: Range | null; marks: HTMLElement[]; drawn: boolean; ground: "light" | "dark" };

/** Whether the nearest painted surface behind a node is light or dark: a white document sits on a dark page in the dark theme. */
function groundOf(node: Element): "light" | "dark" {
  for (let at: Element | null = node; at; at = at.parentElement) {
    const found = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?\)/.exec(getComputedStyle(at).backgroundColor);
    if (!found || (found[4] !== undefined && Number(found[4]) < 0.5)) continue;
    const [r, g, b] = [found[1], found[2], found[3]].map((v) => { const c = Number(v) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.4 ? "light" : "dark";
  }
  return "light";
}

export class TourDriver {
  private at: Point;
  private shown = false;
  private held = false;
  private underlines: Underline[] = [];
  private tracking = false;
  private fading = false;

  constructor(private readonly options: TourDriverOptions) {
    this.at = { x: Math.round(window.innerWidth * 0.6), y: Math.round(window.innerHeight * 0.56) };
    this.place(this.at);
    options.signal.addEventListener("abort", () => { this.clearUnderlines(); this.hidePointer(); options.footFading(false); });
  }

  get phone(): boolean { return this.options.phone; }
  get instant(): boolean { return this.options.instant(); }

  private check(): void {
    if (this.options.signal.aborted) throw new TourAborted();
  }

  /** One turn of the page: a frame while the tour is being watched, a timer when it is running silently (a frame may never come to a page that is off screen). */
  private tick(): Promise<void> {
    if (this.instant) return new Promise((resolve) => setTimeout(resolve, 0));
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      requestAnimationFrame(finish);
      setTimeout(finish, 120);
    });
  }

  /** A safe point, between one pointer action and the next: a pause holds here and nowhere else. */
  private async gate(): Promise<void> {
    this.check();
    if (!this.options.paused()) return;
    this.held = true;
    this.options.onHeld(true);
    while (this.options.paused()) {
      await new Promise((resolve) => setTimeout(resolve, 40));
      this.check();
    }
    this.held = false;
    this.options.onHeld(false);
  }

  /** Time inside one action (the rest before a press, the press itself). A pause does not stop it. */
  private async hold(ms: number): Promise<void> {
    if (this.instant) { this.check(); return; }
    const until = performance.now() + ms * this.options.slow;
    while (performance.now() < until) { await this.tick(); this.check(); }
  }

  /** Time between actions, for the picture to be read. A pause holds it; the silent replay skips it. */
  async wait(ms: number): Promise<void> {
    await this.gate();
    if (this.instant) { await this.tick(); this.check(); return; }
    let left = ms * this.options.slow;
    while (left > 0) {
      const before = performance.now();
      await this.tick();
      left -= performance.now() - before;
      // Time spent held at a pause is not time spent waiting.
      await this.gate();
      // The silent replay may begin while a wait is running: what is left of it is skipped.
      if (this.instant) return;
    }
  }

  async find(target: TourTarget, timeout = FIND_MS): Promise<HTMLElement> {
    const started = performance.now();
    for (;;) {
      this.check();
      const node = queryTarget(target);
      if (node) return node;
      if (performance.now() - started > timeout) throw new Error(`wedding-tour: nothing matches ${JSON.stringify(target, (_k, v) => (v instanceof RegExp ? String(v) : v))}`);
      await this.tick();
    }
  }

  /** Waits until something is no longer on the page: a dialog that has closed, a row that has moved. */
  async gone(target: TourTarget, timeout = FIND_MS): Promise<void> {
    const started = performance.now();
    while (queryTarget(target)) {
      this.check();
      if (performance.now() - started > timeout) throw new Error(`wedding-tour: still on the page: ${JSON.stringify(target, (_k, v) => (v instanceof RegExp ? String(v) : v))}`);
      await this.tick();
    }
  }

  /** The text of something on the page, for a beat to wait on its own result. */
  async read(target: TourTarget): Promise<string> {
    return clean((await this.find(target)).textContent ?? "");
  }

  /** Waits for a piece of the page to say something: the tools' own answer to what was just pressed. */
  async until(target: TourTarget, wanted: string | RegExp, timeout = FIND_MS): Promise<void> {
    const started = performance.now();
    for (;;) {
      this.check();
      const node = queryTarget(target);
      const text = node ? clean(node.textContent ?? "") : "";
      if (node && (typeof wanted === "string" ? text.includes(wanted) : wanted.test(text))) return;
      if (performance.now() - started > timeout) throw new Error(`wedding-tour: ${JSON.stringify(target)} never said ${String(wanted)}; it says "${text.slice(0, 80)}"`);
      await this.tick();
    }
  }

  // ── The cursor ──

  private place(point: Point): void {
    this.options.cursor.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
  }

  private pressed(down: boolean): void {
    this.options.cursor.dataset.pressed = down ? "true" : "false";
  }

  private showPointer(): void {
    if (this.shown || this.phone || this.instant) return;
    this.shown = true;
    this.options.cursor.style.opacity = "1";
  }

  /** At rest between chapters and at the end there is no cursor on the picture. */
  hidePointer(): void {
    this.shown = false;
    this.pressed(false);
    this.options.cursor.style.opacity = "0";
  }

  /** A finger's press on a phone: a ring where it landed, fading. */
  private ring(point: Point): void {
    if (!this.phone || this.instant) return;
    const mark = document.createElement("i");
    mark.dataset.tourRing = "";
    mark.style.left = `${point.x}px`;
    mark.style.top = `${point.y}px`;
    this.options.overlay.append(mark);
    const fade = mark.animate(
      [{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "scale(1)", offset: 0.3 }, { opacity: 1, transform: "scale(1)", offset: 0.62 }, { opacity: 0, transform: "scale(1.12)" }],
      { duration: RING_MS * this.options.slow, easing: "ease-out", fill: "forwards" },
    );
    fade.onfinish = fade.oncancel = () => mark.remove();
  }

  // ── Getting to a target ──

  private centre(node: HTMLElement, aim: TourAim = CENTRE): Point {
    const box = node.getBoundingClientRect();
    return { x: Math.round(box.left + box.width * aim.x), y: Math.round(box.top + box.height * aim.y) };
  }

  /** Waits for a target to stop moving: a dialog easing in, a panel sliding up. */
  private async still(node: HTMLElement): Promise<void> {
    let last = this.centre(node);
    let calm = 0;
    const started = performance.now();
    while (calm < 2 && performance.now() - started < 700) {
      await this.tick();
      this.check();
      const now = this.centre(node);
      calm = Math.abs(now.x - last.x) < 0.5 && Math.abs(now.y - last.y) < 0.5 ? calm + 1 : 0;
      last = now;
    }
  }

  /** The part of a scroller a person can see into: its own box inside the window, less anything that stays put over its edges (a dialog's foot, a sticky heading). */
  private clearOf(scroller: HTMLElement): { top: number; bottom: number } {
    const frame = scroller.getBoundingClientRect();
    let top = Math.max(frame.top, 0);
    let bottom = Math.min(frame.bottom, window.innerHeight);
    const middle = (top + bottom) / 2;
    for (const child of scroller.querySelectorAll<HTMLElement>("*")) {
      if (getComputedStyle(child).position !== "sticky") continue;
      const box = child.getBoundingClientRect();
      if (box.height < 1 || box.width < frame.width * 0.5) continue;
      // Only one that is pinned to an edge right now takes room from the view.
      if (box.top > middle && Math.abs(box.bottom - Math.min(frame.bottom, window.innerHeight)) < 2) bottom = Math.min(bottom, box.top);
      else if (box.bottom < middle && Math.abs(box.top - Math.max(frame.top, 0)) < 2) top = Math.max(top, box.bottom);
    }
    return { top, bottom };
  }

  /** How far a target's scroller has to move to bring it into view, and the scroller. Nothing when it is in view already. */
  private scrollFor(node: HTMLElement, room = EDGE_MARGIN): { scroller: HTMLElement; by: number } | null {
    const scroller = scrollerOf(node);
    if (!scroller) return null;
    const box = node.getBoundingClientRect();
    const { top, bottom } = this.clearOf(scroller);
    // Only as far as it takes: the less the page moves, the calmer the picture.
    const margin = Math.min(room, (bottom - top) * 0.3);
    let by = 0;
    if (box.height > bottom - top - 2 * margin) by = box.top - (top + margin);
    else if (box.top < top + margin) by = box.top - (top + margin);
    else if (box.bottom > bottom - margin) by = box.bottom - (bottom - margin);
    const to = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, scroller.scrollTop + by));
    by = to - scroller.scrollTop;
    return Math.abs(by) < 2 ? null : { scroller, by };
  }

  /** Brings a target inside its own scroller, eased. Never scrollIntoView: that can scroll the page that frames us. */
  private async reveal(node: HTMLElement, room = EDGE_MARGIN): Promise<void> {
    const plan = this.scrollFor(node, room);
    if (plan) await this.scrollBy(plan.scroller, plan.by);
    const scroller = scrollerOf(node);
    if (!scroller) return;
    const { top, bottom } = this.clearOf(scroller);
    const margin = Math.min(room, (bottom - top) * 0.3);
    // Something that stays put inside the scroller and was not seen coming may still be over it.
    for (let tries = 0; tries < 2; tries++) {
      const cover = this.coverOf(node, CENTRE, scroller);
      if (!cover) return;
      const now = node.getBoundingClientRect();
      const over = cover.getBoundingClientRect();
      // A foot sits in the lower half of its scroller, a sticky heading in the upper half.
      const below = (over.top + over.bottom) / 2 > (top + bottom) / 2;
      await this.scrollBy(scroller, below ? now.bottom - over.top + margin : now.top - over.bottom - margin);
    }
  }

  /**
   * Scrolls the page, eased, until a piece of it is in view with room to spare: for a beat whose subject would
   * otherwise sit at the edge of the frame.
   */
  async show(target: TourTarget, room = EDGE_MARGIN): Promise<void> {
    await this.gate();
    const node = await this.find(target);
    await this.still(node);
    await this.reveal(node, room);
  }

  /** What a press on this node would land on in its place, when something lies over its centre. */
  private coverOf(node: HTMLElement, aim: TourAim = CENTRE, within?: HTMLElement): HTMLElement | null {
    const point = this.centre(node, aim);
    const hit = document.elementFromPoint(point.x, point.y);
    if (!(hit instanceof HTMLElement) || node.contains(hit)) return null;
    let cover = hit;
    while (cover.parentElement && cover.parentElement !== within && !cover.parentElement.contains(node)) cover = cover.parentElement;
    return cover;
  }

  private async scrollBy(scroller: HTMLElement, by: number): Promise<void> {
    const from = scroller.scrollTop;
    const to = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, from + by));
    if (Math.abs(to - from) < 2) return;
    if (this.instant) { scroller.scrollTop = to; return; }
    const duration = Math.min(440, 280 + Math.abs(to - from) * 0.4) * this.options.slow;
    const started = performance.now();
    for (;;) {
      await this.tick();
      this.check();
      const t = Math.min(1, (performance.now() - started) / duration);
      scroller.scrollTop = from + (to - from) * easeInOut(t);
      if (t >= 1) return;
    }
  }

  /** Scrolls the page back to its top, so the headline is in the picture. A phone needs this; a laptop rarely does. */
  async toTop(): Promise<void> {
    await this.gate();
    const main = document.querySelector<HTMLElement>("[data-tour-layer]:not([data-tour-leaving]) main");
    if (main) await this.scrollBy(main, -main.scrollTop);
  }

  /** The element a press at this point would land on, kept inside `within` when one is given. */
  private under(point: Point, within?: HTMLElement): Element {
    const hit = document.elementFromPoint(point.x, point.y);
    if (within) return hit && within.contains(hit) ? hit : within;
    return hit ?? document.body;
  }

  private send(type: "pointerdown" | "pointermove" | "pointerup", point: Point, node: Element, held: boolean): void {
    node.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true, view: window,
      pointerId: 1, pointerType: "mouse", isPrimary: true,
      button: type === "pointermove" ? -1 : 0, buttons: held ? 1 : 0,
      clientX: point.x, clientY: point.y, screenX: point.x, screenY: point.y,
    }));
  }

  private mouse(type: "mousedown" | "mouseup" | "click", point: Point, node: Element): void {
    node.dispatchEvent(new MouseEvent(type, {
      bubbles: true, cancelable: true, composed: true, view: window, detail: 1,
      button: 0, buttons: type === "mousedown" ? 1 : 0, clientX: point.x, clientY: point.y,
    }));
  }

  /**
   * Glides along a shallow arc to wherever `to` is by the time it gets there, so a target that is still
   * settling is met and not chased. `each` runs on every frame, which is how a drag sends its moves.
   */
  private async glide(to: () => Point, each?: (point: Point) => void): Promise<void> {
    const from = this.at;
    const first = to();
    const distance = Math.hypot(first.x - from.x, first.y - from.y);
    if (this.instant || this.phone || (distance < 3 && !each)) {
      this.at = first;
      this.place(first);
      each?.(first);
      return;
    }
    this.showPointer();
    const duration = Math.min(MOVE_MAX_MS, Math.max(MOVE_MIN_MS, 380 + distance * 0.3)) * this.options.slow;
    // A control point off the straight line, so the hand travels like a wrist turning, not a ruler. It bows
    // downward on a level run and outward on a rise or a fall: the hand comes at a line of text from beside or below it, not along it.
    const bow = Math.min(46, distance * 0.14);
    const side = first.x >= from.x ? -1 : 1;
    const started = performance.now();
    for (;;) {
      await this.tick();
      this.check();
      const end = to();
      const t = Math.min(1, (performance.now() - started) / duration);
      const e = easeHand(t);
      const u = 1 - e;
      const span = Math.hypot(end.x - from.x, end.y - from.y) || 1;
      const mid = { x: (from.x + end.x) / 2 + side * ((end.y - from.y) / span) * bow, y: (from.y + end.y) / 2 - side * ((end.x - from.x) / span) * bow };
      const point = { x: u * u * from.x + 2 * u * e * mid.x + e * e * end.x, y: u * u * from.y + 2 * u * e * mid.y + e * e * end.y };
      this.at = point;
      this.place(point);
      each?.(point);
      if (t >= 1) return;
    }
  }

  private async approach(target: TourTarget, aim: TourAim = CENTRE): Promise<HTMLElement> {
    const node = await this.find(target);
    // The hand sets off at once, for where the target will be once the page has brought it into view: it
    // never chases a target across the page, or under a dialog's foot. A target that is still easing in is
    // followed: the glide ends wherever the target is by then.
    const plan = this.scrollFor(node);
    if (plan) {
      const start = plan.scroller.scrollTop;
      const scrolled = this.reveal(node);
      await this.glide(() => { const now = this.centre(node, aim); return { x: now.x, y: now.y - (plan.by - (plan.scroller.scrollTop - start)) }; });
      await scrolled;
    }
    await this.glide(() => this.centre(node, aim));
    return node;
  }

  /** Moves the cursor off what it has just changed, so the result can be read. */
  async drift(dx: number, dy: number): Promise<void> {
    if (this.phone || this.instant) return;
    const to = { x: this.at.x + dx, y: this.at.y + dy };
    await this.glide(() => to);
  }

  /** A whole press: down, up and the click the browser would follow them with. `aim` is where in the target it lands. */
  async click(target: TourTarget, aim: TourAim = CENTRE): Promise<void> {
    await this.gate();
    const node = await this.approach(target, aim);
    if (!this.phone) await this.hold(REST_MS);
    // If the page was still re-laying when the hand set off (a row opening above the target), settle and go again.
    for (let tries = 0; tries < 3 && node.isConnected && this.coverOf(node, aim); tries++) {
      await this.still(node);
      await this.reveal(node);
      await this.glide(() => this.centre(node, aim));
      await this.hold(REST_MS);
    }
    if (!node.isConnected) throw new Error(`wedding-tour: the target left the page before it was pressed: ${JSON.stringify(target, (_k, v) => (v instanceof RegExp ? String(v) : v))}`);
    const point = this.centre(node, aim);
    this.at = point;
    this.place(point);
    // A press only counts if a person could have made it: nothing may lie over the target.
    const cover = this.coverOf(node, aim);
    if (cover) throw new Error(`wedding-tour: the target is covered by <${cover.tagName.toLowerCase()} class="${String(cover.className).slice(0, 60)}">: ${JSON.stringify(target, (_k, v) => (v instanceof RegExp ? String(v) : v))} at ${point.x},${point.y} box ${JSON.stringify(node.getBoundingClientRect())}`);
    const hit = this.under(point, node);
    // A finger shows where it lands: the ring comes up, and the press goes through part of the way into it.
    this.ring(point);
    if (this.phone) await this.hold(RING_LANDS_MS);
    this.pressed(true);
    this.send("pointerdown", point, hit, true);
    this.mouse("mousedown", point, hit);
    await this.hold(PRESS_MS);
    this.pressed(false);
    this.send("pointerup", point, hit, false);
    this.mouse("mouseup", point, hit);
    this.mouse("click", point, hit);
  }

  /**
   * Picks one thing up and sets it down on another. The moves go to whatever
   * is under the pointer and bubble to `window`, where Seating's drag listens;
   * it reads its own `elementFromPoint` to decide where the drop lands.
   */
  async drag(from: TourTarget, to: TourTarget): Promise<void> {
    await this.gate();
    const source = await this.approach(from);
    const start = this.centre(source);
    await this.hold(REST_MS);
    this.pressed(true);
    this.send("pointerdown", start, this.under(start, source), true);
    await this.hold(110);
    const dropOn = await this.find(to);
    // The first move clears the pick-up slop even when the glide is instant.
    const nudge = { x: start.x + 8, y: start.y + 4 };
    this.send("pointermove", nudge, this.under(nudge), true);
    await this.tick();
    await this.glide(() => this.centre(dropOn), (point) => this.send("pointermove", point, this.under(point), true));
    const end = this.centre(dropOn);
    // The chip settles over the table before it is let go.
    await this.hold(120);
    this.send("pointermove", end, this.under(end), true);
    await this.tick();
    this.pressed(false);
    this.send("pointerup", end, this.under(end), false);
  }

  // ── The tour's own underline ──

  /**
   * Draws a line under a run of text, left to right. The line is the tour's own, laid over the page from
   * outside the tool, so nothing in the product moves for it. It follows the text if the page scrolls or
   * re-lays, hides while the text is not on the page, and stays until the tool changes.
   */
  async underline(target: TourTarget, text?: string | RegExp): Promise<void> {
    await this.gate();
    const node = await this.find(target);
    await this.still(node);
    await this.reveal(node);
    const locate = (): Range | null => {
      const root = queryTarget(target);
      return root ? rangeOfText(root, text) : null;
    };
    const range = locate();
    if (!range || linesOf(range).length === 0) throw new Error(`wedding-tour: no text to underline in ${JSON.stringify(target)}: ${String(text)}`);
    const line: Underline = { locate, range, marks: [], drawn: false, ground: groundOf(node) };
    this.underlines.push(line);
    this.layOut(line);
    if (!this.tracking) { this.tracking = true; void this.track(); }
    if (this.instant) { line.drawn = true; for (const mark of line.marks) mark.style.transform = "scaleX(1)"; return; }
    // One stroke across every line the text wraps onto, each line taking its share of the time.
    const lines = linesOf(range);
    const total = lines.reduce((sum, l) => sum + (l.right - l.left), 0) || 1;
    for (let i = 0; i < line.marks.length; i++) {
      const mark = line.marks[i]!;
      const width = lines[i] ? lines[i]!.right - lines[i]!.left : 0;
      const duration = UNDERLINE_MS * this.options.slow * (width / total);
      const started = performance.now();
      for (;;) {
        await this.tick();
        this.check();
        const t = Math.min(1, (performance.now() - started) / Math.max(1, duration));
        mark.style.transform = `scaleX(${(line.marks.length === 1 ? easeOut(t) : t).toFixed(4)})`;
        if (t >= 1) break;
      }
    }
    line.drawn = true;
  }

  private layOut(line: Underline): void {
    let range = line.range;
    if (!range || !range.startContainer.isConnected || !range.endContainer.isConnected || range.collapsed) range = line.range = line.locate();
    const lines = range ? linesOf(range) : [];
    while (line.marks.length < lines.length) {
      const mark = document.createElement("i");
      mark.dataset.tourUnderline = "";
      mark.dataset.ground = line.ground;
      mark.style.transform = line.drawn ? "scaleX(1)" : "scaleX(0)";
      this.options.overlay.append(mark);
      line.marks.push(mark);
    }
    line.marks.forEach((mark, i) => {
      const at = lines[i];
      if (!at) { mark.style.opacity = "0"; return; }
      mark.style.opacity = this.fading ? "0" : "1";
      mark.style.left = `${at.left.toFixed(1)}px`;
      mark.style.top = `${(at.bottom + 1).toFixed(1)}px`;
      mark.style.width = `${(at.right - at.left).toFixed(1)}px`;
    });
  }

  private async track(): Promise<void> {
    while (this.underlines.length && !this.options.signal.aborted) {
      await new Promise<void>((resolve) => { let done = false; const go = () => { if (!done) { done = true; resolve(); } }; requestAnimationFrame(go); setTimeout(go, 200); });
      for (const line of this.underlines) this.layOut(line);
    }
    this.tracking = false;
  }

  /** The tool is about to change: its underlines fade ahead of it. */
  fadeUnderlines(): void {
    this.fading = true;
    for (const line of this.underlines) for (const mark of line.marks) mark.style.opacity = "0";
  }

  /** An underline belongs to its beat: it fades and is gone before the next beat's subject appears. */
  async dropUnderlines(): Promise<void> {
    if (this.underlines.length === 0) return;
    this.fadeUnderlines();
    await this.hold(FADE_MS);
    this.clearUnderlines();
  }

  /** The product's confirmation line has been read: it fades and the product takes it away, before the next subject appears. */
  async clearFoot(): Promise<void> {
    if (!this.instant) {
      this.options.footFading(true);
      await this.hold(FADE_MS);
    }
    this.options.dismissFoot();
    this.options.footFading(false);
  }

  /** The tool is changing: its underlines go with it. */
  clearUnderlines(): void {
    this.fading = false;
    for (const line of this.underlines) for (const mark of line.marks) mark.remove();
    this.underlines = [];
  }
}
