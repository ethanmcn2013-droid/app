import { boxOf, ITEM_LABEL, type Plan, type Tight } from "@/lib/venue-console/room";
import { plural } from "./dates";
import { U } from "./plan";

/** What is wrong with a room, in words, worst first. */
export const troubles = (tight: Tight[], plan: Plan): string[] => {
  const of = (id: string) => {
    const i = plan.items.find((x) => x.id === id),
      n = plan.tables.find((x) => x.id === id);
    return i ? `The ${ITEM_LABEL[i.kind].toLowerCase()}` : n ? (n.name ?? `Table ${n.no}`) : "Something";
  };
  const does: Record<string, string> = {
    "Blocks the door": "blocks a door",
    "Through the wall": "goes through the wall",
    "Too near a pillar": "is too near a pillar",
    "Too near the fire": "is too near the fire",
  };
  const near = tight.filter((t) => !t.says && t.metres > 0).length;
  const low = (w: string) => (w.startsWith("The ") ? `the${w.slice(3)}` : w);
  return [
    ...new Set([
      ...tight.filter((t) => !t.says && t.metres <= 0).map((t) => `${of(t.a)} and ${low(of(t.b))} overlap.`),
      ...tight.filter((t) => t.says).map((t) => `${of(t.a)} ${does[t.says!]}.`),
      ...(near ? [`${plural(near, "tight spot")} between tables.`] : []),
    ]),
  ];
};
export const Marks = ({ tight, plan }: { tight: Tight[]; plan: Plan }) => (
  <>
    {tight.slice(0, 8).map((q) => {
      const t = t2edge(q, plan);
      const mx = ((t.from[0] + t.to[0]) / 2) * U,
        my = ((t.from[1] + t.to[1]) / 2) * U,
        w = t.says ? t.says.length * 7.4 + 14 : t.metres <= 0 ? 70 : 54;
      return (
        <g key={t.a + t.b} className="tight-spot">
          <path d={`M${t.from[0] * U} ${t.from[1] * U}L${t.to[0] * U} ${t.to[1] * U}`} />
          <rect x={mx - w / 2} y={my - 12} width={w} height="24" rx="12" />
          <text x={mx} y={my} textAnchor="middle" dominantBaseline="central" fontSize="13">
            {t.says ?? (t.metres <= 0 ? "Overlap" : `${(Math.floor(t.metres * 10) / 10).toFixed(1)} m`)}
          </text>
        </g>
      );
    })}
  </>
);
/** Draw a tight spot from edge to edge, so the line never crosses a table's name. */
const t2edge = (t: Tight, plan: Plan): Tight => {
  const half = (id: string) => {
    const a = plan.tables.find((x) => x.id === id),
      i = plan.items.find((x) => x.id === id);
    if (a) {
      const b = boxOf(a),
        up = Math.round(a.rot / 90) % 2;
      return a.shape === "round"
        ? { r: b.w / 2, x: 0, y: 0 }
        : { r: 0, x: (up ? b.h : b.w) / 2, y: (up ? b.w : b.h) / 2 };
    }
    return i ? { r: 0, x: i.w / 2, y: i.h / 2 } : null;
  };
  const go2 = (p: [number, number], q: [number, number], id: string): [number, number] => {
    const h = half(id),
      dx = q[0] - p[0],
      dy = q[1] - p[1],
      d = Math.hypot(dx, dy);
    if (!h || !d) return p;
    const k = Math.min(
      0.5,
      h.r ? h.r / d : Math.min(h.x / Math.max(1e-6, Math.abs(dx)), h.y / Math.max(1e-6, Math.abs(dy))),
    );
    return [p[0] + dx * k, p[1] + dy * k];
  };
  return { ...t, from: go2(t.from, t.to, t.a), to: go2(t.to, t.from, t.b) };
};
