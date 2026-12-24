import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { plus } from "@/lib/venue-console/days";
import { FEWEST, TOOLS, type Couple, type Tool, type ToolId, type UseTotals } from "@/lib/venue-console/types";
import { pair } from "./couple";
import { between, rowOf, short, show, weekday } from "./dates";
import { TODAY, YEAR_END, YEAR_START } from "./live";
import { go } from "./store";

export const TOOL_NAME: Record<Tool, string> = {
  guests: "Guests",
  tasks: "Tasks",
  timeline: "Timeline",
  seating: "Seating",
  money: "Money",
};
export const TOOL_TABS: { id: ToolId; label: string }[] = [
  { id: "all", label: "Everything" },
  ...TOOLS.map((id) => ({ id, label: TOOL_NAME[id] })),
];

type Day = { date: string; past: boolean; count: number };
/** 0 has a dot but never a number: too few couples to hide in. */
const level = (n: number, top: number) => (n < FEWEST ? 0 : Math.min(5, 1 + Math.floor((n / top) * 4.99)));

/** The day a plan was just given for: its ring arrives on the map once. */
let fresh: string | null = null;
export const justGave = (d: string | null) => {
  fresh = d;
};

/** One dot a day for the plan year. With `use` its size is how many couples were planning; without, only weddings show. */
export function YearMap({
  use,
  tool,
  weddings,
  named,
  hot,
}: {
  use: UseTotals | null;
  tool: ToolId;
  weddings: Map<string, Couple[]>;
  named: boolean;
  hot?: string;
}) {
  const [ring] = useState(fresh);
  useEffect(() => {
    fresh = null;
  }, []);
  // The last three are in the list because the year itself can change under a console left open overnight.
  const [from, to, today] = [YEAR_START, YEAR_END, TODAY];
  const days = useMemo(
    () =>
      Array.from({ length: between(from, to) + 1 }, (_, i): Day => {
        const date = plus(from, i);
        return { date, past: date <= today, count: use?.days[date]?.[tool] ?? 0 };
      }),
    [use, tool, from, to, today],
  );
  const now = between(from, today);
  // A year can start on any day of the week, so its first dot sits on that day's line.
  const lead = rowOf(from);
  const weeks = Math.ceil((days.length + lead) / 7);
  const column = (i: number) => Math.floor((i + lead) / 7);
  const [at, setAt] = useState<number | null>(null);
  const [focus, setFocus] = useState(now);
  const grid = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = box.current!;
    b.scrollLeft = (b.scrollWidth * now) / days.length - b.clientWidth * 0.7;
    // Only where it opens: after that the scroll is the reader's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const top = useMemo(() => Math.max(...days.map((d) => d.count)), [days]);
  const months = days.flatMap((d, i) =>
    d.date.endsWith("-01") ? [{ i, name: show(d.date, { month: "short" }) }] : [],
  );
  if (days.length && (months[0]?.i ?? 0) >= 14) months.unshift({ i: 0, name: show(from, { month: "short" }) });

  const move = (e: KeyboardEvent) => {
    const by = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const n = Math.max(0, Math.min(days.length - 1, focus + by));
    setFocus(n);
    setAt(n);
    grid.current?.querySelectorAll<HTMLElement>("[data-day]")[n]?.focus();
  };
  const about = (d: Day): [string, string] => {
    const w = weddings.get(d.date);
    const were = d.past && d.date !== TODAY ? "were" : "are";
    const wed = !w
      ? ""
      : named
        ? `${w.map(pair).join(" and ")} ${were} married here.`
        : `${w.length === 1 ? "A wedding" : `${w.length} weddings`} here.`;
    if (!use) return [wed || (d.past ? "No wedding in your plans." : "Nothing booked in your plans."), ""];
    if (!d.past) return [wed || "Nothing booked in your plans.", ""];
    const did = tool === "all" ? "planned" : `used ${TOOL_NAME[tool]}`;
    const many = !d.count ? "No couples" : d.count < FEWEST ? `Fewer than ${FEWEST} couples` : `${d.count} couples`;
    return [`${many} ${did}${d.date === TODAY ? " so far" : ""}.`, wed];
  };
  const shown = at === null ? null : days[at];
  const c = at === null ? 0 : column(at);
  return (
    <div className="heat-scroll" ref={box}>
      <div className="heat" style={{ "--weeks": weeks } as CSSProperties} onPointerLeave={() => setAt(null)}>
        <div className="heat-months" aria-hidden="true">
          {months.map((m) => (
            <span key={m.i} style={{ gridColumn: column(m.i) + 1 }}>
              {m.name}
            </span>
          ))}
        </div>
        <div className="heat-days" aria-hidden="true">
          <span>Mon</span>
          <span>Wed</span>
          <span>Fri</span>
          <span>Sun</span>
        </div>
        <div
          className="heat-grid"
          ref={grid}
          role="group"
          aria-label="The plan year, one dot a day. Use the arrow keys to move."
          onKeyDown={move}
        >
          {days.map((d, i) => (
            <button
              key={d.date}
              data-day
              data-level={use && d.past ? level(d.count, top) : undefined}
              data-ahead={(!use && i !== now) || !d.past || undefined}
              data-wed={weddings.has(d.date) || undefined}
              data-now={i === now || undefined}
              data-hot={d.date === hot || undefined}
              data-fresh={d.date === ring || undefined}
              onClick={named && weddings.has(d.date) ? () => go(`couples-${weddings.get(d.date)![0]!.id}`) : undefined}
              tabIndex={i === focus ? 0 : -1}
              style={{ "--i": Math.floor(i / 7), gridRowStart: i ? undefined : lead + 1 } as CSSProperties}
              onPointerEnter={() => setAt(i)}
              onFocus={() => {
                setAt(i);
                setFocus(i);
              }}
              onBlur={() => setAt(null)}
              aria-label={`${weekday(d.date)} ${short(d.date)}. ${about(d).join(" ")}`}
            >
              <i />
            </button>
          ))}
        </div>
        {shown ? (
          <div
            className="heat-tip"
            data-side={c > weeks * 0.72 ? "left" : c < 6 ? "right" : undefined}
            style={{ "--c": c, "--r": (at! + lead) % 7 } as CSSProperties}
            aria-hidden="true"
          >
            <small>
              {weekday(shown.date)} {short(shown.date)}
            </small>
            <strong>{about(shown)[0]}</strong>
            {about(shown)[1] ? <span>{about(shown)[1]}</span> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
