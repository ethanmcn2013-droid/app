import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ALLOWANCE, between, FEWEST, heat, monthCount, planning, plus, short, show, TODAY, TOOLS, VENUE, weekCount, weekday, YEAR_START, type Couple, type HeatDay, type State, type ToolId } from "./data";
import { askable, dueBy, onDay } from "./count";
import { go, may, me, useStore } from "./store";
import { PlanDrawing } from "./plan";
import { seatsIn } from "./room";
import { whenIdle } from "./seal";
import { Icon, Seg } from "./ui";

export const pair = (c: Pick<Couple, "a" | "b">) => `${c.a} & ${c.b}`;
/** The version this couple chose, which is not always the newest one. */
export const theirs = (s: State, c: Couple) => { const l = s.layouts.find((x) => x.id === c.layout?.id), snap = l?.versions.find((v) => v.version === c.layout!.version); return l && snap ? { l, room: snap.room, snap: l.only ? { ...snap, name: "Their own room" } : snap } : null; };
/** Where a changed room has got to with a couple: still being changed here, or sent and not answered. */
export const roomTalk = (s: State, c: Couple): "asked" | "unsent" | null => { if (c.date && c.date < TODAY) return null; const own = s.layouts.find((x) => x.only === c.id); const last = own?.published; if (own && (last ? JSON.stringify(own.plan) !== JSON.stringify(last.plan) : JSON.stringify(own.plan) !== JSON.stringify(theirs(s, c)?.snap.plan))) return "unsent"; return c.offer ? "asked" : null; };
export const away = (d: string) => { const n = between(TODAY, d); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n < 0 ? "Married" : n < 14 ? `${n} days` : n < 70 ? `${Math.round(n / 7)} weeks` : `${Math.round(n / 30.4)} months`; };

export const slow = (c: Couple) => c.state === "waiting" && between(c.emailed ?? c.given, TODAY) >= 14;
const level = (n: number, top: number) => (n < FEWEST ? 0 : Math.min(5, 1 + Math.floor((n / top) * 4.99)));

/** Weddings in the next two weeks whose couple has not said how many are coming. */
export const uncounted = (c: Couple) => !!c.date && c.date >= TODAY && between(TODAY, c.date) <= 14 && c.state === "started" && !c.coming;
const chairs = (s: State, c: Couple) => { const t = theirs(s, c); return t ? seatsIn(t.snap.plan) : 0; };

/** The day a plan was just given for: its ring arrives on the map once. */
let fresh: string | null = null; export const justGave = (d: string | null) => { fresh = d; };

function HeatMap({ tool, weddings, named, hot }: { tool: ToolId; weddings: Map<string, Couple[]>; named: boolean; hot?: string }) {
  const [ring] = useState(fresh); useEffect(() => { fresh = null; }, []);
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
            <button key={d.date} data-day data-level={d.past ? level(d.count, top) : undefined} data-ahead={!d.past || undefined} data-wed={weddings.has(d.date) || undefined} data-now={i === now || undefined} data-hot={d.date === hot || undefined} data-fresh={d.date === ring || undefined} onClick={named && weddings.has(d.date) ? () => { const c = weddings.get(d.date)![0]!; go(`couples-${c.id}`); } : undefined} tabIndex={i === focus ? 0 : -1}
              style={{ "--i": Math.floor(i / 7) } as CSSProperties} onPointerEnter={() => setAt(i)} onFocus={() => { setAt(i); setFocus(i); }} onBlur={() => setAt(null)}
              aria-label={`${weekday(d.date)} ${short(d.date)}. ${about(d).join(" ")}`}><i /></button>
          ))}
        </div>
        {shown ? <div className="heat-tip" data-side={at! / 7 > weeks * 0.72 ? "left" : at! / 7 < 6 ? "right" : undefined} style={{ "--c": Math.floor(at! / 7), "--r": at! % 7 } as CSSProperties} aria-hidden="true"><small>{weekday(shown.date)} {short(shown.date)}</small><strong>{about(shown)[0]}</strong>{about(shown)[1] ? <span>{about(shown)[1]}</span> : null}</div> : null}
      </div>
    </div>
  );
}

export const warmHeat = () => { whenIdle(() => heat("all")); TOOLS.forEach((x) => whenIdle(() => heat(x.id))); };

export function Home() {
  const s = useStore(); const who = me(s); const [tool, setTool] = useState<ToolId>("all"); const named = may("couples");
  const [hot, setHot] = useState<string>(); const [mine, setMine] = useState(who.role === "coordinator"); const ours = mine ? s.couples.filter((c) => c.carer === who.id) : s.couples; const cared = s.couples.some((c) => c.carer === who.id); const on = planning(ours); const weddings = useMemo(() => { const m = new Map<string, Couple[]>(); for (const c of s.couples) if (c.date) m.set(c.date, [...(m.get(c.date) ?? []), c]); return m; }, [s.couples]);
  const coming = ours.filter((c) => c.date && c.date >= TODAY).sort((a, b) => a.date!.localeCompare(b.date!)); const next = coming[0]; const after = coming.slice(1, 6); useEffect(() => { warmHeat(); }, []);
  const monthEnd = plus(TODAY, 30); const soon = ours.filter((c) => c.date && c.date >= TODAY && c.date <= monthEnd).length;
  const bounced = ours.filter((c) => c.state === "bounced"); const late = ours.filter(slow); const open = coming.filter((c) => roomTalk(s, c) === "asked"), unsent = coming.filter((c) => roomTalk(s, c) === "unsent");
  const chose = ours.filter((c) => c.layout && !s.layouts.find((l) => l.id === c.layout!.id)?.only && between(c.layout.on, TODAY) <= 3); const drafts = s.layouts.filter((l) => !l.published && !l.asked && !l.only); const asked = s.layouts.filter((l) => l.asked);
  const short2 = coming.filter((c) => c.coming && c.layout && c.coming > chairs(s, c) && !roomTalk(s, c)); const uncount = coming.filter((c) => uncounted(c) && !(c.asked && dueBy(c) >= TODAY)), awaited = coming.filter((c) => askable(c) && c.asked && dueBy(c) >= TODAY); const told = coming.filter((c) => c.sent && c.sent.n === c.coming && between(c.sent.on, TODAY) <= 3 && !short2.includes(c) && !roomTalk(s, c)); const other = mine ? s.couples.filter((c) => c.date && c.date >= TODAY && between(TODAY, c.date) <= 7 && c.carer !== who.id) : [];
  const needs = [
    ...asked.map((l) => ({ id: `${l.id}a`, icon: "rooms", text: `${s.people.find((p) => p.id === l.asked!.who)?.name.split(" ")[0] ?? "Someone"} asked you to publish ${l.name}.`, act: "Look", to: `room-${l.id}`, hot: false, ok: may("publish") })),
    ...bounced.map((c) => ({ id: c.id, icon: "alert", text: `The email to ${pair(c)} came back.`, act: "Fix it", to: `couples-${c.id}`, hot: true, ok: may("couples") })),
    ...short2.map((c) => ({ id: `${c.id}s`, icon: "alert", dot: true, text: c.sent?.n === c.coming ? `${pair(c)} sent their final number, ${c.coming}. Their room has ${chairs(s, c)} chairs.` : `${pair(c)} have ${c.coming} coming and ${chairs(s, c)} chairs.`, act: "Open", to: `couples-${c.id}`, hot: false, ok: may("couples") })),
    ...(open.length ? [{ id: "asked", icon: "rooms", text: open.length === 1 ? `Waiting for ${pair(open[0]!)} to say yes to a changed room.` : `Waiting for ${open.length} couples to say yes to a changed room. ${pair(open[0]!)} marry first.`, act: open.length === 1 ? "Open" : "See who", to: open.length === 1 ? `couples-${open[0]!.id}` : "couples-asked", hot: false, dot: true, ok: may("couples") }] : []),
    ...unsent.map((c) => ({ id: `${c.id}u`, icon: "rooms", dot: true, text: `You changed the room for ${pair(c)} and have not sent it.`, act: "Open", to: `couples-${c.id}`, hot: false, ok: may("draft") })),
    ...other.map((c) => ({ id: `${c.id}o`, icon: "couples", text: `${pair(c)} marry ${between(TODAY, c.date!) === 0 ? "today" : `on ${weekday(c.date!)}`}. ${s.people.find((p) => p.id === c.carer)?.name.split(" ")[0] ?? "Someone else"} looks after them.`, act: "Open", to: `couples-${c.id}`, hot: false, ok: may("couples") })),
    ...(uncount.length ? [{ id: "number", icon: "couples", text: uncount.length === 1 ? `${pair(uncount[0]!)} marry in ${away(uncount[0]!.date!).toLowerCase()} with no final number.` : `${uncount.length} couples marry within two weeks with no final number.`, act: uncount.length === 1 ? "Ask them" : "See who", to: uncount.length === 1 ? `couples-${uncount[0]!.id}` : "couples-number", hot: false, ok: may("give") }] : []),
    ...told.map((c) => ({ id: `${c.id}n`, icon: "couples", text: c.sent!.was ? `${pair(c)} changed their final number from ${c.sent!.was} to ${c.coming}.` : `${pair(c)} sent their final number, ${c.coming}.`, act: "Open", to: `couples-${c.id}`, hot: false, ok: may("couples") })),
    ...(awaited.length ? [{ id: "awaited", icon: "couples", dot: true, text: awaited.length === 1 ? `Waiting for ${pair(awaited[0]!)} to send their final number by ${onDay(dueBy(awaited[0]!))}.` : `Waiting for ${awaited.length} couples to send their final number.`, act: awaited.length === 1 ? "Open" : "See who", to: awaited.length === 1 ? `couples-${awaited[0]!.id}` : "couples-number", hot: false, ok: may("couples") }] : []),
    ...chose.map((c) => ({ id: `${c.id}l`, icon: "rooms", text: `${pair(c)} chose ${theirs(s, c)?.snap.name ?? "a layout"}.`, act: "See it", to: `couples-${c.id}`, hot: false, ok: may("couples") })),
    ...(late.length ? [{ id: "slow", icon: "couples", text: late.length === 1 ? `${pair(late[0]!)} were given a plan over 2 weeks ago and have not opened it.` : `${late.length} couples were given a plan over 2 weeks ago and have not opened it.`, act: "See who", to: late.length === 1 ? `couples-${late[0]!.id}` : "couples-slow", hot: false, ok: may("couples") }] : []),
    ...drafts.map((l) => ({ id: l.id, icon: "rooms", text: `${l.name} is a draft. Couples cannot see it yet.`, act: "Open", to: `room-${l.id}`, hot: false, ok: may("draft") })),
  ].filter((n) => n.ok).slice(0, 5);
  const t = next ? theirs(s, next) : null; const pic = next && <span className="next-plan">{t ? <PlanDrawing room={t.room} plan={t.snap.plan} carry={`c:${next.id}`} /> : <span className="wed-none">They have not chosen a layout yet</span>}</span>;
  return (
    <div className="page home">
      <header className="page-head">
        <div><p className="hello">Good morning, {who.name.split(" ")[0]}</p><h1>{mine ? `${soon} of your couples ${soon === 1 ? "marries" : "marry"} in the next 30 days` : `${Math.min(weekCount(), on)} couples were planning here this week`}</h1><p className="lead">{mine ? `You look after ${on} who are still to marry.` : `Of the ${on} with an open plan and a wedding still to come.`}</p></div>
        <div className="head-side">{cared && named ? <Seg label="Whose couples" value={mine ? "mine" : "all"} onChange={(v) => setMine(v === "mine")} options={[{ id: "all", label: "Everyone’s" }, { id: "mine", label: "Yours" }]} /> : null}{needs.find((n) => n.hot) ? <button className="hotline" onClick={() => go(needs.find((n) => n.hot)!.to)}><i />{needs.find((n) => n.hot)!.text}</button> : null}<p><strong>{ALLOWANCE - s.couples.length}</strong> plans left to give</p></div>
      </header>
      <section className="year" aria-labelledby="year">
        <div className="year-head"><h2 id="year">Your year at {VENUE}</h2><div className="tools" role="group" aria-label="Show one tool on the map">{[{ id: "all" as ToolId, label: "Everything" }, ...TOOLS].map((x) => <button key={x.id} aria-pressed={tool === x.id} onClick={() => setTool(x.id)}>{x.label}<b>{monthCount(x.id)}</b></button>)}</div></div>
        <HeatMap tool={tool} weddings={weddings} named={named} hot={hot} />
        <div className="year-foot"><p className="fine">Couples using each tool in the last 30 days. Totals only: you never see what one couple is doing, and a day with fewer than {FEWEST} has no number.</p><div className="key" aria-hidden="true"><span>Fewer</span>{[1, 2, 3, 4, 5].map((l) => <i key={l} data-level={l} />)}<span>more couples</span><b className="key-now" /><span>today</span><b className="key-wed" /><span>a wedding here</span></div></div>
      </section>
      <div className="three">
        <section className="next" aria-label="Next wedding">
          {next ? <button disabled={!named} onClick={() => go(`couples-${next.id}`, `c:${next.id}`)} onPointerEnter={() => setHot(next.date!)} onPointerLeave={() => setHot(undefined)}>{pic}<span className="next-text"><strong>{named ? pair(next) : "The next wedding"}</strong><span>{weekday(next.date!)} {short(next.date!)}{t ? `, ${t.snap.name} in ${t.room.name}` : ""}</span>{named && roomTalk(s, next) ? <span className="state" data-state="changed"><i />{roomTalk(s, next) === "asked" ? "Waiting for their yes to a changed room" : "A changed room is not sent yet"}</span> : named && t && next.coming ? <span className="state" data-state={next.coming > chairs(s, next) ? "changed" : "started"}><i />{next.coming > chairs(s, next) ? `${next.coming} coming, ${next.coming - chairs(s, next)} ${next.coming - chairs(s, next) === 1 ? "chair" : "chairs"} short` : `${next.coming} coming, and everyone sits`}</span> : named && uncounted(next) ? <span className="state" data-state="changed"><i />{next.asked ? "Asked for their final number" : "No final number yet"}</span> : null}<b>{away(next.date!)}</b></span></button> : <p className="empty">No weddings ahead.</p>}
        </section>
        <section aria-labelledby="after"><div className="sec-head"><h2 id="after">After that</h2><span>{Math.max(0, soon - (next && next.date! <= monthEnd ? 1 : 0))} more in 30 days</span></div>
          <ul className="after">{after.map((c) => <li key={c.id}><button disabled={!named} onClick={() => go(`couples-${c.id}`)} onPointerEnter={() => setHot(c.date!)} onPointerLeave={() => setHot(undefined)} onFocus={() => setHot(c.date!)} onBlur={() => setHot(undefined)}><span className="day"><b>{+c.date!.slice(8)}</b>{show(c.date!, { month: "short" })}</span><span><strong>{named ? pair(c) : "A wedding"}</strong><small>{theirs(s, c)?.snap.name ?? "No layout chosen"}</small></span><small>{away(c.date!)}</small></button></li>)}</ul>
        </section>
        <section className="for-you" aria-labelledby="needs"><div className="sec-head"><h2 id="needs">For you</h2></div>
          {needs.length ? <ul className="needs">{needs.map((n) => <li key={n.id} data-hot={n.hot}>{"dot" in n ? <span className="state" data-state="changed"><i /></span> : <Icon name={n.icon} />}<p>{n.text}</p><button className="link" onClick={() => go(n.to)}>{n.act}</button></li>)}</ul> : <p className="empty">Nothing needs you today.</p>}
        </section>
      </div>
    </div>
  );
}
