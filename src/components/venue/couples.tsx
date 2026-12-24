import { useLayoutEffect, useRef, useState } from "react";
import type { Couple } from "@/lib/venue-console/types";
import { recordLine } from "@/lib/venue-console/record";
import { seatsIn } from "@/lib/venue-console/room";
import { ahead, askable, askFor, away, dueBy, married, pair, roomTalk, slow, theirs, uncounted } from "./couple";
import { between, plain, plural, show } from "./dates";
import { CoupleDrawer } from "./drawer";
import { NO_GIVING } from "./home";
import { copyLink, LinkDialog, type Shown } from "./link";
import { ALLOWANCE, RENEWS, TODAY, VENUE, YEAR_START } from "./live";
import { PlanDrawing } from "./plan";
import { partsOf } from "./route";
import { Envelope } from "./seal";
import { act, giving, go, left, may, sealOf, useRoute, useStore, type State } from "./store";
import { Avatar, Icon, Menu, Seg } from "./ui";
import { moves } from "./wrapper";

type Filter = "all" | "ahead" | "waiting" | "married" | "slow" | "asked" | "number";
/** Lists that home opens. Only the first has a tab of its own. */
const FROM_HOME: readonly string[] = ["waiting", "slow", "asked", "number"] satisfies Filter[];
const TABS = [
  { id: "ahead", label: "Coming" },
  { id: "waiting", label: "Not opened" },
  { id: "married", label: "Married" },
  { id: "all", label: "All" },
] as const;
const DAY = { weekday: "short", day: "numeric", month: "short" } as const;

const stateOf = (c: Couple) => (c.state === "waiting" ? "Not opened yet" : married(c) ? "Married" : "Planning");
const givenAgo = (c: Couple) => {
  const n = between(c.given, TODAY);
  return n < 1 ? "today" : n === 1 ? "yesterday" : `${n} days ago`;
};
const inFilter = (s: State, f: Filter, c: Couple) =>
  ({
    all: () => true,
    number: () => uncounted(c) || (askable(c) && !!c.asked),
    ahead: () => !c.date || ahead(c),
    slow: () => slow(c),
    asked: () => roomTalk(s, c) === "asked",
    waiting: () => c.state !== "started",
    married: () => married(c),
  })[f]();

type Group = { id: string; title: string; rows: Couple[] };
const byMonth = (rows: Couple[]): Group[] => {
  const out = new Map<string, Group>();
  for (const c of rows) {
    const id = c.date?.slice(0, 7) ?? "none";
    const thisYear = c.date?.slice(0, 4) === TODAY.slice(0, 4);
    const title = c.date ? show(c.date, { month: "long", ...(thisYear ? {} : { year: "numeric" }) }) : "No date yet";
    if (!out.has(id)) out.set(id, { id, title, rows: [] });
    out.get(id)!.rows.push(c);
  }
  return [...out.values()];
};

const withdraw = (c: Couple) => {
  act(
    (x) => ({
      couples: x.couples.filter((y) => y.id !== c.id),
      // A plan from an earlier year was counted in that year.
      given: x.given - (c.given >= YEAR_START ? 1 : 0),
    }),
    recordLine("plan_withdrawn", {}, c.id),
    `Plan for ${pair(c)} withdrawn.${c.given >= YEAR_START ? ` It is back in your ${ALLOWANCE}.` : ""}`,
    { do: "withdraw", id: c.id },
  );
  go("couples");
};

/** Each room on screen moves from its row to its card, or back. */
function useRoomsMove(wall: boolean) {
  const page = useRef<HTMLDivElement>(null);
  const from = useRef<Map<string, DOMRect> | null>(null);
  const note = () => {
    from.current = roomsOn(page.current!);
  };
  useLayoutEffect(() => {
    const was = from.current;
    from.current = null;
    if (!was || !moves()) return;
    for (const [id, b] of roomsOn(page.current!)) {
      const a = was.get(id),
        svg = page.current!.querySelector(`[data-c="${id}"] svg`);
      if (!a) {
        svg?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140 });
        continue;
      }
      const start = `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${a.width / b.width}, ${a.height / b.height})`;
      svg?.animate(
        [
          { transformOrigin: "0 0", transform: start },
          { transformOrigin: "0 0", transform: "none" },
        ],
        { duration: 400, easing: "cubic-bezier(.77,0,.175,1)" },
      );
    }
  }, [wall]);
  return { page, note };
}
const roomsOn = (page: HTMLElement) =>
  new Map(
    [...page.querySelectorAll<HTMLElement>("[data-c]")].flatMap((e) => {
      const g = e.querySelector("svg")?.getBoundingClientRect();
      return g && g.width && g.bottom > 0 && g.top < innerHeight ? [[e.dataset.c!, g] as const] : [];
    }),
  );

export function Couples() {
  const s = useStore();
  const [, arg] = partsOf(useRoute());
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filter>(FROM_HOME.includes(arg) ? (arg as Filter) : "ahead");
  const [was, setWas] = useState(arg);
  if (was !== arg) {
    setWas(arg);
    if (FROM_HOME.includes(arg)) setF(arg as Filter);
  }
  const [carer, setCarer] = useState("anyone");
  const [wall, setWall] = useState(false);
  const { page, note } = useRoomsMove(wall);
  const [blocked, setBlocked] = useState<Shown | null>(null);
  const link = (c: Couple) => copyLink(c, setBlocked);
  const open = s.couples.find((c) => c.id === arg);
  const finding = !!q.trim();
  const rows = s.couples
    .filter(
      (c) =>
        inFilter(s, finding ? "all" : f, c) &&
        (carer === "anyone" || c.carer === carer) &&
        plain(pair(c)).includes(plain(q)),
    )
    .sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9") * (f === "married" ? -1 : 1));
  const groups = byMonth(rows);
  const row = { s, f, openId: open?.id, link };
  const n = s.couples.length;
  return (
    <div className="page couples" ref={page} data-wall={wall}>
      <header className="page-head">
        <div>
          <h1>{n ? `${plural(n, "couple")} ${n === 1 ? "has" : "have"} a plan from you` : "Your couples"}</h1>
          <p className="lead">
            {s.may.give
              ? `${left(s)} left to give before ${show(RENEWS, { day: "numeric", month: "long" })}.`
              : NO_GIVING}
          </p>
        </div>
      </header>
      {n ? (
        <>
          <div className="bar">
            <label className="find">
              <Icon name="search" />
              <input
                id="find"
                type="search"
                placeholder="Find a couple"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Find a couple"
              />
            </label>
            <Seg
              label="Which couples"
              value={finding ? "all" : f}
              onChange={(v) => {
                setQ("");
                setF(v);
              }}
              options={TABS.map((t) => ({
                id: t.id as Filter,
                label: (
                  <>
                    {t.label} <small>{s.couples.filter((c) => inFilter(s, t.id, c)).length}</small>
                  </>
                ),
              }))}
            />
            <label className="pick">
              <span>Looked after by </span>
              <select id="carer" aria-label="Looked after by" value={carer} onChange={(e) => setCarer(e.target.value)}>
                <option value="anyone">anyone</option>
                {s.couples.some((c) => !c.carer) ? <option value="">nobody yet</option> : null}
                {s.people
                  .filter((p) => p.role !== "viewer")
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
            <Seg
              label="Show as"
              value={wall ? "rooms" : "list"}
              onChange={(v) => {
                note();
                setWall(v === "rooms");
              }}
              options={[
                { id: "list", label: "List" },
                { id: "rooms", label: "Rooms" },
              ]}
            />
          </div>
          {finding ? null : <About f={f} rows={rows} />}
          {wall ? (
            groups.map((g) => <Wall key={g.id} g={g} {...row} />)
          ) : (
            <table className="table-list">
              <thead>
                <tr>
                  <th>Couple</th>
                  <th>Wedding</th>
                  <th>Room</th>
                  <th>Looked after by</th>
                  <th>
                    <span className="sr">Actions</span>
                  </th>
                </tr>
              </thead>
              {groups.map((g) => (
                <Rows key={g.id} g={g} {...row} />
              ))}
            </table>
          )}
          {rows.length ? null : (
            <div className="empty-big">
              <h2>{finding || carer !== "anyone" ? "No couples match" : NONE[f]}</h2>
              <p>
                {finding || carer !== "anyone" ? "Try another name, or show everyone." : "Everyone else is in All."}
              </p>
              <button
                className="btn"
                onClick={() => {
                  setQ("");
                  setF("all");
                  setCarer("anyone");
                }}
              >
                Show all {n}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="empty-big">
          <div className="empty-art" aria-hidden="true">
            <Envelope names="Their names" from={`From ${VENUE}`} spec={sealOf(s)} width={380} />
          </div>
          <h2>Nobody has a plan yet</h2>
          <p>
            Each couple you give one to is kept here, with their date, the room they choose and who looks after them.
          </p>
          {giving(s) ? (
            <button className="btn primary" onClick={() => go("give")}>
              Give your first plan
            </button>
          ) : null}
        </div>
      )}
      {open ? <CoupleDrawer key={open.id} c={open} withdraw={withdraw} link={link} /> : null}
      {blocked ? <LinkDialog shown={blocked} onClose={() => setBlocked(null)} /> : null}
    </div>
  );
}
const NONE: Record<Filter, string> = {
  all: "No couples match",
  ahead: "No weddings ahead",
  waiting: "Everyone has opened their plan",
  married: "Nobody has married yet",
  slow: "Nobody has been waiting long",
  asked: "Nobody has a changed room to answer",
  number: "Every final number is in",
};

/** What a list that home opened is for, and what can be done about it. */
function About({ f, rows }: { f: Filter; rows: Couple[] }) {
  if (!rows.length) return null;
  const n = rows.length;
  if (f === "slow")
    return (
      <div className="callout slim">
        <p>
          <strong>{plural(n, "couple")}</strong> {n === 1 ? "was" : "were"} given a plan over two weeks ago and{" "}
          {n === 1 ? "has" : "have"} not opened it. {n === 1 ? "The link still works" : "Their links still work"}.
        </p>
      </div>
    );
  if (f === "asked")
    return (
      <div className="callout slim">
        <p>
          <strong>
            {plural(n, "couple")} {n === 1 ? "has" : "have"}
          </strong>{" "}
          a changed room to answer. Until they say yes, the room they chose is still theirs.
        </p>
      </div>
    );
  if (f !== "number") return null;
  const unasked = rows.filter((c) => !c.asked);
  const m = unasked.length;
  return (
    <div className="callout slim">
      <p>
        {m ? (
          <>
            <strong>
              {plural(m, "couple")} {m === 1 ? "marries" : "marry"}
            </strong>{" "}
            within two weeks with no final number. Ask, and they send you one number from their plan.
          </>
        ) : (
          <>
            <strong>
              {plural(n, "couple")} {n === 1 ? "has" : "have"} been asked
            </strong>{" "}
            for a final number. It goes on their room as soon as they send it.
          </>
        )}
      </p>
      {m && may("give") ? (
        <button className="btn primary" onClick={() => askFor(unasked)}>
          {m === 1 ? "Ask them" : m === 2 ? "Ask both" : `Ask all ${m}`}
        </button>
      ) : null}
    </div>
  );
}

type ListProps = { g: Group; s: State; f: Filter; openId?: string; link: (c: Couple) => void };
const State = ({ is, children }: { is: string; children: string }) => (
  <span className="state" data-state={is}>
    <i />
    {children}
  </span>
);
const TALK = { asked: "Waiting for their yes", unsent: "Changed, not sent" };

function Wall({ g, s, openId }: ListProps) {
  return (
    <section className="wall">
      <h2>
        {g.title}
        <small>{plural(g.rows.length, "wedding")}</small>
      </h2>
      <ul>
        {g.rows.map((c) => {
          const t = theirs(s, c),
            talk = roomTalk(s, c);
          return (
            <li key={c.id}>
              <button
                data-c={c.id}
                onClick={() => go(`couples-${c.id}`)}
                data-open={openId === c.id}
                data-past={married(c) || undefined}
              >
                {t ? (
                  <PlanDrawing room={t.room} plan={t.snap.plan} thumb />
                ) : (
                  <span className="wall-none">
                    {c.state === "started" ? "No room chosen yet" : <State is={c.state}>{stateOf(c)}</State>}
                  </span>
                )}
                {talk ? <State is="changed">{TALK[talk]}</State> : null}
                <strong>{pair(c)}</strong>
                <small>
                  {c.date ? show(c.date, DAY) : "No date yet"}
                  {t ? `, ${seatsIn(t.snap.plan)} seats` : ""}
                </small>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Rows({ g, s, f, openId, link }: ListProps) {
  return (
    <tbody>
      <tr className="month" data-invite>
        <th colSpan={5} scope="rowgroup">
          {g.title}
          <small>{plural(g.rows.length, "wedding")}</small>
        </th>
      </tr>
      {g.rows.map((c) => {
        const p = s.people.find((x) => x.id === c.carer);
        return (
          <tr key={c.id} onClick={() => go(`couples-${c.id}`)} data-open={openId === c.id}>
            <td>
              <button
                className="name"
                onClick={(e) => {
                  e.stopPropagation();
                  go(`couples-${c.id}`);
                }}
              >
                {pair(c)}
              </button>
            </td>
            <td>
              {c.date ? (
                <>
                  <strong>{show(c.date, DAY)}</strong>
                  <small>{away(c.date)}</small>
                </>
              ) : (
                <small>No date yet</small>
              )}
            </td>
            <td>
              <RoomCell c={c} s={s} f={f} />
            </td>
            <td>
              {p ? (
                <span className="who">
                  <Avatar name={p.name} size={24} />
                  {p.name.split(" ")[0]}
                </span>
              ) : (
                <small>Nobody yet</small>
              )}
            </td>
            <td className="end">
              {may("give") ? (
                <Menu
                  label={`More for ${pair(c)}`}
                  items={[
                    ...(c.state === "started" ? [] : [{ label: "Copy their link", icon: "link", run: () => link(c) }]),
                    { label: "Open", icon: "right", run: () => go(`couples-${c.id}`) },
                    {
                      label: "Withdraw the plan",
                      icon: "bin",
                      danger: true,
                      off: c.state === "started" ? "They have started, so it is theirs" : undefined,
                      run: () => withdraw(c),
                    },
                  ]}
                >
                  <Icon name="more" />
                </Menu>
              ) : null}
            </td>
          </tr>
        );
      })}
    </tbody>
  );
}

function RoomCell({ c, s, f }: { c: Couple; s: State; f: Filter }) {
  const t = theirs(s, c),
    talk = roomTalk(s, c);
  if (t)
    return (
      <span className="lay" data-c={c.id}>
        <PlanDrawing room={t.room} plan={t.snap.plan} thumb />
        <span>
          {t.snap.name}
          {talk ? (
            <State is="changed">{TALK[talk]}</State>
          ) : (
            <small>
              {f === "number" && c.asked ? `Asked, due ${show(dueBy(c), DAY)}` : `${seatsIn(t.snap.plan)} seats`}
            </small>
          )}
        </span>
      </span>
    );
  if (c.state === "waiting")
    return (
      <span className="fix">
        <State is="waiting">{stateOf(c)}</State>
        <small>given {givenAgo(c)}</small>
      </span>
    );
  return <small>No room chosen{married(c) ? "" : " yet"}</small>;
}
