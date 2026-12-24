import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ALLOWANCE, between, plus, RENEWS, short, show, TODAY, VENUE, weekday, YEAR_END, type Couple, type Layout } from "./data";
import { createPortal } from "react-dom";
import { Sheet } from "./rooms";
import { act, go, may, me, plain, say, set, useRoute, useStore } from "./store";
import { away, justGave, pair, roomTalk, slow, theirs, uncounted } from "./home";
import { PlanDrawing } from "./plan";
import { seatsIn, uid } from "./room";
import { Envelope } from "./seal";
import { Avatar, copy, Dialog, Icon, Menu, Seg } from "./ui";

type Filter = "all" | "ahead" | "waiting" | "married" | "slow" | "asked" | "number";
const FROM_HOME = ["waiting", "slow", "asked", "number"];
const STATE = { started: "Planning", waiting: "Not opened yet", bounced: "Email came back" } as const;
/** Codes never go in the address bar. This one is a sample and opens nothing. */
const stateOf = (c: Couple) => (c.state === "started" && c.date && c.date < TODAY ? "Married" : STATE[c.state]);
const linkFor = (c: Couple) => `app.signalstudio.ie/redeem/SAMPLE-${c.id.toUpperCase().padStart(5, "0").slice(0, 5)}`;

const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export function Couples() {
  const s = useStore(); const route = useRoute(); const arg = route.split("-")[1];
  const [q, setQ] = useState(""); const [f, setF] = useState<Filter>(() => { const r = location.hash.slice(9); return FROM_HOME.includes(r) ? (r as Filter) : "ahead"; }); const [carer, setCarer] = useState("anyone"); const [wall, setWall] = useState(false);
  // Each room on screen moves from its row to its card, or back.
  const page = useRef<HTMLDivElement>(null); const from = useRef<Map<string, DOMRect> | null>(null); const rects = () => new Map([...page.current!.querySelectorAll<HTMLElement>("[data-c]")].flatMap((e) => { const g = e.querySelector("svg")?.getBoundingClientRect(); return g && g.width && g.bottom > 0 && g.top < innerHeight ? [[e.dataset.c!, g] as const] : []; }));
  useLayoutEffect(() => { const was = from.current; from.current = null; if (!was || !document.documentElement.classList.contains("anim")) return; for (const [id, b] of rects()) { const a = was.get(id), svg = page.current!.querySelector(`[data-c="${id}"] svg`); if (!a) { svg?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140 }); continue; } if (svg) svg.animate([{ transformOrigin: "0 0", transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 400, easing: "cubic-bezier(.77,0,.175,1)" }); } }, [wall]);
  useEffect(() => { if (FROM_HOME.includes(arg!)) setF(arg as Filter); }, [arg]);
  const open = s.couples.find((c) => c.id === arg);
  const test: Record<Filter, (c: Couple) => boolean> = { all: () => true, number: uncounted, ahead: (c) => !c.date || c.date >= TODAY, slow, asked: (c) => roomTalk(s, c) === "asked", waiting: (c) => c.state !== "started", married: (c) => !!c.date && c.date < TODAY };
  const rows = useMemo(() => s.couples.filter(q.trim() ? test.all : test[f]).filter((c) => (carer === "anyone" || c.carer === carer) && plain(pair(c)).includes(plain(q)))
    .sort((a, b) => Number(b.state === "bounced") - Number(a.state === "bounced") || (a.date ?? "9").localeCompare(b.date ?? "9") * (f === "married" ? -1 : 1)), [s.couples, s.layouts, f, q, carer]);
  const count = (k: Filter) => s.couples.filter(test[k]).length;
  const again = (c: Couple) => act((x) => ({ couples: x.couples.map((y) => (y.id === c.id ? { ...y, state: "waiting", emailed: TODAY } : y)) }), "sent a plan again", `On its way to ${c.email || pair(c)}.`);
  const remind = () => { const ids = new Set(rows.filter((c) => c.email).map((c) => c.id)); act((x) => ({ couples: x.couples.map((y) => (ids.has(y.id) ? { ...y, emailed: TODAY } : y)) }), `reminded ${ids.size} couples`, `Reminded ${ids.size} couples.`); setF("ahead"); go("couples"); };
  const groups = useMemo(() => { const out: { id: string; title: string; rows: Couple[] }[] = []; const put = (id: string, title: string, c: Couple) => { const g = out.find((x) => x.id === id); if (g) g.rows.push(c); else out.push({ id, title, rows: [c] }); }; for (const c of rows) if (f === "ahead" && (c.state === "bounced")) put("need", "Needs you", c); else if (c.date) put(c.date.slice(0, 7), show(c.date, { month: "long", ...(c.date.slice(0, 4) !== TODAY.slice(0, 4) ? { year: "numeric" } : {}) }), c); else put("none", "No date yet", c); return out; }, [rows, f]);
  const take = (c: Couple) => { act((x) => ({ couples: x.couples.filter((y) => y.id !== c.id) }), "withdrew a plan", `Plan for ${pair(c)} withdrawn. It is back in your ${ALLOWANCE}.`); go("couples"); };
  const link = async (c: Couple) => say((await copy(linkFor(c))) ? `Link for ${pair(c)} copied.` : "Your browser blocked copying. Select the link and copy it by hand.");
  return (
    <div className="page couples" ref={page} data-wall={wall}>
      <header className="page-head"><div><h1>{s.couples.length} couples have a plan from you</h1><p className="lead">{ALLOWANCE - s.couples.length} left to give before {show(RENEWS, { day: "numeric", month: "long" })}.</p></div></header>
      <div className="bar">
        <label className="find"><Icon name="search" /><input id="find" type="search" placeholder="Find a couple" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a couple" /></label>
        <Seg label="Which couples" value={q.trim() ? "all" : f} onChange={(v) => { setQ(""); setF(v); }} options={(["ahead", "waiting", "married", "all"] as Exclude<Filter, "slow" | "asked" | "number">[]).map((id) => ({ id: id as Filter, label: <>{{ ahead: "Coming", waiting: "Not opened", married: "Married", all: "All" }[id]} <small>{count(id)}</small></> }))} />
        <label className="pick"><span>Looked after by </span><select id="carer" aria-label="Looked after by" value={carer} onChange={(e) => setCarer(e.target.value)}><option value="anyone">anyone</option>{s.people.filter((p) => p.role !== "viewer").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <Seg label="Show as" value={wall ? "rooms" : "list"} onChange={(v) => { from.current = rects(); setWall(v === "rooms"); }} options={[{ id: "list", label: "List" }, { id: "rooms", label: "Rooms" }]} />
      </div>
      {f === "slow" && rows.length ? <div className="callout slim"><p><strong>{rows.length} couples</strong> were given a plan over two weeks ago and have not opened it.</p><button className="btn primary" onClick={remind}>Remind all {rows.length}</button></div> : f === "number" && rows.length && !q ? <div className="callout slim"><p><strong>{rows.length} {rows.length === 1 ? "couple marries" : "couples marry"}</strong> within two weeks with no final number. Open one to add it, and its room is checked against it.</p></div> : f === "asked" && rows.length && !q ? <div className="callout slim"><p><strong>{rows.length} {rows.length === 1 ? "couple has" : "couples have"}</strong> a changed room to answer. Until they say yes, the room they chose is still theirs.</p></div> : null}
      {wall ? groups.map((g) => <section key={g.id} className="wall"><h2>{g.title}<small>{g.id === "need" ? "" : `${g.rows.length} ${g.rows.length === 1 ? "wedding" : "weddings"}`}</small></h2><ul>{g.rows.map((c) => { const t = theirs(s, c); return <li key={c.id}><button data-c={c.id} onClick={() => go(`couples-${c.id}`)} data-open={open?.id === c.id} data-past={(c.date && c.date < TODAY) || undefined}>{t ? <PlanDrawing room={t.room} plan={t.snap.plan} thumb /> : <span className="wall-none">{c.state === "started" ? "No room chosen yet" : <span className="state" data-state={c.state}><i />{stateOf(c)}</span>}</span>}{roomTalk(s, c) ? <span className="state" data-state="changed"><i />{roomTalk(s, c) === "asked" ? "Waiting for their yes" : "Changed, not sent"}</span> : null}<strong>{pair(c)}</strong><small>{c.date ? show(c.date, { weekday: "short", day: "numeric", month: "short" }) : "No date yet"}{t ? `, ${seatsIn(t.snap.plan)} seats` : ""}</small></button></li>; })}</ul></section>) : <table className="table-list">
        <thead><tr><th>Couple</th><th>Wedding</th><th>Room</th><th>Looked after by</th><th><span className="sr">Actions</span></th></tr></thead>
        {groups.map((g) => <tbody key={g.id}><tr className="month" data-invite><th colSpan={5} scope="rowgroup">{g.title}<small>{g.id === "need" ? "" : `${g.rows.length} ${g.rows.length === 1 ? "wedding" : "weddings"}`}</small></th></tr>{g.rows.map((c) => { const th = theirs(s, c), l = th?.snap; const p = s.people.find((x) => x.id === c.carer); return (
          <tr key={c.id} onClick={() => go(`couples-${c.id}`)} data-open={open?.id === c.id}>
            <td><button className="name" onClick={(e) => { e.stopPropagation(); go(`couples-${c.id}`); }}>{pair(c)}</button></td>
            <td>{c.date ? <><strong>{show(c.date, { weekday: "short", day: "numeric", month: "short" })}</strong><small>{away(c.date)}</small></> : <small>No date yet</small>}</td>
            <td>{l ? <span className="lay" data-c={c.id}><PlanDrawing room={th!.room} plan={l.plan} thumb /><span>{l.name}{roomTalk(s, c) ? <span className="state" data-state="changed"><i />{roomTalk(s, c) === "asked" ? "Waiting for their yes" : "Changed, not sent"}</span> : <small>{seatsIn(l.plan)} seats</small>}</span></span> : c.state === "bounced" ? <span className="fix"><span className="state" data-state="bounced"><i />{stateOf(c)}</span><button className="link" onClick={(e) => { e.stopPropagation(); go(`couples-${c.id}`); }}>Fix it</button></span> : c.state === "waiting" ? <span className="fix"><span className="state" data-state="waiting"><i />{stateOf(c)}</span><small>given {between(c.given, TODAY) < 1 ? "today" : between(c.given, TODAY) === 1 ? "yesterday" : `${between(c.given, TODAY)} days ago`}</small></span> : <small>No room chosen{c.date && c.date < TODAY ? "" : " yet"}</small>}</td>
            <td><span className="who"><Avatar name={p?.name ?? "?"} size={24} />{p?.name.split(" ")[0]}</span></td>
            <td className="end">{may("give") ? <Menu label={`More for ${pair(c)}`} items={[c.state !== "started" ? { label: "Copy their link", icon: "link", run: () => link(c) } : null, c.state === "bounced" ? { label: "Fix the email", icon: "mail", run: () => go(`couples-${c.id}`) } : c.state === "waiting" && c.email ? { label: c.by === "email" || c.emailed ? "Send it again" : "Email it to them", icon: "mail", run: () => again(c) } : null, { label: "Open", icon: "right", run: () => go(`couples-${c.id}`) }, { label: "Withdraw the plan", icon: "bin", danger: true, off: c.state === "started" ? "They have started, so it is theirs" : undefined, run: () => take(c) }].filter(Boolean) as never}><Icon name="more" /></Menu> : null}</td>
          </tr>); })}</tbody>)}
      </table>}
      {rows.length ? null : <div className="empty-big"><h2>No couples match</h2><p>Try another name, or show everyone.</p><button className="btn" onClick={() => { setQ(""); setF("all"); setCarer("anyone"); }}>Show all {s.couples.length}</button></div>}
      {open ? <CoupleDrawer c={open} again={again} take={take} link={link} /> : null}
    </div>
  );
}

function CoupleDrawer({ c, again, take, link }: { c: Couple; again: (c: Couple) => void; take: (c: Couple) => void; link: (c: Couple) => void }) {
  const s = useStore(); const t = theirs(s, c); const newer = t && t.l.offered && t.l.published && t.snap.version < t.l.published.version ? t.l.published.version : 0;
  const offered = s.layouts.find((x) => x.id === c.offer?.id); const day = (d: string) => (d === TODAY ? "today" : short(d));
  /** A copy of the room for this couple alone, so the layout everyone else chose is never touched. */
  const [asking, setAsking] = useState(false); const had = s.layouts.find((x) => x.only === c.id); const ownId = had?.id ?? `p${c.id}`;
  const own = () => { if (!had) set((x) => ({ layouts: [...x.layouts, { id: ownId, roomId: t!.room.id, name: pair(c), note: "", canMove: t!.snap.canMove, plan: structuredClone(t!.snap.plan), published: null, versions: [], offered: false, only: c.id }] })); go(`room-${ownId}`); };
  const swap = (from: Layout) => { const p = from.published!; act((x) => ({ layouts: [...x.layouts.filter((y) => y.id !== ownId), { id: ownId, name: pair(c), note: "", versions: [], published: null, ...had, roomId: from.roomId, canMove: p.canMove, plan: structuredClone(p.plan), hand: false, offered: false, only: c.id }] }), null, `Started from ${p.name}. ${pair(c)} keep their room until they say yes.`); go(`room-${ownId}`); };
  const talk = roomTalk(s, c); const agree = () => { const o = c.offer!; act((x) => ({ couples: x.couples.map((y) => (y.id === c.id ? { ...y, layout: { id: o.id, version: o.version, on: TODAY }, offer: undefined } : y)) }), `recorded a yes by phone, for the changed room sent|${c.id}`, `Done. The new room is ${pair(c)}’s.`); };
  const takeBack = () => act((x) => ({ couples: x.couples.map((y) => (y.id === c.id ? { ...y, offer: undefined } : y)) }), "took back a room change", "Taken back. They keep the room they chose.");
  const [paper, setPaper] = useState(false); useEffect(() => { if (!paper) return; const off = () => setPaper(false); addEventListener("afterprint", off); print(); return () => removeEventListener("afterprint", off); }, [paper]);
  const told = useRef(c.coming);
  const jot = (p: Partial<Couple>) => set((x) => ({ couples: x.couples.map((y) => (y.id === c.id ? { ...y, ...p } : y)) })); const seats = t ? seatsIn(t.snap.plan) : 0;
  const [editing, setEditing] = useState(false); const [form, setForm] = useState({ a: c.a, b: c.b, date: c.date ?? "", email: c.email, phone: c.phone ?? "" }); const mailOk = !form.email || MAIL.test(form.email); const late = !!form.date && form.date < TODAY && form.date !== c.date; const fine = form.a.trim() && form.b.trim() && mailOk && !late;
  const save = (send: boolean) => { if (!fine || (send && !form.email)) return; act((x) => ({ couples: x.couples.map((y) => (y.id === c.id ? { ...y, a: form.a.trim(), b: form.b.trim(), date: form.date || null, email: form.email.trim(), phone: form.phone.trim() || undefined, ...(send ? { state: "waiting" as const, emailed: TODAY, bounced: undefined } : {}) } : y)) }), send ? "sent a plan again" : "changed a couple’s details", send ? `On its way to ${form.email.trim()}.` : "Details saved."); setEditing(false); };
  return (
    <Dialog side title={pair(c)} onClose={() => go("couples")}>
      <div className="drawer-body">
        {editing ? <form className="edit" noValidate onSubmit={(e) => { e.preventDefault(); save(false); }}><div className="pairs"><label>First name<input id="ea" value={form.a} maxLength={40} onChange={(e) => setForm({ ...form, a: e.target.value })} /></label><span aria-hidden="true">&</span><label>First name<input id="eb" value={form.b} maxLength={40} onChange={(e) => setForm({ ...form, b: e.target.value })} /></label></div><label>Wedding date<input id="ed" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label><label>Email<input id="ee" type="email" value={form.email} aria-invalid={!mailOk} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Phone<input id="ep" type="tel" value={form.phone} maxLength={24} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>{fine ? null : <p className="err">{!mailOk ? "That is not an email address." : late ? "That date has passed." : "Both first names are needed."}</p>}<div className="row"><button className="btn primary" disabled={!fine}>Save</button><button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button></div></form> : <>
        {c.state !== "started" && !editing ? <div className="callout" data-hot={c.state === "bounced"}><strong>{c.state === "bounced" ? `The email to ${c.bounced ?? "them"} came back.` : "They have not opened it yet."}</strong><p>{c.state === "bounced" ? "Check the address with them and correct it here, or give them the link yourself." : "The link works until they use it. Their 18 months start when they open it."}</p>{c.state === "bounced" ? <form className="fixing" noValidate onSubmit={(e) => { e.preventDefault(); if (mailOk && form.email && form.email.trim() !== c.bounced) save(true); }}><label>Their email<input id="fx" data-autofocus={matchMedia("(pointer:fine)").matches || undefined} type="email" value={form.email} aria-invalid={!mailOk} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>{mailOk ? null : <p className="err">That is not an email address.</p>}<div className="row"><button className="btn primary" disabled={!mailOk || !form.email || form.email.trim() === c.bounced}>Send to this address</button><button type="button" className="btn" onClick={() => link(c)}><Icon name="link" />Copy their link</button></div></form> : <div className="row"><button className="btn primary" onClick={() => link(c)}><Icon name="link" />Copy their link</button>{c.email ? <button className="btn" onClick={() => again(c)}>{c.by === "email" || c.emailed ? "Send it again" : "Email it to them"}</button> : null}</div>}</div> : null}
        {t ? <div className="shot"><PlanDrawing room={t.room} plan={t.snap.plan} carry={`c:${c.id}`} /></div> : <div className="shot none"><p>No room chosen yet. They will see your {s.layouts.filter((x) => x.offered).length} layouts in Seating.</p></div>}
        <div className="when"><p>{c.date ? <><strong>{weekday(c.date)} {show(c.date)}</strong><span>{away(c.date)}</span></> : <strong>No date yet</strong>}</p>{t ? <p><span>{t.snap.name} in {t.room.name}, {seatsIn(t.snap.plan)} seats</span></p> : null}</div>
        {c.offer && offered ? <div className="callout"><strong>Waiting for their yes</strong><p>{offered.only ? "You sent them a changed room" : `You asked them to move to version ${c.offer.version} of ${offered.name}`} {c.offer.on === TODAY ? "today" : `on ${short(c.offer.on)}`}. Until they answer, the room above is still theirs.</p><div className="row"><button className="btn primary" onClick={agree}>They agreed by phone</button><button className="btn" onClick={() => go(`preview-ask-${c.id}`)}><Icon name="eye" />What they see</button><button className="link" onClick={takeBack}>Take it back</button></div></div> : talk === "unsent" ? <p className="note"><Icon name="alert" />You changed their room and have not sent it. The room above is still theirs.</p> : newer ? <p className="note"><Icon name="alert" />This is their version. Version {newer} is out, and they can move to it when they like.</p> : null}{t && !t.l.offered && !t.l.only ? <p className="note"><Icon name="alert" />You no longer offer this layout. Theirs has not changed.</p> : null}
        <div className="row">{t && may("draft") && !(c.date && c.date < TODAY) ? <button className="btn" onClick={() => setAsking(true)}><Icon name="rooms" />Change their room</button> : null}{t ? <button className="btn" onClick={() => setPaper(true)}><Icon name="copy" />Print the room sheet</button> : null}{paper && t ? createPortal(<Sheet couple={c} name={t.snap.name} room={t.room} plan={t.snap.plan} status={c.offer ? "This is the agreed room. A change has been sent and is not agreed yet." : "Agreed"} />, document.body) : null}</div>
        {asking && t ? <Dialog title="Which room?" wide onClose={() => setAsking(false)}><div className="dialog-body"><p className="lead">{pair(c)} keep the room they have until they say yes to this one.</p><div className="swaps">
          <button data-autofocus onClick={own}><PlanDrawing room={had ? s.rooms.find((r) => r.id === had.roomId) ?? t.room : t.room} plan={had?.plan ?? t.snap.plan} thumb /><strong>{talk === "unsent" ? "Carry on with your changes" : "The room they have"}</strong><small>Move tables, change numbers</small></button>
          {s.layouts.filter((l) => l.offered && l.published && l.id !== t.l.id).map((l) => { const n = seatsIn(l.published!.plan); return <button key={l.id} onClick={() => swap(l)}><PlanDrawing room={l.published!.room} plan={l.published!.plan} thumb /><strong>{l.published!.name}</strong><small>{l.published!.room.name}, {n} seats</small>{c.coming && c.coming > n ? <span className="state" data-state="changed"><i />{c.coming - n} short</span> : null}</button>; })}
        </div></div></Dialog> : null}
        <dl className="facts">
          <div><dt>Looked after by</dt><dd><select id="care" aria-label="Looked after by" value={c.carer} disabled={!may("give")} onChange={(e) => { const v = e.target.value; act((x) => ({ couples: x.couples.map((y) => (y.id === c.id ? { ...y, carer: v } : y)) }), "changed who looks after a couple", `${s.people.find((p) => p.id === v)?.name} now looks after ${pair(c)}.`); }}>{s.people.filter((p) => p.role !== "viewer").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></dd></div>
          {c.email ? <div><dt>Email</dt><dd><a href={`mailto:${c.email}`}>{c.email}</a></dd></div> : null}{c.phone || !may("give") ? null : <div><dt>Phone</dt><dd><button className="link" onClick={() => setEditing(true)}>Add a number</button></dd></div>}{c.phone ? <div><dt>Phone</dt><dd><a href={`tel:${c.phone.replace(/ /g, "")}`}>{c.phone}</a></dd></div> : null}
          <div><dt>Final number</dt><dd className="final"><input id="fin" type="number" inputMode="numeric" min={1} max={600} aria-label="Final number of guests" placeholder="Not yet" value={c.coming ?? ""} disabled={!may("give")} onKeyDown={(e) => { if (/^[-+e.,]$/i.test(e.key)) e.preventDefault(); if (e.key === "Enter") e.currentTarget.blur(); }} onFocus={() => { told.current = c.coming; }} onBlur={() => { if (c.coming && c.coming !== told.current) act(() => ({}), `set the final number to ${c.coming}|${c.id}|for`); }} onChange={(e) => { const v = Math.floor(+e.target.value); jot({ coming: v > 0 ? Math.min(999, v) : undefined }); }} />{c.coming && t ? <span className="state" data-state={seats >= c.coming ? "started" : "changed"}><i />{seats === c.coming ? "Every chair taken" : seats > c.coming ? `${seats - c.coming} ${seats - c.coming === 1 ? "chair" : "chairs"} spare` : `${c.coming - seats} ${c.coming - seats === 1 ? "chair" : "chairs"} short`}</span> : null}</dd></div>
          <div><dt>So far</dt><dd>{[`Given ${day(c.given)} by ${c.by === "link" ? "link" : "email"}`, c.emailed && `emailed ${day(c.emailed)}`, c.started ? `opened ${day(c.started)}` : "not opened", t && `chose the room ${day(c.layout!.on)}`].filter(Boolean).join(", ")}.</dd></div>
        </dl>
        <label className="jot">Notes for your team<textarea id="jot" rows={2} maxLength={400} value={c.notes ?? ""} disabled={!may("give")} placeholder="Only your team sees these. They print on the room sheet." onChange={(e) => jot({ notes: e.target.value || undefined })} /></label>
        {may("give") ? <button className="link" onClick={() => setEditing(true)}>Edit their details</button> : null}
        </>}
        <p className="fine">You see which layout they chose. Their guests, money and plans stay with them.</p>
        {may("give") && c.state !== "started" ? <button className="link danger" onClick={() => take(c)}>Withdraw this plan</button> : null}
      </div>
    </Dialog>
  );
}

export function Give() {
  const s = useStore(); const kept = useMemo<{ a?: string; b?: string; date?: string }>(() => { try { return JSON.parse(sessionStorage.getItem("give") ?? "{}"); } catch { return {}; } }, []); const [a, setA] = useState(kept.a ?? ""); const [b, setB] = useState(kept.b ?? ""); const [date, setDate] = useState(kept.date ?? ""); const [by, setBy] = useState<"link" | "email">("link"); const [email, setEmail] = useState("");
  const [carer, setCarer] = useState(me(s).id); const [done, setDone] = useState<Couple | null>(null); const [tried, setTried] = useState(false);
  const left = ALLOWANCE - s.couples.length; const ok = a.trim() && b.trim() && (by === "link" || MAIL.test(email.trim())) && !(date && date < TODAY);
  useEffect(() => { try { if (done) sessionStorage.removeItem("give"); else sessionStorage.setItem("give", JSON.stringify({ a, b, date })); } catch { /* private window */ } }, [a, b, date, done]);
  const again = () => { setDone(null); setA(""); setB(""); setDate(""); setEmail(""); setBy("link"); setTried(false); setTimeout(() => document.getElementById("ga")?.focus()); }; const isDone = useRef(false); isDone.current = !!done;
  useEffect(() => { const f = () => { if (isDone.current) again(); }; addEventListener("give-again", f); return () => removeEventListener("give-again", f); }, []);
  const twin = a.trim() && b.trim() ? s.couples.find((c) => { const x = [plain(c.a), plain(c.b)].sort().join(), y = [plain(a), plain(b)].sort().join(); return x === y && !(c.date && c.date < TODAY); }) : undefined;
  const clash = date ? s.couples.filter((c) => c.date === date) : [];
  const names = a || b ? `${a.trim() || "…"} & ${b.trim() || "…"}` : "Their names";
  const give = () => { setTried(true); if (!ok || left < 1) return; const c: Couple = { id: `n${uid().slice(0, 4)}`, a: a.trim(), b: b.trim(), date: date || null, state: "waiting", given: TODAY, by, carer, email: by === "email" ? email.trim() : "" }; act((x) => ({ couples: [...x.couples, c] }), `gave a plan|${c.id}`); justGave(c.date); setDone(c); };
  return (
    <div className="page give">
      <div className="give-form">
        {done ? (
          <div className="given" role="status">
            <h1>Ready for {pair(done)}</h1>
            <p className="lead">{done.by === "link" ? "Give them this link. It opens the envelope, and the plan becomes theirs." : `On its way to ${email}. If it does not arrive, give them this link.`}</p>
            <div className="copyline"><code>{linkFor(done)}</code><button className="btn primary" data-autofocus onClick={async () => say((await copy(linkFor(done))) ? "Link copied." : "Your browser blocked copying. Select the link and copy it by hand.")}><Icon name="copy" />Copy link</button></div>
            <div className="row"><button className="btn" onClick={again}>Give another</button><button className="btn" onClick={() => go(done.date && done.date <= YEAR_END ? "home" : `couples-${done.id}`)}>{done.date && done.date <= YEAR_END ? "See it in your year" : "See their row"}</button></div>
            <p className="fine">{left} plans left this year.</p>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); give(); }} noValidate>
            <h1>Give a plan</h1>
            <p className="lead">A private wedding plan with your seal on it, and your room layouts inside.</p>
            <div className="pairs"><label>First name<input id="ga" maxLength={40} autoComplete="off" value={a} onChange={(e) => setA(e.target.value)} autoFocus aria-invalid={tried && !a.trim()} /></label><span aria-hidden="true">&</span><label>First name<input id="gb" maxLength={40} autoComplete="off" value={b} onChange={(e) => setB(e.target.value)} aria-invalid={tried && !b.trim()} /></label></div>
            {tried && !(a.trim() && b.trim()) ? <p className="err">Add both first names. They go on the envelope.</p> : null}
            {twin ? <p className="note"><Icon name="alert" /><span>{pair(twin)} already have a plan{twin.date ? `, for ${short(twin.date)}` : ""}. <button type="button" className="link" onClick={() => go(`couples-${twin.id}`)}>Open it</button></span></p> : null}
            <label><span>Wedding date <em>if you know it</em></span><input id="gd" type="date" value={date} min={TODAY} onChange={(e) => setDate(e.target.value)} /></label>
            {date && date < TODAY ? <p className="err">That date has passed.</p> : null}
            {clash.length ? <p className="note"><Icon name="alert" />{clash.map(pair).join(" and ")} have that date too.</p> : null}
            <fieldset><legend>How it reaches them</legend><Seg label="How it reaches them" value={by} onChange={setBy} options={[{ id: "link", label: "I will give them a link" }, { id: "email", label: "Email it" }]} /></fieldset>
            {by === "email" ? <label>Their email<input id="ge" type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={tried && !MAIL.test(email.trim())} /></label> : null}
            {by === "email" && tried && !MAIL.test(email.trim()) ? <p className="err">{email.trim() ? "That is not an email address." : "Add their email address."}</p> : null}
            <label>Looked after by<select id="gc" value={carer} onChange={(e) => setCarer(e.target.value)}>{s.people.filter((p) => p.role !== "viewer").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <div className="row"><button className="btn primary big" type="submit" disabled={left < 1}>Seal it</button><span className="muted">{left < 1 ? `All ${ALLOWANCE} are given for this year.` : `${left - 1} left after this one`}</span></div>
          </form>
        )}
      </div>
      <div className="give-stage" data-sealed={!!done}><Envelope names={names} date={date ? `${weekday(date)} ${show(date)}` : undefined} from={`From ${VENUE}`} spec={s.sealLive} open={!done} stamp={done?.id} width={680} /></div>
    </div>
  );
}
