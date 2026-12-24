import { useEffect, useRef, useState, type ReactNode } from "react";

const P: Record<string, string> = {
  home: "M2.5 7 8 2.5 13.5 7v6a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5zM6.5 13.5v-4h3v4", couples: "M5.5 7.5a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6M1.5 13c.3-2.4 1.8-3.6 4-3.6s3.700 1.200 4 3.600M10.700 7.500a2 2 0 1 0-.6-3.900M11.700 9.600c1.600.3 2.600 1.400 2.800 3.400",
  rooms: "M2.500 2.500h11v11h-11zM5.700 5.700h.01M10.300 5.700h.01M5.700 10.300h.01M10.300 10.300h.01", seal: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12M8 10.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5", team: "M8 8a2.700 2.700 0 1 0 0-5.400A2.700 2.700 0 0 0 8 8M2.800 13.500c.4-2.600 2.300-3.900 5.200-3.900s4.800 1.300 5.200 3.900",
  plus: "M8 3v10M3 8h10", minus: "M3 8h10", close: "M4 4l8 8M12 4l-8 8", search: "M7 11.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9M10.300 10.300l3.200 3.200", more: "M3.500 8h.01M8 8h.01M12.500 8h.01", check: "M3 8.500l3.300 3.300L13 4.800", down: "M4 6l4 4 4-4", right: "M6 4l4 4-4 4", left: "M10 4L6 8l4 4",
  undo: "M5.500 3L2.500 6l3 3M2.500 6h6.500a4 4 0 0 1 0 8H6", redo: "M10.500 3l3 3-3 3M13.500 6H7a4 4 0 0 0 0 8h3", turn: "M13 8a5 5 0 1 1-1.600-3.700M13 2.500v3h-3", copy: "M6 6h7.500v7.500H6zM3.500 10h-1V2.500H10v1", bin: "M3 4.500h10M6.500 4.500V3h3v1.500M4.500 4.500l.6 9h5.800l.6-9",
  eye: "M1.500 8S4 3.500 8 3.500 14.500 8 14.500 8 12 12.500 8 12.500 1.500 8 1.500 8M8 9.800a1.800 1.800 0 1 0 0-3.600 1.800 1.800 0 0 0 0 3.600", sun: "M8 10.700a2.700 2.700 0 1 0 0-5.400 2.700 2.700 0 0 0 0 5.400M8 1.500V3M8 13v1.500M1.500 8H3M13 8h1.500M3.400 3.400l1 1M11.600 11.600l1 1M12.600 3.400l-1 1M4.400 11.600l-1 1", link: "M6.500 9.500l3-3M7 4.500l1.300-1.300a3 3 0 0 1 4.500 4.500L11.500 9M9 11.500l-1.300 1.300a3 3 0 0 1-4.500-4.500L4.500 7",
  upload: "M8 10.500V2.500M4.800 5.500L8 2.300l3.200 3.200M2.500 10.500v3h11v-3", alert: "M8 2l6.500 11.500h-13zM8 6.500v3M8 11.500h.01", mail: "M2 3.500h12v9H2zM2 4.500l6 4.500 6-4.500", out: "M9.500 2.500h-7v11h7M6.500 8h7M11 5.300L13.700 8 11 10.700",
};
export const Icon = ({ name, size = 16 }: { name: string; size?: number }) => <svg className="icon" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={name === "more" ? 2.2 : 1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name]} /></svg>;
export const Lockup = () => <span className="lockup"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.600" fill="none" stroke="var(--mark)" strokeWidth="1.900" /><circle cx="12" cy="12" r="4.700" fill="var(--mark)" /></svg>Signal Studio</span>;
export const Avatar = ({ name, size = 32, off }: { name: string; size?: number; off?: boolean }) => <span className="avatar" data-off={off} style={{ width: size, height: size, fontSize: size < 30 ? 11 : size < 40 ? 12 : 13 }} aria-hidden="true">{off ? "" : name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>;

/** The second half of a double press never reaches what was behind a panel that has just closed. */
let pressed = { x: -99, y: -99, t: 0 }, shut = { x: -99, y: -99, t: -9999 };
if (typeof window !== "undefined") for (const k of ["pointerdown", "mousedown", "click"] as const) addEventListener(k, (e) => {
  const now = performance.now(); if (now - shut.t < 700 && (k === "pointerdown" || e.detail !== 0) && Math.hypot(e.clientX - shut.x, e.clientY - shut.y) < 16) { e.stopImmediatePropagation(); e.preventDefault(); return; }
  if (k === "pointerdown") pressed = { x: e.clientX, y: e.clientY, t: now };
}, true);
const shield = () => { if (performance.now() - pressed.t < 1000) shut = { ...pressed, t: performance.now() }; };

/** Focus moves in, Tab stays in, Escape leaves, and focus goes back where it was. */
export function useTrap(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null); const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null; const box = ref.current!;
    const all = () => [...box.querySelectorAll<HTMLElement>("button,input,select,textarea,a[href],[tabindex='0']")].filter((e) => !e.hasAttribute("disabled") && e.offsetParent);
    (box.querySelector<HTMLElement>("[data-autofocus]") ?? all()[0])?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close.current(); }
      if (e.key === "Tab") { e.stopPropagation(); const f = [...all(), ...undo()]; const a = f[0], z = f.at(-1), last = all().at(-1); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z?.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); (undo()[0] ?? a)?.focus(); } }
    };
    // A message with Undo in it sits outside the panel, and Tab still reaches it.
    const undo = () => [...document.querySelectorAll<HTMLElement>(".toast button")];
    const out = (e: KeyboardEvent) => { const t = undo(), i = t.indexOf(e.target as HTMLElement); if (i < 0) return; if (e.key === "Escape") close.current(); if (e.key !== "Tab") return; if (!e.shiftKey && i === t.length - 1) { e.preventDefault(); all()[0]?.focus(); } else if (e.shiftKey && i === 0) { e.preventDefault(); all().at(-1)?.focus(); } };
    box.addEventListener("keydown", key); document.addEventListener("keydown", out); return () => { shield(); box.removeEventListener("keydown", key); document.removeEventListener("keydown", out); (back?.isConnected && back !== document.body ? back : document.getElementById("main"))?.focus?.({ preventScroll: true }); };
  }, []);
  // When the button that was pressed goes away, stay in the panel, so Escape and Tab still work.
  useEffect(() => { if (document.activeElement === document.body) ref.current?.querySelector<HTMLElement>("button,input")?.focus({ preventScroll: true }); });
  return ref;
}
export function Dialog({ title, onClose, children, side, wide }: { title: string; onClose: () => void; children: ReactNode; side?: boolean; wide?: boolean }) {
  const ref = useTrap(onClose);
  return (
    <div className={`scrim ${side ? "scrim-side" : ""}`} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className={side ? "drawer" : "dialog"} data-wide={wide} role="dialog" aria-modal="true" aria-label={title}>
        <header className="dialog-head"><h2>{title}</h2><button className="ib" onClick={onClose} aria-label="Close"><Icon name="close" /></button></header>
        {children}
      </div>
    </div>
  );
}
export type MenuItem = { label: string; icon?: string; run: () => void; danger?: boolean; off?: string } | null;
export function Menu({ items, label, children, className = "ib" }: { items: MenuItem[]; label: string; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const list = () => [...ref.current!.querySelectorAll<HTMLButtonElement>("[role=menuitem]")]; list()[0]?.focus();
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { const l = list(), i = l.indexOf(document.activeElement as HTMLButtonElement); if (e.key === "Escape") { e.stopPropagation(); setOpen(false); ref.current?.querySelector("button")?.focus(); } if (e.key === "ArrowDown") { e.preventDefault(); l[(i + 1) % l.length]?.focus(); } if (e.key === "ArrowUp") { e.preventDefault(); l[(i - 1 + l.length) % l.length]?.focus(); } };
    addEventListener("pointerdown", away); addEventListener("keydown", key, true); return () => { removeEventListener("pointerdown", away); removeEventListener("keydown", key, true); };
  }, [open]);
  return (
    <div className="menu" ref={ref} onClick={(e) => e.stopPropagation()}>
      <button className={className} aria-haspopup="menu" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>{children}</button>
      {open ? <div className="menu-pop" role="menu">{items.map((it, i) => it ? <button key={i} role="menuitem" data-danger={it.danger} aria-disabled={!!it.off} title={it.off} onClick={() => { if (it.off) return; setOpen(false); it.run(); }}>{it.icon ? <Icon name={it.icon} /> : null}<span>{it.label}{it.off ? <small>{it.off}</small> : null}</span></button> : <hr key={i} />)}</div> : null}
    </div>
  );
}
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map((o) => <button type="button" key={o.id} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>)}</div>;
}
export const Switch = ({ on, onChange, label, note }: { on: boolean; onChange: (v: boolean) => void; label: string; note?: string }) => <button type="button" className="switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}><span><strong>{label}</strong>{note ? <small>{note}</small> : null}</span><i /></button>;
export const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };
