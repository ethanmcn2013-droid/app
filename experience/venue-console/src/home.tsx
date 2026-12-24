import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ALLOWANCE, between, FEWEST, heat, monthCount, planning, plus, RENEWS, short, show, TODAY, TOOLS, VENUE, weekCount, weekday, YEAR_START, type Couple, type HeatDay, type State, type ToolId } from "./data";
import { go, may, me, useStore } from "./store";
import { PlanDrawing } from "./plan";
import { Icon } from "./ui";

export const pair = (c: Pick<Couple, "a" | "b">) => `${c.a} & ${c.b}`;
/** The version this couple chose, which is not always the newest one. */
export const theirs = (s: State, c: Couple) => { const l = s.layouts.find((x) => x.id === c.layout?.id), room = l && s.rooms.find((r) => r.id === l.roomId), snap = l?.versions.find((v) => v.version === c.layout!.version); return l && room && snap ? { l, room, snap } : null; };
export const away = (d: string) => { const n = between(TODAY, d); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n < 0 ? "Married" : n < 14 ? `${n} days` : n < 70 ? `${Math.round(n / 7)} weeks` : `${Math.round(n / 30.4)} months`; };

const level = (n: number, top: number) => (n < FEWEST ? 0 : Math.min(5, 1 + Math.floor((n / top) * 4.99)));

function HeatMap({ tool, weddings, named }: { tool: ToolId; weddings: Map<string, Couple[]>; named: boolean }) {
  const days = heat(tool); const now = between(YEAR_START, TODAY);
  const [at, setAt] = useState<number | null>(null); const [focus, setFocus] = useState(now); const grid = useRef<HTMLDivElement>(null); const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const b = box.current!; b.scrollLeft = (b.scrollWidth * now) / days.length - b.clientWidth * 0.7; }, []);
  const top = useMemo(() => Math.max(...days.map((d) => d.count)), [days]);
  const weeks = Math.ceil(days.length / 7);
  const months = days.flatMap((d, i) => (d.date.endsWith("-01") ? [{ i, name: show(d.date, { month: "short" }) }] : []));
  const move = (e: KeyboardEvent) => {
    const by = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!by) return; e.preventDefault();
    const n = Math.max(0, Math.min(days.length - 1, focus + by)); setFocus(n); setAt(n); grid.current?.querySelectorAll<HTMLElement>("[data-day]")[n]?.focus();
  };
  const about = (d: HeatDay): [string, string] => {
    const w = weddings.get(d.date); const wed = w ? (named ? `${w.map(pair).join(" and ")}${d.past && d.date !== TODAY ? " were" : " are"} married here.` : `${w.length === 1 ? "A wedding" : `${w.length} weddings`} here.`) : "";
    if (!d.past) return [wed || "Nothing booked in your plans.", ""];
    const what = tool === "all" ? "planned" : `used ${TOOLS.find((t) => t.id === tool)!.label}`;
    return [d.count < FEWEST ? `Fewer than ${FEWEST} couples ${what}.` : `${d.count} couples ${what}${d.date === TODAY ? " so far" : ""}.`, wed];
  };
  const shown = at === null ? null : days[at]!;
  return (
    <div className="heat-scroll" ref={box}>
      <div className="heat" style={{ "--weeks": weeks } as CSSProperties} onPointerLeave={() => setAt(null)}>
        <div className="heat-months" aria-hidden="true">{months.map((m) => <span key={m.i} style={{ gridColumn: Math.floor(m.i / 7) + 1 }}>{m.name}</span>)}</div>
        <div className="heat-days" aria-hidden="true"><span>Mon</span><span>Wed</span><span>Fri</span><span>Sun</span></div>
        <div className="heat-grid" ref={grid} role="group" aria-label="The plan year, one dot a day. Use the arrow keys to move." onKeyDown={move}>
          {days.map((d, i) => (
            <button key={d.date} data-day data-level={d.past ? level(d.count, top) : undefined} data-ahead={!d.past || undefined} data-wed={weddings.has(d.date) || undefined} data-now={i === now || undefined} tabIndex={i === focus ? 0 : -1}
              style={{ "--i": Math.floor(i / 7) } as CSSProperties} onPointerEnter={() => setAt(i)} onFocus={() => { setAt(i); setFocus(i); }} onBlur={() => setAt(null)}
              aria-label={`${weekday(d.date)} ${short(d.date)}. ${about(d).join(" ")}`}><i /></button>
          ))}
        </div>
        {shown ? <div className="heat-tip" data-side={at! / 7 > weeks * 0.72 ? "left" : at! / 7 < 6 ? "right" : undefined} style={{ "--c": Math.floor(at! / 7), "--r": at! % 7 } as CSSProperties} aria-hidden="true"><small>{weekday(shown.date)} {short(shown.date)}</small><strong>{about(shown)[0]}</strong>{about(shown)[1] ? <span>{about(shown)[1]}</span> : null}</div> : null}
      </div>
    </div>
  );
}

function Spark({ tool }: { tool: ToolId }) {
  const d = heat(tool).filter((x) => x.past); const w: number[] = []; for (let i = d.length - 84; i < d.length; i += 7) w.push(d.slice(i, i + 7).reduce((n, x) => n + x.count, 0));
  const top = Math.max(...w);
  return <span className="spark" aria-hidden="true">{w.map((v, i) => <i key={i} style={{ height: `${Math.max(8, (v / top) * 100)}%` }} />)}</span>;
}

export function Home() {
  const s = useStore(); const who = me(s); const [tool, setTool] = useState<ToolId>("all"); const named = may("couples");
  const on = planning(s.couples); const weddings = useMemo(() => { const m = new Map<string, Couple[]>(); for (const c of s.couples) if (c.date) m.set(c.date, [...(m.get(c.date) ?? []), c]); return m; }, [s.couples]);
  const next = s.couples.filter((c) => c.date && c.date >= TODAY).sort((a, b) => a.date!.localeCompare(b.date!)).slice(0, 4);
  const monthEnd = plus(TODAY, 30); const soon = s.couples.filter((c) => c.date && c.date >= TODAY && c.date <= monthEnd).length;
  const bounced = s.couples.filter((c) => c.state === "bounced"); const slow = s.couples.filter((c) => c.state === "waiting" && between(c.given, TODAY) >= 14);
  const chose = s.couples.filter((c) => c.layout && between(c.layout.on, TODAY) <= 3); const drafts = s.layouts.filter((l) => !l.published && !l.asked); const asked = s.layouts.filter((l) => l.asked);
  const needs = [
    ...asked.map((l) => ({ id: `${l.id}a`, icon: "rooms", text: `${s.people.find((p) => p.id === l.asked!.who)?.name.split(" ")[0] ?? "Someone"} asked you to publish ${l.name}.`, act: "Look", to: `room-${l.id}`, hot: false, ok: may("publish") })),
    ...bounced.map((c) => ({ id: c.id, icon: "alert", text: `The email to ${pair(c)} came back.`, act: "Fix it", to: `couples-${c.id}`, hot: true, ok: may("couples") })),
    ...chose.map((c) => ({ id: `${c.id}l`, icon: "rooms", text: `${pair(c)} chose ${s.layouts.find((l) => l.id === c.layout!.id)?.name ?? "a layout"}.`, act: "See it", to: `couples-${c.id}`, hot: false, ok: may("couples") })),
    ...(slow.length ? [{ id: "slow", icon: "couples", text: `${slow.length} couples were given a plan over 2 weeks ago and have not opened it.`, act: "See who", to: "couples-waiting", hot: false, ok: may("couples") }] : []),
    ...drafts.map((l) => ({ id: l.id, icon: "rooms", text: `${l.name} is a draft. Couples cannot see it yet.`, act: "Open", to: `room-${l.id}`, hot: false, ok: may("draft") })),
  ].filter((n) => n.ok).slice(0, 4);
  return (
    <div className="page">
      <header className="page-head">
        <div><p className="hello">Good morning, {who.name.split(" ")[0]}</p><h1>{Math.min(weekCount(), on)} of your {on} couples were planning this week</h1></div>
        <div className="head-side"><strong>{ALLOWANCE - s.couples.length}</strong><span>plans left of {ALLOWANCE}<br />until {show(RENEWS, { day: "numeric", month: "long" })}</span></div>
      </header>
      <section className="card heat-card" aria-labelledby="year">
        <div className="card-head"><h2 id="year">Your year at {VENUE}</h2><div className="key" aria-hidden="true"><span>Fewer couples</span>{[1, 2, 3, 4, 5].map((l) => <i key={l} data-level={l} />)}<span>more</span><b className="key-now" /><span>today</span><b className="key-wed" /><span>a wedding here</span></div></div>
        <HeatMap tool={tool} weddings={weddings} named={named} />
        <div className="tools" role="group" aria-label="Show one tool on the map">
          <button aria-pressed={tool === "all"} onClick={() => setTool("all")}><span className="tool-name">Everything</span><span className="tool-n">{monthCount("all")}</span><Spark tool="all" /></button>
          {TOOLS.map((t) => <button key={t.id} aria-pressed={tool === t.id} onClick={() => setTool(tool === t.id ? "all" : t.id)}><span className="tool-name">{t.label}</span><span className="tool-n">{monthCount(t.id)}</span><Spark tool={t.id} /></button>)}
        </div>
        <p className="fine">Couples with a wedding still to come who used each tool in the last 30 days. Totals only: you never see what one couple is doing, and any day with fewer than {FEWEST} couples is not given a number.</p>
      </section>
      <div className="two">
        <section aria-labelledby="next">
          <div className="sec-head"><h2 id="next">Next weddings</h2><span>{soon} in the next 30 days</span></div>
          <div className="weds">
            {next.map((c) => { const t = theirs(s, c); return (
              <button key={c.id} className="wed" disabled={!named} onClick={() => go(`couples-${c.id}`)}>
                <span className="wed-plan">{t ? <PlanDrawing room={t.room} plan={t.snap.plan} thumb /> : <span className="wed-none">No layout chosen yet</span>}</span>
                <span className="wed-text"><strong>{named ? pair(c) : "A wedding"}</strong><span>{weekday(c.date!)} {short(c.date!)}</span><em>{away(c.date!)}</em></span>
              </button>); })}
          </div>
        </section>
        <section aria-labelledby="needs">
          <div className="sec-head"><h2 id="needs">For you</h2></div>
          {needs.length ? <ul className="needs">{needs.map((n) => <li key={n.id} data-hot={n.hot}><Icon name={n.icon} /><p>{n.text}</p><button className="link" onClick={() => go(n.to)}>{n.act}</button></li>)}</ul> : <p className="empty">Nothing needs you today.</p>}
        </section>
      </div>
    </div>
  );
}
