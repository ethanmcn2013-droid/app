import { useEffect, useRef, useState } from "react";
import type { Couple } from "@/lib/venue-console/types";
import { recordLine } from "@/lib/venue-console/record";
import { married, pair } from "./couple";
import { plain, short, show, weekday } from "./dates";
import { NO_GIVING } from "./home";
import { keepLink, LinkLine } from "./link";
import { ALLOWANCE, TODAY, VENUE, YEAR_END } from "./live";
import { Envelope } from "./seal";
import { act, get, giving, go, left, me, sealOf, useStore } from "./store";
import { Icon } from "./ui";
import { ask } from "./wire";
import { justGave } from "./yearmap";

const KEPT = "venue-give";
/** `key` is the request last sent, and `of` what it was for. It outlives the page being left, or a lost answer would be a second plan. */
type Kept = { by?: string; a?: string; b?: string; date?: string; carer?: string; of?: string; key?: string };
/** Names half typed are still here after looking something up on another page. */
const readKept = (by: string): Kept => {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEPT) ?? "{}") as Kept;
    return kept.by === by ? kept : {};
  } catch {
    return {};
  }
};
const keep = (v: Kept | null) => {
  try {
    if (v) sessionStorage.setItem(KEPT, JSON.stringify(v));
    else sessionStorage.removeItem(KEPT);
  } catch {
    /* private window */
  }
};
/** For signing out: the next person here starts with an empty form. */
export const forgetGift = () => keep(null);
const sameNames = (c: Couple, a: string, b: string) =>
  [plain(c.a), plain(c.b)].sort().join() === [plain(a), plain(b)].sort().join();

export function Give() {
  const s = useStore();
  const [kept] = useState(() => readKept(me(s).id));
  const [a, setA] = useState(kept.a ?? "");
  const [b, setB] = useState(kept.b ?? "");
  const [date, setDate] = useState(kept.date ?? "");
  const [carer, setCarer] = useState(() => (s.people.some((p) => p.id === kept.carer) ? kept.carer! : me(s).id));
  const [done, setDone] = useState<{ c: Couple; link: string } | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  /** The same press sent twice is one plan, so a try again keeps its key. Different names are a different plan. */
  const attempt = useRef({ of: kept.of ?? "", key: kept.key ?? "" });
  const by = me(s).id;
  const plans = left(s);
  const past = !!date && date < TODAY;
  const named = a.trim() && b.trim();
  useEffect(() => {
    if (!done) keep({ by, a, b, date, carer, ...attempt.current });
  }, [by, a, b, date, carer, done]);
  const again = () => {
    setDone(null);
    setA("");
    setB("");
    setDate("");
    setTried(false);
    setTimeout(() => document.getElementById("ga")?.focus());
  };
  useEffect(() => {
    if (!done) return;
    addEventListener("give-again", again);
    return () => removeEventListener("give-again", again);
  }, [done]);

  const twin = named ? s.couples.find((c) => sameNames(c, a, b) && !married(c)) : undefined;
  const clash = date ? s.couples.filter((c) => c.date === date) : [];
  const offered = s.layouts.some((l) => l.offered);
  const names = a || b ? `${a.trim() || "…"} & ${b.trim() || "…"}` : "Their names";
  const give = async () => {
    setTried(true);
    if (!named || past || plans < 1 || busy) return;
    const plan = { a: a.trim(), b: b.trim(), date: date || null, carer };
    const of = JSON.stringify(plan);
    if (attempt.current.of !== of) attempt.current = { of, key: crypto.randomUUID() };
    keep({ by, a, b, date, carer, ...attempt.current });
    setBusy(true);
    const reply = await ask({ do: "give", key: attempt.current.key, ...plan });
    setBusy(false);
    if (!reply.ok || !reply.made?.id || !reply.made.link) return;
    const { id, link } = reply.made;
    const c: Couple = { id, ...plan, state: "waiting", given: TODAY, email: "" };
    keepLink(id, link);
    // It is already real: this only shows it. After a lost answer it may be on the list already.
    const known = get().couples.some((y) => y.id === id);
    act(
      (x) => ({ couples: [...x.couples.filter((y) => y.id !== id), c], given: x.given + (known ? 0 : 1) }),
      known ? null : recordLine("plan_given", {}, id),
    );
    attempt.current = { of: "", key: "" };
    keep(null);
    justGave(c.date);
    setDone({ c, link });
  };
  if (!giving(s) && !done)
    return (
      <div className="page">
        <div className="empty-big">
          <h2>Give a plan</h2>
          <p>{NO_GIVING}</p>
        </div>
      </div>
    );
  const inYear = !!done?.c.date && done.c.date <= YEAR_END;
  return (
    <div className="page give">
      <div className="give-form">
        {done ? (
          <div className="given" role="status">
            <h1>Ready for {pair(done.c)}</h1>
            <p className="lead">Give them this link. It opens the envelope, and the plan becomes theirs.</p>
            <LinkLine link={done.link} autoFocus />
            <div className="row">
              <button className="btn" onClick={again}>
                Give another
              </button>
              <button className="btn" onClick={() => go(inYear ? "home" : `couples-${done.c.id}`)}>
                {inYear ? "See it in your year" : "See their row"}
              </button>
            </div>
            <p className="fine">
              {plans} {plans === 1 ? "plan" : "plans"} left this year.
            </p>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void give();
            }}
            noValidate
          >
            <h1>Give a plan</h1>
            <p className="lead">
              A private wedding plan with your seal on it{offered ? ", and your room layouts inside" : ""}.
            </p>
            <div className="pairs">
              <label>
                First name
                <input
                  id="ga"
                  maxLength={40}
                  autoComplete="off"
                  value={a}
                  onChange={(e) => setA(e.target.value)}
                  autoFocus
                  aria-invalid={tried && !a.trim()}
                />
              </label>
              <span aria-hidden="true">&</span>
              <label>
                First name
                <input
                  id="gb"
                  maxLength={40}
                  autoComplete="off"
                  value={b}
                  onChange={(e) => setB(e.target.value)}
                  aria-invalid={tried && !b.trim()}
                />
              </label>
            </div>
            {tried && !named ? <p className="err">Add both first names. They go on the envelope.</p> : null}
            {twin ? (
              <p className="note">
                <Icon name="alert" />
                <span>
                  {pair(twin)} already have a plan{twin.date ? `, for ${short(twin.date)}` : ""}.{" "}
                  <button type="button" className="link" onClick={() => go(`couples-${twin.id}`)}>
                    Open it
                  </button>
                </span>
              </p>
            ) : null}
            <label>
              <span>
                Wedding date <em>if you know it</em>
              </span>
              <input id="gd" type="date" value={date} min={TODAY} onChange={(e) => setDate(e.target.value)} />
            </label>
            {past ? <p className="err">That date has passed.</p> : null}
            {clash.length ? (
              <p className="note">
                <Icon name="alert" />
                {clash.map(pair).join(" and ")} {clash.length === 1 ? "have" : "all have"} that date too.
              </p>
            ) : null}
            <label>
              Looked after by
              <select id="gc" value={carer} onChange={(e) => setCarer(e.target.value)}>
                {s.people
                  .filter((p) => p.role !== "viewer" && !p.paused)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className="row">
              <button className="btn primary big" type="submit" disabled={plans < 1} aria-busy={busy || undefined}>
                {busy ? "Sealing it" : "Seal it"}
              </button>
              <span className="muted">
                {plans < 1 ? `All ${ALLOWANCE} are given for this year.` : `${plans - 1} left after this one`}
              </span>
            </div>
          </form>
        )}
      </div>
      <div className="give-stage" data-sealed={!!done}>
        <Envelope
          names={names}
          date={date ? `${weekday(date)} ${show(date)}` : undefined}
          from={`From ${VENUE}`}
          spec={sealOf(s)}
          open={!done}
          stamp={done?.c.id}
          width={680}
        />
      </div>
    </div>
  );
}
