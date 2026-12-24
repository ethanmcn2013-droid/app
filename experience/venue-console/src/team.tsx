import { useState } from "react";
import { ACTIONS, between, can, plus, ROLES, roleOf, short, show, TODAY, VENUE, type Invite, type Person, type Role } from "./data";
import { act, go, may, me, plain, say, set, useRoute, useStore } from "./store";
import { pair, theirs } from "./home";
import { uid } from "./room";
import { Avatar, copy, Dialog, Icon, Menu, Seg, Switch } from "./ui";

const seen = (d: string) => { const n = between(d, TODAY); return n < 1 ? "Today" : n === 1 ? "Yesterday" : n < 14 ? `${n} days ago` : short(d); };

export function Team() {
  /** Most of the record is the team. A final number comes from the couple themselves. */
  const by = (who: string, gone: string) => { const c = who.startsWith("couple:") && s.couples.find((x) => x.id === who.slice(7)); return who.startsWith("couple:") ? (c && may("couples") ? pair(c) : "A couple") : s.people.find((p) => p.id === who)?.name ?? gone; };
  const s = useStore(); const route = useRoute(); const arg = route.split("-")[1]; const [q, setQ] = useState(""); const [tab, setTab] = useState<"people" | "roles" | "record">("people");
  const [inviting, setInviting] = useState(false); const mine = me(s); const manage = may("team"); const open = s.people.find((p) => p.id === arg);
  const rows = s.people.filter((p) => plain(`${p.name} ${p.email} ${roleOf(p.role).label}`).includes(plain(q)));
  const owners = s.people.filter((p) => p.role === "owner" && !p.paused).length;
  return (
    <div className="page">
      <header className="page-head"><div><h1>{s.people.length} people look after {VENUE}</h1><p className="lead">{s.invites.length ? `${s.invites.length} invited and not here yet.` : "Nobody is waiting to join."}</p></div>{manage ? <button className="btn primary big" onClick={() => setInviting(true)}><Icon name="plus" />Invite people</button> : null}</header>
      <div className="bar"><Seg label="Team" value={tab} onChange={setTab} options={[{ id: "people", label: "People" }, { id: "roles", label: "What each role can do" }, { id: "record", label: "Record" }]} />{tab === "people" ? <label className="find"><Icon name="search" /><input id="tq" type="search" placeholder="Find someone" aria-label="Find someone" value={q} onChange={(e) => setQ(e.target.value)} /></label> : null}</div>
      {tab === "people" ? <>
        <table className="table-list people">
          <thead><tr><th>Person</th><th>Role</th><th>Couples</th><th>Last here</th><th>{may("couples") ? <><span className="ahead-title">Weddings, by week</span><span className="ahead" aria-label="Weddings in the next 8 weeks">{Array.from({ length: 8 }, (_, n) => <span key={n}>{n % 2 ? "" : short(plus(TODAY, n * 7))}</span>)}</span></> : null}</th><th><span className="sr">Actions</span></th></tr></thead>
          <tbody>
            {rows.map((p) => <tr key={p.id} data-paused={p.paused} onClick={() => go(`team-${p.id}`)}>
              <td><span className="person"><Avatar name={p.name} size={36} /><span><button className="name" onClick={(e) => { e.stopPropagation(); go(`team-${p.id}`); }}>{p.name}{p.id === mine.id ? <em> you</em> : null}</button><small>{p.email}</small></span></span></td>
              <td>{roleOf(p.role).label}</td><td>{p.role === "viewer" ? <small>None</small> : s.couples.filter((c) => c.carer === p.id && (!c.date || c.date >= TODAY)).length}</td><td>{p.paused ? <span className="state" data-state="paused"><i />Paused</span> : <span className="last">{seen(p.seen)}{p.twoStep ? null : <small>Signs in with one step</small>}</span>}</td>
              <td>{may("couples") && p.role !== "viewer" ? <Ahead id={p.id} /> : null}</td><td className="end"><Icon name="right" /></td>
            </tr>)}
            {!q ? s.invites.map((i) => <InviteRow key={i.id} i={i} manage={manage} />) : null}
          </tbody>
        </table>
        {!rows.length ? <div className="empty-big"><h2>Nobody by that name</h2><button className="btn" onClick={() => setQ("")}>Show everyone</button></div> : null}
        <section className="rules"><h2>Signing in</h2>
          {manage ? <><Switch on={s.twoStepAll} label="Everyone signs in with two steps" note={s.twoStepAll ? "Anyone on one step sets up the second the next time they sign in." : `${s.people.filter((p) => !p.twoStep).length} people use one step today.`} onChange={(v) => act(() => ({ twoStepAll: v }), v ? "asked everyone for two steps" : "stopped asking for two steps", v ? "Two steps for everyone, from their next sign-in." : "Two steps is optional again.")} />
            <Switch on={s.domainJoin} label="People with a glenmara.example email can ask to join" note="An owner or manager still lets each one in." onChange={(v) => act(() => ({ domainJoin: v }), v ? "let staff ask to join" : "stopped staff asking to join", v ? "Staff can ask to join from the sign-in page." : "Joining is by invitation only.")} /></> : <p className="muted">An owner or manager looks after these.</p>}
        </section>
      </> : null}
      {tab === "roles" ? <div className="scroll"><table className="matrix"><thead><tr><th />{ROLES.map((r) => <th key={r.id}><strong>{r.label}</strong><small>{r.line}</small></th>)}</tr></thead><tbody>{ACTIONS.map((a) => <tr key={a.id}><th scope="row">{a.label}</th>{ROLES.map((r) => { const y = a.id === "activity" || can(r.id, a.id); return <td key={r.id} data-yes={y}>{y ? <Icon name="check" size={18} /> : null}<span className="sr">{y ? "Yes" : "No"}</span></td>; })}</tr>)}</tbody></table><p className="fine">No role can open a couple’s plan. That is not a setting.</p></div> : null}
      {tab === "record" ? <ul className="record">{s.log.slice(0, 40).map((l) => <li key={l.id}><Avatar name={by(l.who, "Former member")} size={28} /><p><strong>{by(l.who, "Someone who has left")}</strong> {l.what.split("|")[0]}{(() => { const c = may("couples") && s.couples.find((y) => y.id === l.what.split("|")[1]); return c ? ` ${l.what.split("|")[2] ?? "to"} ${pair(c)}` : ""; })()}</p><small>{seen(l.on)}</small></li>)}</ul> : null}
      {inviting ? <InviteDialog onClose={() => setInviting(false)} /> : null}
      {open ? <PersonDrawer p={open} owners={owners} /> : null}
    </div>
  );
}

function InviteRow({ i, manage }: { i: Invite; manage: boolean }) {
  const left = 7 - between(i.sent, TODAY);
  return <tr data-invite><td><span className="person"><Avatar name="" off size={36} /><span><span className="name">{i.email}</span><small>Invited {seen(i.sent).toLowerCase()}</small></span></span></td><td>{roleOf(i.role).label}</td><td /><td><small>{left > 0 ? `Link works for ${left} more days` : "Link has run out"}</small></td><td>{manage ? <button className="link" onClick={() => go(`join-${i.id}`)}>See what they see</button> : null}</td>
    <td className="end">{manage ? <Menu label={`More for ${i.email}`} items={[{ label: "Send again", icon: "mail", run: () => act((x) => ({ invites: x.invites.map((y) => (y.id === i.id ? { ...y, sent: TODAY } : y)) }), `invited ${i.email} again`, "Sent again. The link works for 7 days.") }, { label: "Copy the link", icon: "link", run: async () => say((await copy(`venues.signalstudio.ie/join/sample-${i.id}`)) ? "Link copied." : "Your browser blocked copying.") }, { label: "Cancel the invitation", icon: "bin", danger: true, run: () => act((x) => ({ invites: x.invites.filter((y) => y.id !== i.id) }), `cancelled the invitation to ${i.email}`, "Invitation cancelled.") }]}><Icon name="more" /></Menu> : null}</td></tr>;
}

function RolePick({ value, onChange, owners }: { value: Role; onChange: (r: Role) => void; owners: boolean }) {
  return <div className="roles" role="radiogroup" aria-label="Role">{ROLES.map((r) => <button key={r.id} type="button" role="radio" aria-checked={value === r.id} disabled={r.id === "owner" && !owners} onClick={() => onChange(r.id)}><i /><span><strong>{r.label}</strong><small>{r.id === "owner" && !owners ? "Only an owner can add another owner." : r.line}</small></span></button>)}</div>;
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const s = useStore(); const [text, setText] = useState(""); const [role, setRole] = useState<Role>("coordinator"); const [tried, setTried] = useState(false);
  const list = [...new Set(text.toLowerCase().split(/[\s,;]+/).filter(Boolean))]; const good = list.filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)); const here = good.filter((e) => s.people.some((p) => p.email === e) || s.invites.some((i) => i.email === e)); const fresh = good.filter((e) => !here.includes(e)); const bad = list.filter((e) => !good.includes(e));
  const send = () => { setTried(true); if (!fresh.length || bad.length) return; act((x) => ({ invites: [...x.invites, ...fresh.map((email) => ({ id: uid(), email, role, by: x.me, sent: TODAY }))] }), `invited ${fresh.length === 1 ? fresh[0] : `${fresh.length} people`} as ${role === "owner" ? "an owner" : `a ${role}`}`, fresh.length === 1 ? `Invited ${fresh[0]}.` : `Invited ${fresh.length} people.`); onClose(); };
  return <Dialog title="Invite people" onClose={onClose}><form className="dialog-body" noValidate onSubmit={(e) => { e.preventDefault(); send(); }}>
    <label>Work emails<textarea id="iv" data-autofocus rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="One or several, with a space between" aria-invalid={tried && (!fresh.length || !!bad.length)} /></label>
    {tried && bad.length ? <p className="err">{bad.join(", ")} {bad.length > 1 ? "are" : "is"} not an email address.</p> : tried && !list.length ? <p className="err">Add at least one email.</p> : null}{here.length ? <p className="note"><Icon name="check" />{here.join(", ")} {here.length > 1 ? "are" : "is"} on the team or invited already.</p> : null}
    <RolePick value={role} onChange={setRole} owners={may("owners")} />
    <div className="row end"><button className="btn" type="button" onClick={onClose}>Cancel</button><button className="btn primary">{fresh.length > 1 ? `Invite ${fresh.length} people` : "Send invitation"}</button></div>
  </form></Dialog>;
}

function PersonDrawer({ p, owners }: { p: Person; owners: number }) {
  const s = useStore(); const mine = me(s); const manage = may("team") && (p.role !== "owner" || may("owners")); const lastOwner = p.role === "owner" && !p.paused && owners <= 1; const theirs = s.couples.filter((c) => c.carer === p.id && (!c.date || c.date >= TODAY)); const others = s.people.filter((x) => x.id !== p.id && x.role !== "viewer" && !x.paused);
  const [removing, setRemoving] = useState(false); const [to, setTo] = useState(""); const first = p.name.split(" ")[0]!;
  const role = (r: Role) => { if (lastOwner && r !== "owner") { say("A venue always keeps one owner. Make someone else an owner first."); return; } if (r === "viewer" && theirs.length) { say(`${first} looks after ${theirs.length} couples. Give them to someone else first.`); return; } act((x) => ({ people: x.people.map((y) => (y.id === p.id ? { ...y, role: r } : y)) }), `made ${p.name} ${r === "owner" ? "an owner" : `a ${r}`}`, `${first} is now ${r === "owner" ? "an owner" : `a ${r}`}.`); };
  const remove = () => { act((x) => ({ people: x.people.filter((y) => y.id !== p.id), couples: x.couples.map((c) => (c.carer === p.id ? { ...c, carer: to } : c)) }), `removed ${p.name}`, `${p.name} no longer has access.`); go("team"); };
  return <Dialog side title={p.name} onClose={() => go("team")}><div className="drawer-body">
    <div className="person big"><Avatar name={p.name} size={56} /><span><strong>{p.email}</strong><small>Here since {show(p.joined)}. Last here {seen(p.seen).toLowerCase()}.{p.outOn ? ` Signed out everywhere ${seen(p.outOn).toLowerCase()}.` : ""}</small></span></div>
    <h3>Role</h3>{manage ? <RolePick value={p.role} onChange={role} owners={may("owners")} /> : <p>{roleOf(p.role).label}. {roleOf(p.role).line}</p>}{lastOwner ? <p className="note"><Icon name="alert" />The only owner. Add another before changing this.</p> : null}
    {p.role !== "viewer" && may("couples") ? <><h3>Looks after {theirs.length} couples</h3><ul className="mini">{theirs.map((c) => <li key={c.id}><button className="link" onClick={() => go(`couples-${c.id}`)}>{c.a} & {c.b}</button><small>{c.date ? short(c.date) : ""}</small></li>)}</ul></> : null}
    {manage && p.id !== mine.id ? <><h3>Access</h3><div className="row"><button className="btn" onClick={() => act((x) => ({ people: x.people.map((y) => (y.id === p.id ? { ...y, outOn: TODAY } : y)) }), `signed ${p.name} out everywhere`, `${first} is signed out on every device.`)}>Sign out everywhere</button><button className="btn" disabled={lastOwner} onClick={() => act((x) => ({ people: x.people.map((y) => (y.id === p.id ? { ...y, paused: !p.paused } : y)) }), `${p.paused ? "gave access back to" : "paused"} ${p.name}`, p.paused ? `${first} can sign in again.` : `${first} cannot sign in until you turn it back on.`)}>{p.paused ? "Give access back" : "Pause access"}</button></div>
      {removing ? <div className="callout" data-hot="true" ref={(e) => { e?.scrollIntoView({ block: "nearest" }); }}><strong>Remove {p.name}?</strong><p>They lose access straight away. Everything they did stays on the record.</p>{theirs.length ? <label>Give their {theirs.length} couples to<select id="to" value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose someone</option>{others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label> : null}<div className="row"><button className="btn danger-fill" disabled={!!theirs.length && !to} onClick={remove}>Remove {first}</button><button className="btn" onClick={() => setRemoving(false)}>Cancel</button></div></div> : <button className="link danger" disabled={lastOwner} onClick={() => setRemoving(true)}>Remove from {VENUE}</button>}</> : null}
  </div></Dialog>;
}

/** Eight weeks from today, one square a week, with a ring for every wedding this person looks after. It shows who is stretched before they say so. */
function Ahead({ id }: { id: string }) {
  const s = useStore(); const weeks = Array.from({ length: 8 }, (_, n) => ({ n, on: s.couples.filter((c) => c.carer === id && c.date && c.date >= plus(TODAY, n * 7) && c.date < plus(TODAY, n * 7 + 7)) })); const total = weeks.reduce((k, w) => k + w.on.length, 0);
  return <span className="ahead" role="group" aria-label={total ? `${total} weddings in the next 8 weeks` : "No weddings in the next 8 weeks"}>{weeks.map((w) => <span key={w.n}>{w.on.length ? w.on.map((c) => <button key={c.id} aria-label={`${c.a} & ${c.b}, ${short(c.date!)}`} onClick={(e) => { e.stopPropagation(); go(`couples-${c.id}`); }}><b /><em role="presentation"><strong>{c.a} & {c.b}</strong>{short(c.date!)}, {theirs(s, c)?.snap.name ?? "no room yet"}</em></button>) : <i />}</span>)}</span>;
}
export const actAs = (id: string) => { set({ me: id }); };
export const inviteDays = (i: Invite) => plus(i.sent, 7);
