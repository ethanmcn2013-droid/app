import { useMemo, useState } from "react";
import { plus } from "@/lib/venue-console/days";
import { FEWEST, type Couple, type ToolId } from "@/lib/venue-console/types";
import type { FilledVenue } from "@/server/actions/venue-setup";
import { ahead, away, chairs, pair, planning, roomTalk, theirs, uncounted } from "./couple";
import { plural, short, show, weekday } from "./dates";
import { FirstRun } from "./firstrun";
import { TODAY, VENUE } from "./live";
import { needsOf } from "./needs";
import { PlanDrawing } from "./plan";
import { giving, go, left, may, me, useStore, type State } from "./store";
import { Icon, Seg } from "./ui";
import { TOOL_TABS, YearMap } from "./yearmap";

/** A total from the server. One or two couples arrive as 1, which only ever means a few. */
const few = (n: number) => n > 0 && n < FEWEST;
export const hello = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};
const chairsShort = (n: number) => `${n} ${n === 1 ? "chair" : "chairs"} short`;

function headline(s: State, mine: boolean, on: number, soon: number, coming: number): [string, string] {
  if (mine)
    return [
      `${soon} of your couples ${soon === 1 ? "marries" : "marry"} in the next 30 days`,
      `You look after ${on} who are still to marry.`,
    ];
  if (s.use) {
    const n = Math.min(s.use.week.all, on);
    return [
      `${few(n) ? `Fewer than ${FEWEST}` : n || "No"} couples were planning here this week`,
      `Of the ${on} with an open plan and a wedding still to come.`,
    ];
  }
  return [
    soon
      ? `${plural(soon, "wedding")} here in the next 30 days`
      : coming
        ? `${plural(coming, "wedding")} to come`
        : "No weddings ahead yet",
    on
      ? `${plural(on, "couple")} planning, with a wedding still to come.`
      : "Nobody has opened their plan yet. A link works until they use it.",
  ];
}

/** Until the first plan is given there is no year to show, so a new venue starts with what makes one. */
export function Home({ fill }: { fill?: () => Promise<FilledVenue> }) {
  return useStore().couples.length ? <Year /> : <FirstRun fill={fill} />;
}

function Year() {
  const s = useStore();
  const who = me(s);
  const [tool, setTool] = useState<ToolId>("all");
  const named = may("couples");
  const [hot, setHot] = useState<string>();
  const cared = s.couples.some((c) => c.carer === who.id);
  const [mine, setMine] = useState(who.role === "coordinator" && cared);
  const ours = mine ? s.couples.filter((c) => c.carer === who.id) : s.couples;
  const on = planning(ours);
  const weddings = useMemo(() => {
    const m = new Map<string, Couple[]>();
    for (const c of s.couples) if (c.date) m.set(c.date, [...(m.get(c.date) ?? []), c]);
    return m;
  }, [s.couples]);
  const coming = ours.filter(ahead).sort((a, b) => a.date!.localeCompare(b.date!));
  const next = coming[0];
  const after = coming.slice(1, 6);
  const monthEnd = plus(TODAY, 30);
  const soon = coming.filter((c) => c.date! <= monthEnd).length;
  const needs = needsOf(s, who.id, ours, mine);
  const [title, lead] = headline(s, mine, on, soon, coming.length);
  return (
    <div className="page home">
      <header className="page-head">
        <div>
          <p className="hello">
            {hello()}, {who.name.split(" ")[0]}
          </p>
          <h1>{title}</h1>
          <p className="lead">{lead}</p>
        </div>
        <div className="head-side">
          {cared && named ? (
            <Seg
              label="Whose couples"
              value={mine ? "mine" : "all"}
              onChange={(v) => setMine(v === "mine")}
              options={[
                { id: "all", label: "Everyone’s" },
                { id: "mine", label: "Yours" },
              ]}
            />
          ) : null}
          {s.may.give ? (
            <p>
              <strong>{left(s)}</strong> {left(s) === 1 ? "plan" : "plans"} left to give
            </p>
          ) : null}
        </div>
      </header>
      <section className="year" aria-labelledby="year">
        <div className="year-head">
          <h2 id="year">Your year at {VENUE}</h2>
          {s.use ? (
            <div className="tools" role="group" aria-label="Show one tool on the map">
              {TOOL_TABS.map((x) => {
                const n = s.use!.month[x.id];
                return (
                  <button key={x.id} aria-pressed={tool === x.id} onClick={() => setTool(x.id)}>
                    {x.label}
                    {few(n) ? <b title={`Fewer than ${FEWEST} couples`}>under {FEWEST}</b> : <b>{n}</b>}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
        <YearMap use={s.use} tool={tool} weddings={weddings} named={named} hot={hot} />
        <div className="year-foot">
          <p className="fine">
            {s.use
              ? `Couples using each tool in the last 30 days. Totals only: you never see what one couple is doing, and a day with fewer than ${FEWEST} has no number.`
              : "One dot for each day of your plan year, with a ring round every wedding in your plans."}
          </p>
          <div className="key" aria-hidden="true">
            {s.use ? (
              <>
                <span>Fewer</span>
                {[1, 2, 3, 4, 5].map((l) => (
                  <i key={l} data-level={l} />
                ))}
                <span>more couples</span>
              </>
            ) : null}
            <b className="key-now" />
            <span>today</span>
            <b className="key-wed" />
            <span>a wedding here</span>
          </div>
        </div>
      </section>
      <div className="three">
        <section className="next" aria-label="Next wedding">
          {next ? <Next c={next} named={named} setHot={setHot} /> : <p className="empty">No weddings ahead.</p>}
        </section>
        <section aria-labelledby="after">
          <div className="sec-head">
            <h2 id="after">After that</h2>
            {next && <span>{Math.max(0, soon - (next.date! <= monthEnd ? 1 : 0))} more in 30 days</span>}
          </div>
          {after.length ? null : (
            <p className="empty">
              {next ? "Nobody after that yet." : "Weddings show here once their plan has a date."}
            </p>
          )}
          <ul className="after">
            {after.map((c) => (
              <li key={c.id}>
                <button
                  disabled={!named}
                  onClick={() => go(`couples-${c.id}`)}
                  onPointerEnter={() => setHot(c.date!)}
                  onPointerLeave={() => setHot(undefined)}
                  onFocus={() => setHot(c.date!)}
                  onBlur={() => setHot(undefined)}
                >
                  <span className="day">
                    <b>{+c.date!.slice(8)}</b>
                    {show(c.date!, { month: "short" })}
                  </span>
                  <span>
                    <strong>{named ? pair(c) : "A wedding"}</strong>
                    <small>{theirs(s, c)?.snap.name ?? (c.layout ? "Room chosen" : "No layout chosen")}</small>
                  </span>
                  <small>{away(c.date!)}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="for-you" aria-labelledby="needs">
          <div className="sec-head">
            <h2 id="needs">For you</h2>
          </div>
          {needs.length ? (
            <ul className="needs">
              {needs.map((n) => (
                <li key={n.id}>
                  {n.dot ? (
                    <span className="state" data-state="changed">
                      <i />
                    </span>
                  ) : (
                    <Icon name={n.icon} />
                  )}
                  <p>{n.text}</p>
                  <button className="link" onClick={() => go(n.to)}>
                    {n.act}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Nothing needs you today.</p>
          )}
        </section>
      </div>
      {may("give") && !giving(s) ? <p className="fine">{NO_GIVING}</p> : null}
    </div>
  );
}
export const NO_GIVING = "New plans cannot be given just now. Everything your couples already have stays theirs.";

function Next({ c, named, setHot }: { c: Couple; named: boolean; setHot: (d?: string) => void }) {
  const s = useStore();
  const t = theirs(s, c);
  const talk = roomTalk(s, c);
  const over = (c.coming ?? 0) - chairs(s, c);
  const state: [string, string] | null = !named
    ? null
    : talk
      ? ["changed", talk === "asked" ? "Waiting for their yes to a changed room" : "A changed room is not sent yet"]
      : t && c.coming
        ? over > 0
          ? ["changed", `${c.coming} coming, ${chairsShort(over)}`]
          : ["started", `${c.coming} coming, and everyone sits`]
        : uncounted(c)
          ? ["changed", c.asked ? "Asked for their final number" : "No final number yet"]
          : null;
  return (
    <button
      disabled={!named}
      onClick={() => go(`couples-${c.id}`, `c:${c.id}`)}
      onPointerEnter={() => setHot(c.date!)}
      onPointerLeave={() => setHot(undefined)}
    >
      <span className="next-plan">
        {t ? (
          <PlanDrawing room={t.room} plan={t.snap.plan} carry={`c:${c.id}`} />
        ) : (
          <span className="wed-none">
            {c.layout ? "They have chosen their room" : "They have not chosen a layout yet"}
          </span>
        )}
      </span>
      <span className="next-text">
        <strong>{named ? pair(c) : "The next wedding"}</strong>
        <span>
          {weekday(c.date!)} {short(c.date!)}
          {t ? `, ${t.snap.name} in ${t.room.name}` : ""}
        </span>
        {state ? (
          <span className="state" data-state={state[0]}>
            <i />
            {state[1]}
          </span>
        ) : null}
        <b>{away(c.date!)}</b>
      </span>
    </button>
  );
}
