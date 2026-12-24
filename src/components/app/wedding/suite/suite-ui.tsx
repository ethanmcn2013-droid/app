"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Dialog } from "@/components/primitives/dialog";
import { ShellIcon } from "@/components/shell/shell-icons";
import { useWeddingUrl } from "@/components/app/use-wedding-url";
import { SETTINGS_APP_PATH } from "@/lib/product-urls";
import { coupleTitle } from "@/lib/wedding/couple";
import { daysBetween, type PartnerId } from "@/lib/wedding/suite-demo";
import { useWedding } from "./wedding-context";
import ui from "./suite.module.css";

/**
 * Shared pieces for the wedding tools (design pass, 14 Dec 2026). Guests,
 * Money and Seating all open with the same header: the tool's name, one
 * headline that answers its question, and the basis of that number.
 */

/**
 * Where the tools are running. In the app every side effect is real. The
 * landing-page walkthrough mounts the same tools with `sideEffects: false`,
 * so nothing there writes to a visitor's clipboard or opens their mail app.
 */
export type SuiteEnv = Readonly<{ sideEffects: boolean }>;
const SuiteEnvContext = createContext<SuiteEnv>({ sideEffects: true });
export const SuiteEnvProvider = SuiteEnvContext.Provider;
export const useSuiteEnv = (): SuiteEnv => useContext(SuiteEnvContext);

/** `onClick` for a link that leaves the page (mailto:, tel:). It does nothing in the app. */
export function useOutboundLink(): (event: MouseEvent<HTMLAnchorElement>) => void {
  const { sideEffects } = useSuiteEnv();
  return useCallback((event) => { if (!sideEffects) event.preventDefault(); }, [sideEffects]);
}

export function SuitePage({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <main id="app-main-content" tabIndex={-1} className={`${ui.page} thin-scroll`}>
      <div className={wide ? `${ui.inner} ${ui.innerWide}` : ui.inner}>{children}</div>
      <SuiteConfirm />
    </main>
  );
}

/** "79 days to go", "Tomorrow", "Today", or nothing once it has passed or has no date. */
export function countdownLabel(weddingDate: string | null, today: string): string | null {
  if (!weddingDate) return null;
  const days = daysBetween(today, weddingDate);
  if (days < 0) return null;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `${days} days to go`;
}

export function SuiteHead({
  title, projectName, weddingDate, today, headline, basis, actions, sample,
}: {
  title: string;
  projectName: string;
  weddingDate: string | null;
  today: string;
  /** The one line that answers the tool's question. */
  headline: ReactNode;
  /** What the headline is out of, as short parts joined by a middot. */
  basis?: readonly ReactNode[];
  actions?: ReactNode;
  sample?: boolean;
}) {
  const countdown = countdownLabel(weddingDate, today);
  return (
    <header className={ui.head}>
      <div className={ui.headText}>
        <div className={ui.titleRow}>
          <h1 className={ui.title}>{title}</h1>
          <span className={ui.scope}><i aria-hidden="true" />{projectName}</span>
          {countdown ? <span className={ui.countdown}>{countdown}</span> : null}
          {sample ? <span className={ui.sample} title="Changes show here but aren't saved.">Sample wedding</span> : null}
        </div>
        <p className={ui.headline} aria-live="polite">{headline}</p>
        {basis?.length ? <p className={ui.basis}>{basis.map((part, i) => <span key={i}>{part}</span>)}</p> : null}
      </div>
      {actions ? <div className={ui.headActions}>{actions}</div> : null}
    </header>
  );
}

export type SuiteTab<T extends string> = Readonly<{ id: T; label: string; count?: number | null }>;

/** Underlined tabs with arrow-key movement. The panel is `#${idBase}-panel`. */
export function SuiteTabs<T extends string>({
  tabs, value, onChange, label, idBase,
}: {
  tabs: readonly SuiteTab<T>[];
  value: T;
  onChange: (next: T) => void;
  label: string;
  idBase: string;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((tab) => tab.id === value);
    const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const next = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs.at(-1) : move ? tabs[(index + move + tabs.length) % tabs.length] : undefined;
    if (!next) return;
    event.preventDefault();
    onChange(next.id);
    refs.current[next.id]?.focus();
  };
  return (
    <div className={ui.tabs} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          ref={(node) => { refs.current[tab.id] = node; }}
          type="button"
          role="tab"
          id={`${idBase}-tab-${tab.id}`}
          aria-selected={tab.id === value}
          aria-controls={`${idBase}-panel`}
          tabIndex={tab.id === value ? 0 : -1}
          className={ui.tab}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          {tab.count ? <span className={ui.tabCount}>{tab.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({ idBase, tab, children }: { idBase: string; tab: string; children: ReactNode }) {
  return <div role="tabpanel" id={`${idBase}-panel`} aria-labelledby={`${idBase}-tab-${tab}`}>{children}</div>;
}

export type ReplyTone = "yes" | "wait" | "no" | "new";
const PILL_TONE: Record<ReplyTone, string> = { yes: ui.pillYes!, wait: ui.pillWait!, no: ui.pillNo!, new: ui.pillNew! };

/** A status as one word and one shape, so it never rests on colour alone. */
export function Pill({ tone, children }: { tone: ReplyTone; children: ReactNode }) {
  return <span className={`${ui.pill} ${PILL_TONE[tone]}`}><i aria-hidden="true" />{children}</span>;
}

export function PartnerAvatar({ partner }: { partner: PartnerId }) {
  const { PARTNERS } = useWedding();
  const person = PARTNERS[partner];
  return <span className={ui.avatar} data-partner={person?.slot ?? "one"} aria-hidden="true">{person?.initial ?? "?"}</span>;
}

/** A side panel that opens beside the list, or as a bottom sheet when narrow. */
export function SidePanel({
  title, sub, onClose, children,
}: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode }) {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Opening a panel moves focus to its heading, so the keyboard continues inside it.
  useEffect(() => { titleRef.current?.focus({ preventScroll: true }); }, []);
  return (
    <aside
      className={ui.panel}
      aria-labelledby={titleId}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}
    >
      <div className={ui.panelHead}>
        <div>
          <h2 id={titleId} ref={titleRef} tabIndex={-1} className={ui.panelTitle}>{title}</h2>
          {sub ? <p className={ui.panelSub}>{sub}</p> : null}
        </div>
        <button type="button" className={ui.iconBtn} onClick={onClose} aria-label="Close">
          <ShellIcon.close />
        </button>
      </div>
      <div className={ui.panelBody}>{children}</div>
    </aside>
  );
}

// ── One confirmation at a time ───────────────────────────────────────────
// The wedding tools confirm every change in one calm line at the foot of the
// screen. A newer change replaces the line, so nothing stacks over the list
// or the room, and Undo is a full-size button.

type Confirmation = { id: number; message: string; body?: string; undo?: () => void; duration: number };

let confirmation: Confirmation | null = null;
let confirmationSeq = 0;
const confirmationListeners = new Set<() => void>();

function showConfirmation(next: Omit<Confirmation, "id"> | null) {
  confirmation = next ? { ...next, id: ++confirmationSeq } : null;
  confirmationListeners.forEach((listener) => listener());
}

/** Removes the confirmation line, for when the change it describes was reversed somewhere else. */
export function showProblem(message: string) {
  showConfirmation({ message, duration: 9000 });
}

export function clearConfirmation() {
  showConfirmation(null);
}

function subscribeConfirmation(listener: () => void) {
  confirmationListeners.add(listener);
  return () => { confirmationListeners.delete(listener); };
}

/**
 * Every change saves at once and can be undone. `done("Lynch household
 * seated at Hazel", undo)` shows the confirmation with an Undo button.
 */
export function useUndo(): (message: string, undo?: () => void, body?: string, duration?: number) => void {
  return useCallback((message, undo, body, duration = 7000) => showConfirmation({ message, body, undo, duration }), []);
}

/** Copies text and confirms it; falls back to a plain confirmation where the clipboard is unavailable. */
export function useCopy(): (text: string, confirmation: string) => void {
  const { sideEffects } = useSuiteEnv();
  return useCallback((text, message) => {
    const finish = () => showConfirmation({ message, duration: 3500 });
    if (sideEffects && typeof navigator !== "undefined" && navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(finish, finish);
    else finish();
  }, [sideEffects]);
}

function SuiteConfirm() {
  const current = useSyncExternalStore(subscribeConfirmation, () => confirmation, () => null);
  // True only in the browser, so the portal never runs on the server.
  const mounted = useSyncExternalStore(subscribeConfirmation, () => true, () => false);
  // Which line the pointer or focus is resting on. Keyed by line, so a new line always starts its own timer.
  const [heldId, setHeldId] = useState<number | null>(null);
  const held = current !== null && heldId === current.id;
  useEffect(() => () => showConfirmation(null), []);
  useEffect(() => {
    if (!current) return;
    // Resting the pointer or focus on the line holds it, but never for more than ten seconds.
    const timer = setTimeout(() => { if (confirmation?.id === current.id) showConfirmation(null); }, held ? 10000 : current.duration);
    return () => clearTimeout(timer);
  }, [current, held]);
  if (!mounted) return null;
  return createPortal(
    <div className={ui.confirmWrap} role="status" aria-live="polite">
      {current ? (
        <div
          key={current.id}
          className={ui.confirm}
          onPointerEnter={() => setHeldId(current.id)}
          onPointerLeave={() => setHeldId(null)}
          onFocus={() => setHeldId(current.id)}
          onBlur={() => setHeldId(null)}
        >
          <span className={ui.confirmTick} aria-hidden="true"><ShellIcon.checkCircle size={16} /></span>
          <p className={ui.confirmText}>
            <strong>{current.message}</strong>
            {current.body ? <span>{current.body}</span> : null}
          </p>
          {current.undo ? (
            <button type="button" className={ui.confirmUndo} onClick={() => { const undo = current.undo!; showConfirmation(null); undo(); }}>Undo</button>
          ) : null}
        </div>
      ) : null}
    </div>,
    document.body,
  );
}

/**
 * The one dialog all three tools use: the same heading, sub-line and Close,
 * centred on a laptop and a sheet from the foot of the screen on a phone.
 * `onBack` adds a back arrow for a second step inside the same dialog.
 */
export function SuiteDialog({
  open, onClose, title, sub, onBack, width = 520, children, footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  sub?: ReactNode;
  onBack?: () => void;
  width?: number;
  children: ReactNode;
  /** Stays in view under the scrolling body: the place for the one main button. */
  footer?: ReactNode;
}) {
  const titleId = useId();
  // A dialog starts with a clear foot of the screen: an older confirmation never sits over it.
  useEffect(() => { if (open) showConfirmation(null); }, [open]);
  return (
    <Dialog open={open} onClose={onClose} labelledBy={titleId} width={width}>
      <div className={ui.dialog}>
        <div className={ui.dialogHead}>
          {onBack ? (
            <button type="button" className={ui.iconBtn} onClick={onBack} aria-label="Back"><ShellIcon.chevronLeft /></button>
          ) : null}
          <div className={ui.dialogHeadText}>
            <h2 id={titleId} className={ui.panelTitle}>{title}</h2>
            {sub ? <p className={ui.panelSub}>{sub}</p> : null}
          </div>
          <button type="button" className={ui.iconBtn} onClick={onClose} aria-label="Close"><ShellIcon.close /></button>
        </div>
        <div className={ui.dialogBody}>{children}</div>
        {footer ? <div className={ui.dialogFoot}>{footer}</div> : null}
      </div>
    </Dialog>
  );
}

/** The couple as a heading: "Aoife & Conor", or what they call their wedding. */
export function CoupleNames({ joiner = <i>&amp;</i> }: { joiner?: ReactNode }) {
  const { couple } = useWedding();
  return couple.names ? <>{couple.names[0]} {joiner} {couple.names[1]}</> : <>{coupleTitle(couple)}</>;
}

/**
 * Beside a preview that names the couple, while the wedding's name doesn't give
 * both: where the words come from, and the one place to change them.
 */
export function NamesHint({ className }: { className: string }) {
  const { couple, projectId } = useWedding();
  const to = useWeddingUrl();
  if (couple.names || !projectId) return null;
  return (
    <p className={className} data-names-hint>
      {couple.called ? "Guests see your wedding’s name here. To show both of yours, call it something like “Aoife & Conor”." : `Your wedding has no name yet, so guests see “${coupleTitle(couple)}” here.`}{" "}
      <Link className={ui.linkBtn} href={to(SETTINGS_APP_PATH)}>{couple.called ? "Change it" : "Name it"} in Settings</Link>
    </p>
  );
}

/* Every document the couple sends is dressed like their stationery: white card with a spray of olive leaves and pale
   roses in a corner. The spray is drawn here, from four stems that leave the corner, so it stays sharp at any size and in print. */
const SPRIG_STEMS = [
  { angle: 93, length: 214, bend: 12, leaves: 9, size: 1 },
  { angle: 109, length: 150, bend: -9, leaves: 7, size: 1.1 },
  { angle: 128, length: 104, bend: 6, leaves: 5, size: 1.25 },
  { angle: 146, length: 112, bend: -6, leaves: 5, size: 1.25 },
  { angle: 162, length: 156, bend: 10, leaves: 7, size: 1.1 },
  { angle: 177, length: 206, bend: -11, leaves: 9, size: 1 },
] as const;
const SPRIG_TONES = ["#6f7a55", "#93a07e", "#b4bfa2", "#586243", "#a3ae8d", "#8a9a8f"] as const;
const LEAF = "M0 0C5-11 19-12 27 0C19 12 5 11 0 0Z";
/* Two pale roses sit where the stems meet: a round of overlapping petals, each a shade apart, around a small furl. */
const SPRIG_ROSES = [
  { x: 176, y: 58, r: 31, turn: 12 },
  { x: 124, y: 30, r: 22, turn: 70 },
  { x: 213, y: 112, r: 17, turn: 140 },
] as const;
const PETAL_TONES = ["#dfe4d6", "#eef1e8", "#d3dac9", "#e7ebdf", "#c9d1be"] as const;

export function PaperSprig({ corner, small = false }: { corner: "top" | "foot"; small?: boolean }) {
  const size = 240;
  const origin = { x: size - 22, y: 22 };
  const rad = (deg: number): number => (deg * Math.PI) / 180;
  const round = (n: number): number => Math.round(n * 10) / 10;
  return (
    <svg className={ui.sprig} data-sprig data-corner={corner} data-small={small ? "" : undefined} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" focusable="false">
      {SPRIG_STEMS.map((stem, i) => {
        const dir = { x: Math.cos(rad(stem.angle)), y: Math.sin(rad(stem.angle)) };
        const normal = { x: -dir.y, y: dir.x };
        const at = (t: number) => {
          const sway = Math.sin(Math.PI * t) * stem.bend;
          return { x: origin.x + dir.x * stem.length * t + normal.x * sway, y: origin.y + dir.y * stem.length * t + normal.y * sway };
        };
        const mid = at(0.5);
        const tip = at(1);
        // A quadratic through the swayed midpoint: its control point sits twice as far out as the sway.
        const control = { x: 2 * mid.x - (origin.x + tip.x) / 2, y: 2 * mid.y - (origin.y + tip.y) / 2 };
        return (
          <g key={stem.angle}>
            <path d={`M${origin.x} ${origin.y}Q${round(control.x)} ${round(control.y)} ${round(tip.x)} ${round(tip.y)}`} fill="none" stroke="#6f7a55" strokeWidth="1.2" strokeLinecap="round" />
            {Array.from({ length: stem.leaves }, (_, n) => {
              const t = 0.2 + (n / (stem.leaves - 1)) * 0.8;
              const last = n === stem.leaves - 1;
              const point = at(t);
              const side = n % 2 === 0 ? 1 : -1;
              const turn = stem.angle + (last ? 0 : side * (56 - t * 16));
              const scale = round((1.55 - t * 0.75) * stem.size);
              return (
                <path
                  key={n}
                  d={LEAF}
                  transform={`translate(${round(point.x)} ${round(point.y)}) rotate(${round(turn)}) scale(${scale})`}
                  fill={SPRIG_TONES[(n + i * 2) % SPRIG_TONES.length]}
                  opacity={0.9}
                />
              );
            })}
          </g>
        );
      })}
      {SPRIG_ROSES.map((rose) => (
        <g key={rose.x} transform={`translate(${rose.x} ${rose.y}) rotate(${rose.turn})`}>
          <circle r={rose.r} fill="#e3e8db" />
          {[1, 0.74, 0.5].map((ring, k) =>
            Array.from({ length: 5 }, (_, n) => {
              const a = rad(n * 72 + k * 36);
              const reach = rose.r * ring * 0.42;
              return (
                <circle
                  key={`${k}-${n}`}
                  cx={round(Math.cos(a) * reach)}
                  cy={round(Math.sin(a) * reach)}
                  r={round(rose.r * ring * 0.62)}
                  fill={PETAL_TONES[(n + k * 2) % PETAL_TONES.length]}
                  stroke="#b9c2ac"
                  strokeWidth="0.6"
                />
              );
            }),
          )}
          <path d={`M${round(-rose.r * 0.16)} 0A${round(rose.r * 0.16)} ${round(rose.r * 0.16)} 0 1 1 ${round(rose.r * 0.1)} ${round(rose.r * 0.14)}`} fill="none" stroke="#a9b39b" strokeWidth="0.9" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}
