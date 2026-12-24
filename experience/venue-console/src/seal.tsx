import { useId, useMemo, type CSSProperties } from "react";
import { STROKE, type Mark, type SealSpec } from "./marks";

export function MarkDrawing({ mark, weight = "regular", r = 40, cx = 100, cy = 100, stroke = "#fff", boost = 1 }: { mark: Mark; weight?: SealSpec["weight"]; r?: number; cx?: number; cy?: number; stroke?: string; boost?: number }) {
  if (mark.text) return <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fill={stroke} fontSize={r * (mark.text.length > 2 ? 0.86 : 1.16)} fontWeight={weight === "fine" ? 300 : weight === "bold" ? 700 : 500} letterSpacing="-.03em">{mark.text}</text>;
  const [x, y, w, h] = mark.box ?? [8, 8, 84, 84];
  const k = (r * 2) / Math.max(Math.hypot(w!, h!) * 0.86, w!, h!);
  return (
    <g transform={`translate(${cx} ${cy}) scale(${k}) translate(${-(x! + w! / 2)} ${-(y! + h! / 2)})`} fill="none" stroke={stroke} strokeWidth={((STROKE[weight] * 0.8) / k) * boost} strokeLinecap="round" strokeLinejoin="round">
      {mark.paths.map((d, i) => <path key={i} d={d} pathLength={1} style={{ "--i": i } as CSSProperties} />)}
    </g>
  );
}

const milled = (() => { const n = 60; let d = ""; for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? 94.2 : 97.4; d += `${i ? "L" : "M"}${(100 + Math.cos(a) * r).toFixed(2)} ${(100 + Math.sin(a) * r).toFixed(2)}`; } return d + "Z"; })();

/** One seal at any size. Under 72px the lettering goes and the mark grows, as a real seal's would. */
export function Seal({ spec, size, className, flat, style }: { spec: SealSpec; size: number; className?: string; flat?: boolean; style?: CSSProperties }) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const small = size < 72;
  const name = spec.name.toUpperCase(), line = spec.line.toUpperCase();
  const fs = useMemo(() => Math.min(14.5, 232 / (Math.max(name.length, 6) * 0.82)), [name]);
  const ls = Math.min(9.4, 150 / (Math.max(line.length, 6) * 0.86));
  return (
    <svg className={`seal ${flat ? "" : "seal-lift"} ${className ?? ""}`} style={style} width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={`${spec.name} seal`}>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6a66f2" /><stop offset=".45" stopColor="#4f46e5" /><stop offset="1" stopColor="#4036c4" /></linearGradient>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3a31b4" /><stop offset="1" stopColor="#4c43dc" /></linearGradient>
        <path id={`${id}t`} d="M28 100A72 72 0 0 1 172 100" /><path id={`${id}b`} d="M19.5 100A80.5 80.5 0 0 0 180.5 100" />
      </defs>
      {spec.edge === "milled" ? <path d={milled} fill={`url(#${id}f)`} /> : <circle cx="100" cy="100" r="96" fill={`url(#${id}f)`} />}
      {spec.edge === "beaded" && !small ? <circle cx="100" cy="100" r="90.5" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2.6" strokeDasharray="0 7.108" strokeLinecap="round" /> : <circle cx="100" cy="100" r="89" fill="none" stroke="#fff" strokeOpacity={small ? 0 : 0.42} strokeWidth="1" />}
      <circle cx="100" cy="100" r={small ? 80 : 60} fill={`url(#${id}p)`} />
      <path d={small ? "M30 139A80 80 0 0 0 176 125" : "M47.5 129A60 60 0 0 0 157 119"} fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth={small ? 2.4 : 1.4} strokeLinecap="round" />
      <MarkDrawing mark={spec.mark} weight={spec.weight} r={small ? 58 : 46} boost={small ? (size < 44 ? 2.1 : 1.6) : 1} />
      {small ? null : (
        <g fill="#fff" fontWeight="600">
          <text fontSize={fs} letterSpacing={fs * 0.13}><textPath href={`#${id}t`} startOffset="50%" textAnchor="middle">{name}</textPath></text>
          {line ? <text fontSize={ls} letterSpacing={ls * 0.14} fillOpacity=".78"><textPath href={`#${id}b`} startOffset="50%" textAnchor="middle">{line}</textPath></text> : null}
        </g>
      )}
    </svg>
  );
}

export const SIGNAL_SEAL: SealSpec = { mark: { id: "amp", name: "Ampersand", paths: [], text: "&" }, weight: "regular", edge: "milled", line: "For weddings", name: "Signal Studio" };

/** The couple's plan as it reaches them: a white envelope, closed by the seal. */
export function Envelope({ names, from, spec, stamp, width = 520 }: { names: string; from: string; spec: SealSpec; stamp?: string | number; width?: number }) {
  return (
    <div className="env" style={{ maxWidth: width }}>
      <svg viewBox="0 0 520 344" aria-hidden="true">
        <rect width="520" height="344" rx="10" fill="#fff" />
        <path d="M0 336L212 160M520 336L308 160" stroke="#111" strokeOpacity=".1" />
        <path d="M0 10A10 10 0 0 1 10 0H510A10 10 0 0 1 520 10L276 182Q260 194 244 182Z" fill="#fff" />
        <path d="M2 14L244 184Q260 196 276 184L518 14" fill="none" stroke="#111" strokeOpacity=".2" />
      </svg>
      <div className="env-seal" key={stamp}><Seal spec={spec} size={132} /></div>
      <div className="env-foot"><strong style={names.length > 20 ? { fontSize: `${Math.max(2.4, 92 / names.length)}cqw` } : undefined}>{names}</strong><span>{from}</span></div>
    </div>
  );
}
