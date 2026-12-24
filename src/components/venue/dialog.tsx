import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./ui";
import { catchUp } from "./wire";

/** The second half of a double press never reaches what was behind a panel that has just closed. */
let pressed = { x: -99, y: -99, t: 0 },
  shut = { x: -99, y: -99, t: -9999 };
/** Listens while the console is on screen. */
export function listenPresses() {
  const hear = (e: PointerEvent | MouseEvent) => {
    const now = performance.now();
    const near = Math.hypot(e.clientX - shut.x, e.clientY - shut.y) < 16;
    if (now - shut.t < 700 && (e.type === "pointerdown" || e.detail !== 0) && near) {
      e.stopImmediatePropagation();
      e.preventDefault();
    } else if (e.type === "pointerdown") pressed = { x: e.clientX, y: e.clientY, t: now };
  };
  const kinds = ["pointerdown", "mousedown", "click"] as const;
  for (const k of kinds) addEventListener(k, hear, true);
  return () => {
    for (const k of kinds) removeEventListener(k, hear, true);
  };
}
const shield = () => {
  if (performance.now() - pressed.t < 1000) shut = { ...pressed, t: performance.now() };
};

/** Focus moves in, Tab stays in, Escape leaves, and focus goes back where it was. */
export function useTrap(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const box = ref.current!;
    const all = () =>
      [...box.querySelectorAll<HTMLElement>("button,input,select,textarea,a[href],[tabindex='0']")].filter(
        (e) => !e.hasAttribute("disabled") && e.offsetParent,
      );
    (box.querySelector<HTMLElement>("[data-autofocus]") ?? all()[0])?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close.current();
      }
      if (e.key === "Tab") {
        e.stopPropagation();
        const f = [...all(), ...undo()];
        const a = f[0],
          z = f.at(-1),
          last = all().at(-1);
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          (undo()[0] ?? a)?.focus();
        }
      }
    };
    // A message with Undo in it sits outside the panel, and Tab still reaches it.
    const undo = () => [...document.querySelectorAll<HTMLElement>(".toast button")];
    const out = (e: KeyboardEvent) => {
      const t = undo(),
        i = t.indexOf(e.target as HTMLElement);
      if (i < 0) return;
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab") return;
      if (!e.shiftKey && i === t.length - 1) {
        e.preventDefault();
        all()[0]?.focus();
      } else if (e.shiftKey && i === 0) {
        e.preventDefault();
        all().at(-1)?.focus();
      }
    };
    box.addEventListener("keydown", key);
    document.addEventListener("keydown", out);
    return () => {
      shield();
      // Whatever the panel was keeping still can be brought up to date.
      setTimeout(catchUp);
      box.removeEventListener("keydown", key);
      document.removeEventListener("keydown", out);
      (back?.isConnected && back !== document.body ? back : document.getElementById("main"))?.focus?.({
        preventScroll: true,
      });
    };
  }, []);
  // When the button that was pressed goes away, stay in the panel, so Escape and Tab still work.
  useEffect(() => {
    if (document.activeElement === document.body)
      ref.current?.querySelector<HTMLElement>("button,input")?.focus({ preventScroll: true });
  });
  return ref;
}
export function Dialog({
  title,
  onClose,
  children,
  side,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  side?: boolean;
  wide?: boolean;
}) {
  const ref = useTrap(onClose);
  return (
    <div
      className={`scrim ${side ? "scrim-side" : ""}`}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        className={side ? "drawer" : "dialog"}
        data-wide={wide}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="dialog-head">
          <h2>{title}</h2>
          <button className="ib" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
