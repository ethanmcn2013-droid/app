"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { laurel, pearls } from "./engrave";
import type { SealSpec } from "@/lib/venue-console/types";
import { layersOf, sizeOf } from "./marks";
import { moves } from "./wrapper";
import { light, paint, press, type Art, type Pressed } from "./press";

let ready = false;
let font: Promise<void> | null = null;
/**
 * The letters are cut from a font, so nothing is pressed until it is here. The
 * stylesheet that names it may arrive just after this module, when a load
 * finds nothing to wait for, so it is asked again for a moment.
 */
const loadFont = () =>
  (font ??= (async () => {
    for (let n = 0; n < 40; n++) {
      const faces = await Promise.all(
        ["500", "600"].map((w) => document.fonts.load(`${w} 20px "venue-seal"`, "G")),
      ).catch(() => null);
      if (!faces || faces.every((f) => f.length)) break;
      await new Promise((ok) => setTimeout(ok, 50));
    }
    ready = true;
  })());
/** Below 100px the border and words go, and the device is cut larger and paler, as an engraver would for a small ring. */
function artOf(s: SealSpec, size: number): Art {
  const hand =
    ([...(s.mark.id + (s.mark.text ?? "") + s.mark.name)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) / 997) *
    6.28;
  if (s.blank) return { layers: [], hand };
  const small = size < 56,
    mid = !small && size < 130;
  const m = s.mark,
    fit = m.fit;
  const n = m.text ? [...m.text].length : 0;
  const k = small ? 1.24 : s.border === "name" && size >= 112 ? 0.8 : s.border === "laurel" ? 0.86 : mid ? 1.08 : 1;
  return {
    hand,
    layers: m.text ? [] : layersOf(m),
    centre: fit ? [fit.x, fit.y] : undefined,
    scale: sizeOf(m) * k * (fit?.k ?? 1),
    text: m.text ? { s: m.text, size: [72, 72, 46, 32][n]! * (small ? 1.24 : k * (n === 1 ? 0.92 : 1)) } : undefined,
    ring: !small && s.border === "line" ? 46.5 : undefined,
    ringWidth: mid ? 1.1 : 0.55,
    frame: small
      ? undefined
      : s.border === "pearls"
        ? [{ d: pearls(46.5, mid ? 44 : 72, mid ? 0.95 : 0.62) }]
        : s.border === "laurel"
          ? [laurel(41)]
          : undefined,
    words: size >= 112 && s.border === "name" ? { top: s.name, foot: s.line } : undefined,
  };
}
const kept = new Map<string, Pressed>();
function pressed(spec: SealSpec, size: number, n: number, ink: number): Pressed {
  const id = `${ready}${size}${ink}${JSON.stringify(spec)}`;
  let p = kept.get(id);
  if (!p) {
    p = press(artOf(spec, size), n, ink);
    kept.set(id, p);
    if (kept.size > 24) kept.delete(kept.keys().next().value!);
  }
  return p;
}
const REST: [number, number] = [-0.5, -0.62];
/** Small seals are cut at four times their size and averaged down, since browsers shrink a canvas roughly. */
const FINE = 4;
const dots = () => Math.min(2, Math.max(1, Math.ceil(devicePixelRatio || 1)));
function shrink(a: ImageData, k: number): ImageData {
  const n = a.width / k,
    out = new ImageData(n, n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let r = 0,
        g = 0,
        b = 0,
        w = 0;
      for (let y = 0; y < k; y++)
        for (let x = 0; x < k; x++) {
          const q = ((j * k + y) * a.width + i * k + x) * 4,
            al = a.data[q + 3]!;
          r += a.data[q]! * al;
          g += a.data[q + 1]! * al;
          b += a.data[q + 2]! * al;
          w += al;
        }
      const o = (j * n + i) * 4;
      if (w) {
        out.data[o] = r / w;
        out.data[o + 1] = g / w;
        out.data[o + 2] = b / w;
        out.data[o + 3] = w / (k * k);
      }
    }
  return out;
}
/** The raised work catches a little more light as the seal gets smaller, on one smooth scale, so it always looks like the same wax. */
const inkOf = (size: number) => 0.04 + 0.4 * Math.max(0, Math.min(1, (300 - size) / 264)) ** 2.2;
const pixels = (size: number) =>
  size <= 200
    ? size * FINE * dots()
    : Math.min(660, Math.round(size * Math.max(1.5, Math.min(2, devicePixelRatio || 1))));
/** Seals at rest, already lit. A new one waits its turn, so a page of them never holds up the page. */
const stills = new Map<string, ImageData>();
const waiting: (() => void)[] = [];
let turn = 0;
const idOf = (key: string, size: number) => `${ready}${size}${key}`;
function still1(spec: SealSpec, key: string, size: number): ImageData {
  const id = idOf(key, size);
  let d = stills.get(id);
  if (!d) {
    d = light(pressed(spec, size, pixels(size), inkOf(size)), REST);
    if (size <= 200) d = shrink(d, FINE);
    stills.set(id, d);
    if (stills.size > 60) stills.delete(stills.keys().next().value!);
  }
  return d;
}
const next = () => {
  turn = 0;
  const t = performance.now();
  do waiting.shift()?.();
  while (waiting.length && performance.now() - t < 6);
  if (waiting.length) turn = window.setTimeout(next);
};
const later = (f: () => void) => {
  waiting.push(f);
  if (!turn) turn = window.setTimeout(next);
  return () => {
    const i = waiting.indexOf(f);
    if (i >= 0) waiting.splice(i, 1);
  };
};
/** Work done ahead of time, one piece at a time, and only when nobody has touched anything for a while. */
const ahead: (() => void)[] = [];
let touched = 0,
  idling = 0;
if (typeof window !== "undefined")
  for (const e of ["pointerdown", "pointermove", "keydown", "wheel", "touchmove"])
    addEventListener(
      e,
      () => {
        touched = performance.now();
      },
      { passive: true, capture: true },
    );
const idle = () => {
  if (performance.now() - touched > 900) ahead.shift()?.();
  idling = ahead.length ? window.setTimeout(idle, performance.now() - touched > 900 ? 40 : 500) : 0;
};
export const whenIdle = (f: () => void) => {
  ahead.push(f);
  idling ||= window.setTimeout(idle, 40);
};
export const warm = (spec: SealSpec, size: number) => {
  void loadFont().then(() =>
    whenIdle(() => {
      still1(spec, JSON.stringify(spec), size);
    }),
  );
};

/** One seal at any size. `lamp` lets the light follow the pointer; a new `pass` sends it across once. */
export function Seal({
  spec,
  size,
  className,
  lamp,
  pass,
  style,
  carry,
}: {
  spec: SealSpec;
  size: number;
  carry?: string;
  className?: string;
  lamp?: boolean;
  pass?: string | number;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [, wake] = useState(0);
  const ink = inkOf(size);
  const n = pixels(size);
  const drawn = useRef(false);
  const at = useRef(REST);
  const first = useRef(true);
  useEffect(() => {
    if (!ready) void loadFont().then(() => wake(1));
  }, []);
  const key = JSON.stringify(spec);
  const draw = () => {
    const c = ref.current;
    if (!c) return;
    let d = light(pressed(spec, size, n, ink), at.current);
    if (size <= 200) d = shrink(d, FINE);
    if (c.width !== d.width) c.width = c.height = d.width;
    c.getContext("2d")!.putImageData(d, 0, 0);
  };
  useLayoutEffect(() => {
    const put = () => {
      const c = ref.current;
      if (!c) return;
      const d = still1(spec, key, size);
      if (c.width !== d.width) c.width = c.height = d.width;
      c.getContext("2d")!.putImageData(d, 0, 0);
      c.style.opacity = "";
      drawn.current = true;
    };
    if (stills.has(idOf(key, size)) || drawn.current) {
      put();
      return;
    }
    ref.current!.style.opacity = "0";
    return later(put);
    // `key` is the whole of `spec`, and `ready` changes only when the font wakes every seal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, size, ready]);
  useEffect(() => {
    if (first.current || pass === undefined || !moves()) {
      first.current = false;
      return;
    }
    let f = 0;
    const t0 = performance.now();
    const go = (t: number) => {
      const u = Math.min(1, (t - t0) / 900),
        e = 1 - (1 - u) ** 3;
      at.current = [1.5 + (REST[0] - 1.5) * e, -0.25 + (REST[1] + 0.25) * e];
      draw();
      if (u < 1) f = requestAnimationFrame(go);
    };
    f = requestAnimationFrame(go);
    return () => {
      cancelAnimationFrame(f);
      at.current = REST;
    };
    // The light passes when it is stamped, and not when it is only drawn again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pass]);
  useEffect(() => {
    if (!lamp || !moves()) return;
    let f = 0,
      to = REST;
    const step = () => {
      const [x, y] = at.current;
      const nx = x + (to[0] - x) * 0.14,
        ny = y + (to[1] - y) * 0.14;
      at.current = [nx, ny];
      draw();
      f = Math.hypot(to[0] - nx, to[1] - ny) > 0.004 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent) => {
      const b = ref.current!.getBoundingClientRect();
      const x = (e.clientX - b.x - b.width / 2) / b.width,
        y = (e.clientY - b.y - b.height / 2) / b.height;
      to = Math.hypot(x, y) < 1.1 ? [Math.max(-1, Math.min(1, x * 1.7)), Math.max(-1, Math.min(1, y * 1.7))] : REST;
      if (!f && Math.hypot(to[0] - at.current[0], to[1] - at.current[1]) > 0.01) f = requestAnimationFrame(step);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      removeEventListener("pointermove", move);
      cancelAnimationFrame(f);
    };
    // `draw` reads the seal it is given now, and `key` is that seal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lamp, key, n]);
  return (
    <canvas
      ref={ref}
      data-carry={carry}
      className={`seal ${size >= 100 ? "seal-lift" : ""} ${className ?? ""}`}
      style={{ width: size, height: size, ...style }}
      role="img"
      aria-label={`${spec.name} seal`}
    />
  );
}

/**
 * The couple's plan as it reaches them. Open, their card stands out of an
 * indigo lining; sealed, the card goes in, the flap comes over and the wax lands.
 */
export function Envelope({
  names,
  date,
  from,
  spec,
  open,
  stamp,
  width = 520,
}: {
  names: string;
  date?: string;
  from: string;
  spec: SealSpec;
  open?: boolean;
  stamp?: string | number;
  width?: number;
}) {
  const fit = names.length > 20 ? { fontSize: `${Math.max(2.4, 92 / names.length)}cqw` } : undefined;
  const seal = Math.round(width * 0.27);
  return (
    <div className="env" data-open={open || undefined} style={{ maxWidth: width }}>
      <div className="env-back" />
      <div className="env-card" aria-hidden={!open} data-blank={names === "Their names" || undefined}>
        <strong style={names.length > 18 ? { fontSize: `${Math.max(3, 96 / names.length)}cqw` } : undefined}>
          {names}
        </strong>
        {date ? <span>{date}</span> : null}
      </div>
      <svg className="env-pocket" viewBox="0 0 520 344" aria-hidden="true">
        <path d="M0 0L236 178Q260 195 284 178L520 0V334A10 10 0 0 1 510 344H10A10 10 0 0 1 0 334Z" fill="#fff" />
        <path d="M3 340L222 168M517 340L298 168" stroke="#111" strokeOpacity=".09" />
        <path d="M0 0L236 178Q260 195 284 178L520 0" fill="none" stroke="#111" strokeOpacity=".12" />
      </svg>
      <div className="env-flap" aria-hidden="true">
        <svg viewBox="0 0 520 200">
          <path d="M0 0H520L284 182Q260 199 236 182Z" fill="#fff" />
          <path d="M0 0L236 182Q260 199 284 182L520 0" fill="none" stroke="#111" strokeOpacity=".22" />
        </svg>
        <svg viewBox="0 0 520 200">
          <path d="M0 0H520L284 182Q260 199 236 182Z" fill="#fff" />
          <path d="M20 0H500L281 169Q260 185 239 169Z" fill="#4f46e5" />
        </svg>
      </div>
      {open ? null : (
        <div className="env-seal" key={stamp} style={{ width: `${(seal / width) * 100}%` }}>
          <Seal
            spec={{ ...spec, blank: true }}
            size={seal}
            className="env-wax"
            style={{ width: "100%", height: "auto" }}
          />
          <Seal
            spec={spec}
            size={seal}
            className="env-relief"
            carry="seal"
            pass={stamp}
            style={{ width: "100%", height: "auto" }}
          />
        </div>
      )}
      <div className="env-foot">
        <strong style={fit}>{names}</strong>
        <span>{from}</span>
      </div>
    </div>
  );
}

/** The same seal in one flat ink, for paper. */
export function Printed({ spec, size }: { spec: SealSpec; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [, wake] = useState(0);
  const key = JSON.stringify(spec);
  useEffect(() => {
    if (!ready) void loadFont().then(() => wake(1));
  }, []);
  useEffect(() => {
    const c = ref.current!;
    const n = size * dots() * FINE;
    const big = document.createElement("canvas");
    big.width = big.height = n;
    const x = big.getContext("2d", { willReadFrequently: true })!;
    const a = artOf(spec, Math.max(60, size));
    x.translate(n * 0.03, n * 0.03);
    paint(x, { ...a, ring: a.ring ?? (a.frame || a.words ? undefined : 46.5), ringWidth: 1.2 }, n * 0.94, "#1a1a1a");
    const d = shrink(x.getImageData(0, 0, n, n), FINE);
    c.width = c.height = d.width;
    c.getContext("2d")!.putImageData(d, 0, 0);
    // As above: `key` is the whole of `spec`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, size, ready]);
  return (
    <canvas ref={ref} style={{ width: size, height: size }} role="img" aria-label={`${spec.name} seal, printed`} />
  );
}
