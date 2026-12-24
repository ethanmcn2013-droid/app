import { useEffect, useMemo, useState } from "react";
import { ALLOWANCE, between, plus, RENEWS, short, show, TODAY, VENUE, weekday, type Couple } from "./data";
import { act, go, may, me, plain, say, useRoute, useStore } from "./store";
import { away, pair, theirs } from "./home";
import { PlanDrawing } from "./plan";
import { uid } from "./room";
import { Envelope } from "./seal";
import { Avatar, copy, Dialog, Icon, Menu, Seg } from "./ui";

type Filter = "all" | "ahead" | "waiting" | "married";
const STATE = { started: "Planning", waiting: "Not opened yet", bounced: "Email came back" } as const;
/** Codes never go in the address bar. This one is a sample and opens nothing. */
const stateOf = (c: Couple) => (c.state === "started" && c.date && c.date < TODAY ? "Married" : STATE[c.state]);
const linkFor = (c: Couple) => `app.signalstudio.ie/redeem/SAMPLE-${c.id.toUpperCase().padStart(5, "0").slice(0, 5)}`;

const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export function Couples() {
  const s = useStore(); const route = useRoute(); const arg = route.split("-")[1];
  const [q, setQ] = useState(""); const [f, setF] = useState<Filter>("ahead"); const [carer, setCarer] = useState("anyone");
  useEffect(() => { if (arg === "waiting") setF("waiting"); }, [arg]);
  const open = s.couples.find((c) => c.id === arg);
  const test: Record<Filter, (c: Couple) => boolean> = { all: () => true, ahead: (c) => !c.date || c.date >= TODAY, waiting: (c) => c.state !== "started", married: (c) => !!c.date && c.date < TODAY };
  const rows = useMemo(() => s.couples.filter(test[f]).filter((c) => (carer === "anyone" || c.carer === carer) && plain(pair(c)).includes(plain(q)))
    .sort((a, b) => Number(b.state === "bounced") - Number(a.state === "bounced") || (a.date ?? "9").localeCompare(b.date ?? "9") * (f === "married" ? -1 : 1)), [s.couples, f, q, carer]);
  const count = (k: Filter) => s.couples.filter(test[k]).length;
  const again = (c: Couple) => act((x) => ({ couples: x.couples.map((y) => (y.id === c.id ? { ...y, state: "waiting", given: TODAY } : y)) }), "sent a plan again", `Sent to ${c.email || pair(c)} again.`, true);
  const take = (c: Couple) => { act((x) => ({ couples: x.couples.filter((y) => y.id !== c.id) }), "withdrew a plan", `Plan for ${pair(c)} withdrawn. It is back in your ${ALLOWANCE}.`); go("couples"); };
  const link = async (c: Couple) => say((await copy(linkFor(c))) ? `Link for ${pair(c)} copied.` : "Your browser blocked copying. Select the link and copy it by hand.");
  return (
    <div className="page">
      <header className="page-head"><div><h1>{s.couples.length} couples have a plan from you</h1><p className="lead">{ALLOWANCE - s.couples.length} left to give before {show(RENEWS, { day: "numeric", month: "long" })}.</p></div></header>
      <div className="bar">
        <label className="find"><Icon name="search" /><input id="find" type="search" placeholder="Find a couple" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a couple" /></label>
        <Seg label="Which couples" value={f} onChange={setF} options={(["ahead", "waiting", "married", "all"] as Filter[]).map((id) => ({ id, label: <>{{ ahead: "Ahead", waiting: "Not opened", married: "Married", all: "All" }[id]} <small>{count(id)}</small></> }))} />
        <label className="pick">Looked after by <select id="carer" value={carer} onChange={(e) => setCarer(e.target.value)}><option value="anyone">anyone</option>{s.people.filter((p) => p.role !== "viewer").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      </div>
      <table className="table-list">
        <thead><tr><th>Couple</th><th>Wedding</th><th>Their plan</th><th>Room layout</th><th>Looked after by</th><th><span className="sr">Actions</span></th></tr></thead>
        <tbody>{rows.map((c) => { const l = theirs(s, c)?.snap; const p = s.people.find((x) => x.id === c.carer); return (
          <tr key={c.id} onClick={() => go(`couples-${c.id}`)} data-open={open?.id === c.id}>
            <td><button className="name" onClick={(e) => { e.stopPropagation(); go(`couples-${c.id}`); }}>{pair(c)}</button></td>
            <td>{c.date ? <><strong>{short(c.date)}{c.date.slice(0, 4) !== TODAY.slice(0, 4) ? ` ${c.date.slice(0, 4)}` : ""}</strong><small>{away(c.date)}</small></> : <small>No date yet</small>}</td>
            <td><span className="state" data-state={c.state}><i />{stateOf(c)}</span>{c.state !== "started" ? <small>given {between(c.given, TODAY) < 1 ? "today" : between(c.given, TODAY) === 1 ? "yesterday" : `${between(c.given, TODAY)} days ago`}</small> : null}</td>
            <td>{l ? l.name : <small>Not chosen</small>}</td>
            <td><span className="who"><Avatar name={p?.name ?? "?"} size={24} />{p?.name.split(" ")[0]}</span></td>
            <td className="end">{may("give") ? <Menu label={`More for ${pair(c)}`} items={[c.state !== "started" ? { label: "Copy their link", icon: "link", run: () => link(c) } : null, c.state === "bounced" ? { label: "Fix the email", icon: "mail", run: () => go(`couples-${c.id}`) } : c.state === "waiting" && c.email ? { label: "Send it again", icon: "mail", run: () => again(c) } : null, { label: "Open", icon: "right", run: () => go(`couples-${c.id}`) }, { label: "Withdraw the plan", icon: "bin", danger: true, off: c.state === "started" ? "They have started, so it is theirs" : undefined, run: () => take(c) }].filter(Boolean) as never}><Icon name="more" /></Menu> : null}</td>
          </tr>); })}</tbody>
      </table>
      {rows.length ? null : <div className="empty-big"><h2>No couples match</h2><p>Try another name, or show everyone.</p><button className="btn" onClick={() => { setQ(""); setF("all"); setCarer("anyone"); }}>Show all {s.couples.length}</button></div>}
      {open ? <CoupleDrawer c={open} again={again} take={take} link={link} /> : null}
    </div>
  );
}

function CoupleDrawer({ c, again, take, link }: { c: Couple; again: (c: Couple) => void; take: (c: Couple) => void; link: (c: Couple) => void }) {
  const s = useStore(); const t = theirs(s, c); const newer = t && t.l.offered && t.l.published && t.snap.version < t.l.published.version ? t.l.published.version : 0;
  const [editing, setEditing] = useState(false); const [form, setForm] = useState({ a: c.a, b: c.b, date: c.date ?? "", email: c.email }); const mailOk = !form.email || MAIL.test(form.email); const late = !!form.date && form.date < TODAY && form.date !== c.date; const fine = form.a.trim() && form.b.trim() && mailOk && !late;
  const save = (send: boolean) => { if (!fine || (send && !form.email)) return; act((x) => ({ couples: x.couples.map((y) => (y.id === c.id ? { ...y, a: form.a.trim(), b: form.b.trim(), date: form.date || null, email: form.email.trim(), ...(send ? { state: "waiting" as const, given: TODAY, by: "email" as const, bounced: undefined } : {}) } : y)) }), send ? "sent a plan again" : "changed a couple’s details", send ? `Sent to ${form.email.trim()}.` : "Details saved.", send); setEditing(false); };
  return (
    <Dialog side title={pair(c)} onClose={() => go("couples")}>
      <div className="drawer-body">
        {editing ? <form className="edit" noValidate onSubmit={(e) => { e.preventDefault(); save(false); }}><div className="pairs"><label>First name<input id="ea" value={form.a} maxLength={40} onChange={(e) => setForm({ ...form, a: e.target.value })} /></label><span aria-hidden="true">&</span><label>First name<input id="eb" value={form.b} maxLength={40} onChange={(e) => setForm({ ...form, b: e.target.value })} /></label></div><label>Wedding date<input id="ed" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label><label>Email<input id="ee" type="email" value={form.email} aria-invalid={!mailOk} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>{fine ? null : <p className="err">{!mailOk ? "That is not an email address." : late ? "That date has passed." : "Both first names are needed."}</p>}<div className="row"><button className="btn primary" disabled={!fine}>Save</button><button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button></div></form> : <>
        {c.date ? <p className="big-date"><strong>{weekday(c.date)} {show(c.date)}</strong><span>{away(c.date)}</span></p> : null}
        <dl className="facts">
          <div><dt>Their plan</dt><dd><span className="state" data-state={c.state}><i />{stateOf(c)}</span></dd></div>
          <div><dt>Given</dt><dd>{show(c.given)}, by {c.by === "link" ? "link" : "email"}</dd></div>
          {c.started ? <><div><dt>Opened</dt><dd>{show(c.started)}</dd></div><div><dt>Runs until at least</dt><dd>{show(plus(c.started, 548))}</dd></div></> : null}
          <div><dt>Looked after by</dt><dd><select id="care" aria-label="Looked after by" value={c.carer} disabled={!may("give")} onChange={(e) => { const v = e.target.value; act((x) => ({ couples: x.couples.map((y) => (y.id === c.id ? { ...y, carer: v } : y)) }), "changed who looks after a couple", `${s.people.find((p) => p.id === v)?.name} now looks after ${pair(c)}.`); }}>{s.people.filter((p) => p.role !== "viewer").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></dd></div>
          {c.email ? <div><dt>Email</dt><dd>{c.email}</dd></div> : null}
        </dl>
        {may("give") ? <button className="link" onClick={() => setEditing(true)}>Edit names, date or email</button> : null}</>}
        {c.state !== "started" && !editing ? <div className="callout" data-hot={c.state === "bounced"}><strong>{c.state === "bounced" ? `The email to ${c.bounced ?? "them"} came back.` : "They have not opened it yet."}</strong><p>{c.state === "bounced" ? "Check the address with them and correct it here, or give them the link yourself." : "The link works until they use it. Their 18 months start when they open it."}</p>{c.state === "bounced" ? <><label>Their email<input id="fx" type="email" value={form.email} aria-invalid={!mailOk} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>{mailOk ? null : <p className="err">That is not an email address.</p>}<div className="row"><button className="btn primary" disabled={!mailOk || !form.email || form.email.trim() === c.bounced} onClick={() => save(true)}>Send to this address</button><button className="btn" onClick={() => link(c)}><Icon name="link" />Copy their link</button></div></> : <div className="row"><button className="btn primary" onClick={() => link(c)}><Icon name="link" />Copy their link</button>{c.email ? <button className="btn" onClick={() => again(c)}>Send it again</button> : null}</div>}</div> : null}
        <h3>Room layout</h3>
        {t ? <><div className="shot"><PlanDrawing room={t.room} plan={t.snap.plan} /></div><p><strong>{t.snap.name}</strong>, {t.room.name}. They chose version {t.snap.version} on {show(c.layout!.on, { day: "numeric", month: "long" })}.</p>{newer ? <p className="note"><Icon name="alert" />This is their version. Version {newer} is out, and they can move to it when they like.</p> : null}{t.l.offered ? null : <p className="note"><Icon name="alert" />You no longer offer this layout. Theirs has not changed.</p>}</> : <p className="muted">They have not chosen one yet. They will see your {s.layouts.filter((x) => x.offered).length} published layouts in Seating.</p>}
        <p className="fine">You see which layout they chose. Their guests, money and plans stay with them.</p>
        {may("give") && c.state !== "started" ? <button className="link danger" onClick={() => take(c)}>Withdraw this plan</button> : null}
      </div>
    </Dialog>
  );
}

export function Give() {
  const s = useStore(); const [a, setA] = useState(""); const [b, setB] = useState(""); const [date, setDate] = useState(""); const [by, setBy] = useState<"link" | "email">("link"); const [email, setEmail] = useState("");
  const [carer, setCarer] = useState(me(s).id); const [done, setDone] = useState<Couple | null>(null); const [tried, setTried] = useState(false);
  const left = ALLOWANCE - s.couples.length; const ok = a.trim() && b.trim() && (by === "link" || MAIL.test(email.trim())) && !(date && date < TODAY);
  const clash = date ? s.couples.filter((c) => c.date === date) : [];
  const names = a || b ? `${a.trim() || "…"} & ${b.trim() || "…"}` : "Their names";
  const give = () => { setTried(true); if (!ok || left < 1) return; const c: Couple = { id: `n${uid().slice(0, 4)}`, a: a.trim(), b: b.trim(), date: date || null, state: "waiting", given: TODAY, by, carer, email: by === "email" ? email.trim() : "" }; act((x) => ({ couples: [...x.couples, c] }), "gave a plan"); setDone(c); };
  return (
    <div className="page give">
      <div className="give-form">
        {done ? (
          <div className="given" role="status">
            <h1>Ready for {pair(done)}</h1>
            <p className="lead">{done.by === "link" ? "Give them this link. It opens the envelope, and the plan becomes theirs." : `On its way to ${email}. If it does not arrive, give them this link.`}</p>
            <div className="copyline"><code>{linkFor(done)}</code><button className="btn primary" data-autofocus onClick={async () => say((await copy(linkFor(done))) ? "Link copied." : "Your browser blocked copying. Select the link and copy it by hand.")}><Icon name="copy" />Copy link</button></div>
            <div className="row"><button className="btn" onClick={() => { setDone(null); setA(""); setB(""); setDate(""); setEmail(""); setTried(false); }}>Give another</button><button className="btn" onClick={() => go(`couples-${done.id}`)}>See their row</button></div>
            <p className="fine">{left} plans left this year.</p>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); give(); }} noValidate>
            <h1>Give a plan</h1>
            <p className="lead">A private wedding plan with your seal on it, and your room layouts inside.</p>
            <div className="pairs"><label>First name<input id="ga" maxLength={40} autoComplete="off" value={a} onChange={(e) => setA(e.target.value)} autoFocus aria-invalid={tried && !a.trim()} /></label><span aria-hidden="true">&</span><label>First name<input id="gb" maxLength={40} autoComplete="off" value={b} onChange={(e) => setB(e.target.value)} aria-invalid={tried && !b.trim()} /></label></div>
            {tried && !(a.trim() && b.trim()) ? <p className="err">Add both first names. They go on the envelope.</p> : null}
            <label><span>Wedding date <em>if you know it</em></span><input id="gd" type="date" value={date} min={TODAY} onChange={(e) => setDate(e.target.value)} /></label>
            {date && date < TODAY ? <p className="err">That date has passed.</p> : null}
            {clash.length ? <p className="note"><Icon name="alert" />{clash.map(pair).join(" and ")} {clash.length > 1 ? "have" : "has"} that date too.</p> : null}
            <fieldset><legend>How it reaches them</legend><Seg label="How it reaches them" value={by} onChange={setBy} options={[{ id: "link", label: "I will give them a link" }, { id: "email", label: "Email it" }]} /></fieldset>
            {by === "email" ? <label>Their email<input id="ge" type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={tried && !MAIL.test(email.trim())} /></label> : null}
            {by === "email" && tried && !MAIL.test(email.trim()) ? <p className="err">{email.trim() ? "That is not an email address." : "Add their email address."}</p> : null}
            <label>Looked after by<select id="gc" value={carer} onChange={(e) => setCarer(e.target.value)}>{s.people.filter((p) => p.role !== "viewer").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <div className="row"><button className="btn primary big" type="submit" disabled={left < 1}>Seal it</button><span className="muted">{left < 1 ? `All ${ALLOWANCE} are given for this year.` : `${left - 1} left after this one`}</span></div>
          </form>
        )}
      </div>
      <div className="give-stage" data-sealed={!!done}><Envelope names={names} from={`From ${VENUE}`} spec={s.sealLive} stamp={done ? done.id : "open"} width={620} /></div>
    </div>
  );
}
