"use client";

/**
 * The app's one toast system.
 *
 * Say what just happened, then leave. A toast confirms a change whose result
 * is out of sight, or offers the one way back; if the control you pressed can
 * say it, the control says it. Ticking a task never makes one.
 *
 * Rules (file-share/moments/src.html, and toast-model.ts):
 *   - Bottom left of the work panel, 24 in, 400 wide; full width and 16 in on
 *     a phone. It climbs above the "In development" pill and any other fixed
 *     thing at the foot of the screen, so nothing covers it and it covers
 *     nothing.
 *   - Three at most (two on a phone), newest nearest the edge. The same key
 *     replaces itself in place. A failure stays until dealt with and is never
 *     pushed out.
 *   - In: rises 12 over 360. Out: falls 8 and fades over 220. The rest close
 *     the gap over 220. Reduced motion: a 220 fade, nothing moves.
 *   - Never takes focus. Ctrl Z undoes while an Undo is live (even one pushed
 *     out), Alt T reaches the newest, Esc closes it and puts focus back.
 *   - The time stops while the pointer or focus is on a toast and while the
 *     tab is hidden. Read once, politely; a failure interrupts.
 *
 * Every other toast-like layer in the app routes through here: the Tasks undo
 * strip, the first-completion line and the offline handover. Never mount a
 * second viewport.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  HOLD,
  PHONE_MAX,
  TOAST_WIDTH,
  announcement,
  kindForTone,
  maxToasts,
  overflowing,
  stackBottom,
  type Rect,
  type ToastKind,
  type ToastTone,
} from "./toast-model";
import styles from "./toast.module.css";

export type { ToastKind, ToastTone } from "./toast-model";

const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

type ToastAction =
  | {
      href: string;
      label: string;
      /** Open in a new tab, required for cross-product links. */
      external?: boolean;
    }
  | {
      /** An in-place action such as Undo or Try again. */
      onClick: () => void;
      label: string;
      /** Keep the toast after the action runs (it will replace itself). */
      keep?: boolean;
    };

export type ToastOptions = {
  body?: string;
  tone?: ToastTone;
  /** Overrides the kind the tone implies. */
  kind?: ToastKind;
  /** The same key again replaces the toast in place and restarts its time. */
  key?: string;
  /** ms; 0 = stays until dealt with. Defaults by kind. */
  duration?: number;
  action?: ToastAction;
  /** The action is an Undo: show the Ctrl Z hint and let Ctrl Z reach it. */
  undo?: boolean;
  /** Ctrl Z is already handled by the surface that made this toast. */
  undoKeyHandled?: boolean;
  /** Called when the toast's time stops (hover, focus, hidden tab) and restarts. */
  onPause?: () => void;
  onResume?: () => void;
  /** Called once when the toast leaves for any reason. */
  onLeave?: () => void;
};

type Item = {
  id: string;
  key?: string;
  kind: ToastKind;
  title: string;
  body?: string;
  action?: ToastAction;
  undo: boolean;
  undoKeyHandled: boolean;
  hold: number;
  left: number;
  sticky: boolean;
  version: number;
  onPause?: () => void;
  onResume?: () => void;
  onLeave?: () => void;
  /** Set while it falls away: its last place, so the rest can close the gap. */
  going?: { top: number; left: number; width: number };
};

type Ctx = {
  toast: (title: string, opts?: ToastOptions) => void;
  dismiss: (key: string) => void;
};

const ToastContext = createContext<Ctx | null>(null);

/** Mounts the one queue and viewport. Nested roots reuse the outer one. */
export function ToastRoot({ children }: { children: ReactNode }) {
  const parent = useContext(ToastContext);
  return parent ? <>{children}</> : <ToastProvider>{children}</ToastProvider>;
}

function useReduced() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return reduced;
}

const XI = (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <path d="M4 4l8 8M12 4l-8 8" />
  </svg>
);

const modKey = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘Z" : "Ctrl Z";

function lastPlace(node: HTMLElement | undefined, list: HTMLElement | null) {
  if (!node || !list) return { top: 0, left: 0, width: 0 };
  const r = node.getBoundingClientRect();
  const p = list.getBoundingClientRect();
  return { top: r.top - p.top, left: r.left - p.left, width: r.width };
}

function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const itemsRef = useRef<Item[]>([]);
  const ghosts = useRef<{ item: Item; until: number }[]>([]);
  const seq = useRef(0);
  const listRef = useRef<HTMLOListElement>(null);
  const nodes = useRef(new Map<string, HTMLLIElement>());
  const lastTops = useRef(new Map<string, number>());
  const back = useRef<HTMLElement | null>(null);
  const hover = useRef(false);
  const focus = useRef(false);
  const [polite, setPolite] = useState("");
  const [loud, setLoud] = useState("");
  const reduced = useReduced();

  const commit = useCallback((next: Item[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const say = useCallback((text: string, assertive: boolean) => {
    const set = assertive ? setLoud : setPolite;
    set("");
    window.setTimeout(() => set(text), 60);
  }, []);

  const remove = useCallback((id: string) => {
    commit(itemsRef.current.filter((item) => item.id !== id));
  }, [commit]);

  const leave = useCallback((id: string) => {
    const item = itemsRef.current.find((x) => x.id === id && !x.going);
    if (!item) return;
    const going = lastPlace(nodes.current.get(id), listRef.current);
    item.onLeave?.();
    commit(itemsRef.current.map((x) => (x.id === id ? { ...x, going } : x)));
  }, [commit]);

  const dismiss = useCallback((key: string) => {
    const item = itemsRef.current.find((x) => x.key === key && !x.going);
    if (item) leave(item.id);
    ghosts.current = ghosts.current.filter((g) => g.item.key !== key);
  }, [leave]);

  const toast = useCallback<Ctx["toast"]>((title, opts = {}) => {
    const kind = opts.kind ?? kindForTone(opts.tone);
    const hold = opts.duration ?? HOLD[kind];
    const sticky = hold === 0 && kind !== "busy";
    const live = itemsRef.current.filter((x) => !x.going);
    const same = opts.key ? live.find((x) => x.key === opts.key) : undefined;
    const fields = {
      kind,
      title,
      body: opts.body,
      action: opts.action,
      undo: Boolean(opts.undo),
      undoKeyHandled: Boolean(opts.undoKeyHandled),
      hold,
      left: hold,
      sticky,
      onPause: opts.onPause,
      onResume: opts.onResume,
      onLeave: opts.onLeave,
    };
    const words = announcement(title, { undo: fields.undo, act: opts.action?.label, body: opts.body });
    if (same) {
      // The same thing again: replace in place and restart its time.
      commit(itemsRef.current.map((x) => (x.id === same.id ? { ...x, ...fields, version: x.version + 1 } : x)));
      say(words, kind === "failed");
      return;
    }
    const item: Item = { id: `t${++seq.current}`, key: opts.key, version: 0, ...fields };
    let next = [...itemsRef.current, item];
    const out = overflowing(next.filter((x) => !x.going), maxToasts(window.innerWidth));
    if (out.length) {
      next = next.map((x) => {
        if (!out.includes(x)) return x;
        // An Undo pushed out of sight stays reachable by Ctrl Z for its own time.
        if (x.undo && !x.undoKeyHandled) ghosts.current.push({ item: x, until: Date.now() + x.left });
        x.onLeave?.();
        return { ...x, going: lastPlace(nodes.current.get(x.id), listRef.current) };
      });
    }
    commit(next);
    say(words, kind === "failed");
  }, [commit, say]);

  // The clock: real time, stopped while read, reached for or hidden.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (hover.current || focus.current || document.hidden) return;
      for (const item of itemsRef.current) {
        if (item.going || !item.hold) continue;
        item.left -= 100;
        if (item.left <= 0) leave(item.id);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [leave]);

  const pauseAll = useCallback((paused: boolean) => {
    for (const item of itemsRef.current) {
      if (item.going) continue;
      if (paused) item.onPause?.();
      else item.onResume?.();
    }
  }, []);

  // Keyboard: Ctrl Z undoes, Alt T reaches, Esc closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const list = listRef.current;
      const live = itemsRef.current.filter((x) => !x.going);
      const lower = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && lower === "z") {
        if (e.defaultPrevented) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest("input, textarea, [contenteditable='true'], [contenteditable='']")) return;
        const now = Date.now();
        const t = [...live].reverse().find((x) => x.undo && !x.undoKeyHandled && x.action && "onClick" in x.action)
          ?? ghosts.current.filter((g) => g.until > now).pop()?.item;
        if (t && t.action && "onClick" in t.action) {
          e.preventDefault();
          ghosts.current = ghosts.current.filter((g) => g.item.id !== t.id);
          t.action.onClick();
          if (!t.action.keep) leave(t.id);
        }
        return;
      }
      if (e.altKey && lower === "t") {
        const t = live[live.length - 1];
        const node = t ? nodes.current.get(t.id) : undefined;
        if (node && list) {
          e.preventDefault();
          if (!list.contains(document.activeElement)) back.current = document.activeElement as HTMLElement | null;
          // Reached from the keyboard: always draw the ring, whatever the last press was.
          const to = node.querySelector<HTMLElement>("button, a") ?? node;
          to.dataset.reached = "";
          to.addEventListener("blur", () => delete to.dataset.reached, { once: true });
          to.focus();
        }
        return;
      }
      if (e.key === "Escape" && list?.contains(document.activeElement)) {
        const t = live.find((x) => nodes.current.get(x.id)?.contains(document.activeElement));
        if (t) {
          e.preventDefault();
          leave(t.id);
          const to = back.current && document.contains(back.current) ? back.current : null;
          (to ?? document.querySelector<HTMLElement>("main h1, h1"))?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leave]);

  // Offline hands over: one toast as the line drops, replaced in place when it is back.
  useEffect(() => {
    const off = () =>
      toast("You’re offline. Changes you make are kept in this tab until it closes, and save when you’re back.", { kind: "offline", key: "connection" });
    const on = () => {
      const showing = itemsRef.current.some((x) => x.key === "connection" && !x.going);
      if (showing) toast("Back online. Your changes are saving.", { kind: "saved", key: "connection", duration: 3000 });
      else say("Back online.", false);
    };
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => {
      window.removeEventListener("offline", off);
      window.removeEventListener("online", on);
    };
  }, [toast, say]);

  // Place the stack: bottom left of the work panel, above anything fixed at the foot.
  const place = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const phone = vw <= PHONE_MAX;
    const panel = document.querySelector<HTMLElement>("[data-work-panel]")?.getBoundingClientRect();
    const inset = phone ? 16 : 24;
    const left = phone ? inset : (panel?.left ?? 0) + inset;
    const width = phone ? vw - inset * 2 : Math.min(TOAST_WIDTH, (panel?.width ?? vw) - inset * 2);
    const obstacles: Rect[] = [...document.querySelectorAll<HTMLElement>(".signal-devbanner, [data-signal-bottom-nav], [data-toast-avoid]")]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0);
    const bottom = stackBottom({
      viewportHeight: vh,
      panelBottom: phone ? vh : panel?.bottom ?? vh,
      inset,
      left,
      width,
      obstacles,
    });
    list.style.setProperty("--tl-left", `${left}px`);
    list.style.setProperty("--tl-width", `${width}px`);
    list.style.setProperty("--tl-bottom", `${bottom}px`);
  }, []);

  useLayoutEffect(() => {
    if (items.length) place();
  }, [items, place]);

  useEffect(() => {
    if (!items.length) return;
    window.addEventListener("resize", place);
    const ro = new ResizeObserver(place);
    document.querySelectorAll(".signal-devbanner, [data-work-panel], [data-signal-bottom-nav]").forEach((el) => ro.observe(el));
    const mo = new MutationObserver(place);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.removeEventListener("resize", place);
      ro.disconnect();
      mo.disconnect();
    };
  }, [items.length, place]);

  // The rest close the gap: FLIP from where each toast last was.
  useLayoutEffect(() => {
    const tops = new Map<string, number>();
    for (const item of items) {
      const node = nodes.current.get(item.id);
      if (!node) continue;
      const top = node.getBoundingClientRect().top;
      tops.set(item.id, top);
      if (item.going) continue;
      const was = lastTops.current.get(item.id);
      if (was === undefined || reduced) continue;
      const dy = was - top;
      if (Math.abs(dy) > 0.5) node.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 220, easing: EASE });
    }
    lastTops.current = tops;
  }, [items, reduced]);

  const ctx = useMemo<Ctx>(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={ctx}>
      <ToastBridge />
      {children}
      <ol
        ref={listRef}
        className={styles.list}
        data-toast-system=""
        aria-label="Notifications"
        onPointerEnter={() => { hover.current = true; pauseAll(true); }}
        onPointerLeave={() => { hover.current = false; if (!focus.current) pauseAll(false); }}
        onFocus={() => { focus.current = true; pauseAll(true); }}
        onBlur={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
          focus.current = false;
          if (!hover.current) pauseAll(false);
        }}
      >
        {items.map((item) => (
          <ToastItem
            key={item.id}
            item={item}
            reduced={reduced}
            register={(node) => {
              if (node) nodes.current.set(item.id, node);
              else nodes.current.delete(item.id);
            }}
            onGone={() => remove(item.id)}
            onClose={() => {
              const inside = nodes.current.get(item.id)?.contains(document.activeElement);
              leave(item.id);
              if (inside && back.current && document.contains(back.current)) back.current.focus();
            }}
            onAct={() => {
              const action = item.action;
              if (!action || !("onClick" in action)) return;
              ghosts.current = ghosts.current.filter((g) => g.item.id !== item.id);
              action.onClick();
              if (!action.keep) leave(item.id);
            }}
          />
        ))}
      </ol>
      <p className={styles.sr} aria-live="polite" data-toast-live="">{polite}</p>
      <p className={styles.sr} aria-live="assertive" data-toast-alert="">{loud}</p>
    </ToastContext.Provider>
  );
}

function ToastItem({
  item,
  reduced,
  register,
  onGone,
  onClose,
  onAct,
}: {
  item: Item;
  reduced: boolean;
  register: (node: HTMLLIElement | null) => void;
  onGone: () => void;
  onClose: () => void;
  onAct: () => void;
}) {
  const ref = useRef<HTMLLIElement | null>(null);
  const textRef = useRef<HTMLParagraphElement | null>(null);
  const first = useRef(true);
  const swipe = useRef<{ y: number; dy: number } | null>(null);
  const going = Boolean(item.going);

  // In: rises 12 over 360, or a 220 fade with reduced motion.
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduced) node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: EASE });
    else node.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: EASE });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A replacement shows only the new words rising in place.
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    const text = textRef.current;
    if (!text || reduced) return;
    text.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: EASE });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.version]);

  // Out: falls 8 and fades over 220 (a fade alone with reduced motion).
  useLayoutEffect(() => {
    const node = ref.current;
    if (!going || !node) return;
    const frames = reduced
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(8px)" }];
    const a = node.animate(frames, { duration: 220, easing: EASE, fill: "forwards" });
    a.finished.then(onGone, onGone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [going]);

  const act = item.action;
  const two = item.sticky && Boolean(act);
  const solo = !act && !item.sticky;
  const actLabel = act ? (
    <>
      {act.label}
      {item.undo ? <kbd className={styles.kbd}>{modKey()}</kbd> : null}
    </>
  ) : null;

  return (
    <li
      ref={(node) => { ref.current = node; register(node); }}
      className={styles.toast}
      data-kind={item.kind}
      data-two={two ? "" : undefined}
      data-solo={solo ? "" : undefined}
      data-going={going ? "" : undefined}
      tabIndex={-1}
      inert={going ? true : undefined}
      style={item.going ? { top: item.going.top, left: item.going.left, width: item.going.width } : undefined}
      onPointerDown={(e) => {
        if (window.innerWidth > PHONE_MAX || (e.target as HTMLElement).closest("button, a")) return;
        swipe.current = { y: e.clientY, dy: 0 };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!swipe.current) return;
        swipe.current.dy = Math.max(0, e.clientY - swipe.current.y);
        e.currentTarget.style.transform = `translateY(${swipe.current.dy}px)`;
      }}
      onPointerUp={(e) => {
        const s = swipe.current;
        swipe.current = null;
        if (!s) return;
        const node = e.currentTarget;
        node.style.transform = "";
        if (s.dy > 36) onClose();
        else if (!reduced) node.animate([{ transform: `translateY(${s.dy}px)` }, { transform: "none" }], { duration: 220, easing: EASE });
      }}
    >
      <span className={styles.tic} aria-hidden="true">
        {item.kind === "busy" ? <BusyRing /> : <span className={styles.dot} />}
      </span>
      <p className={styles.text} ref={textRef}>
        <span>{item.title}</span>
        {item.body ? <span className={styles.body}>{item.body}</span> : null}
      </p>
      {act && "href" in act ? (
        <a className={styles.act} href={act.href} target={act.external ? "_blank" : undefined} rel={act.external ? "noopener noreferrer" : undefined}>
          {actLabel}
        </a>
      ) : act ? (
        <button type="button" className={styles.act} onClick={onAct}>
          {actLabel}
        </button>
      ) : null}
      {item.sticky ? (
        <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
          {XI}
        </button>
      ) : null}
    </li>
  );
}

/** Trying again: the ring draws while it tries, and the dot is missing. */
function BusyRing() {
  const ref = useRef<SVGCircleElement>(null);
  useLayoutEffect(() => {
    const ring = ref.current;
    if (!ring) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = ring.animate([{ strokeDashoffset: 92 }, { strokeDashoffset: 40 }], {
      duration: reduced ? 1 : 2400,
      easing: "cubic-bezier(.2,.7,.3,1)",
      fill: "forwards",
    });
    return () => a.cancel();
  }, []);
  return (
    <svg className={styles.busy} viewBox="0 0 240 240" aria-hidden="true">
      <circle className={styles.busyTrack} cx="120" cy="120" r="105" />
      <circle ref={ref} className={styles.busyRing} cx="120" cy="120" r="105" pathLength={100} />
    </svg>
  );
}

export function useToast(): Ctx {
  const v = useContext(ToastContext);
  if (!v) {
    return {
      toast: (title, opts) => {
        console.warn("[toast]", title, opts);
      },
      dismiss: () => {},
    };
  }
  return v;
}

/**
 * Listen for global "tasks:toast" CustomEvents so code without a React
 * reference (server-action helpers, sync events) can push a toast.
 */
export function ToastBridge() {
  const { toast } = useToast();
  useEffect(() => {
    function onEvt(e: Event) {
      const detail = (e as CustomEvent).detail as
        | { title: string; body?: string; tone?: ToastTone; kind?: ToastKind; key?: string }
        | undefined;
      if (!detail) return;
      toast(detail.title, { body: detail.body, tone: detail.tone, kind: detail.kind, key: detail.key });
    }
    window.addEventListener("tasks:toast", onEvt);
    return () => window.removeEventListener("tasks:toast", onEvt);
  }, [toast]);
  return null;
}
