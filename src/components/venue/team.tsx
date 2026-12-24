import { useEffect, useRef, useState } from "react";
import { plus } from "@/lib/venue-console/days";
import { recordLine } from "@/lib/venue-console/record";
import { uid } from "@/lib/venue-console/room";
import { can, ROLES, roleOf, type Action, type Invite, type Person, type Role } from "@/lib/venue-console/types";
import { married, pair, theirs } from "./couple";
import { between, MAIL, plain, plural, seen, short, show } from "./dates";
import { Dialog } from "./dialog";
import { LinkLine } from "./link";
import { TODAY, VENUE } from "./live";
import { partsOf } from "./route";
import { act, go, may, me, say, useRoute, useStore } from "./store";
import { Avatar, Icon, Menu, Seg } from "./ui";
import { ask } from "./wire";

const INVITE_DAYS = 7;
const ACTIONS: { id: Action | "activity"; label: string }[] = [
  { id: "activity", label: "See activity and published layouts" },
  { id: "couples", label: "See the couples" },
  { id: "give", label: "Give and withdraw plans" },
  { id: "draft", label: "Draft room layouts" },
  { id: "publish", label: "Publish layouts to couples" },
  { id: "seal", label: "Change the seal" },
  { id: "team", label: "Invite and manage people" },
  { id: "owners", label: "Add, change and remove owners" },
];
type Links = { email: string; link: string }[];
const daysLeft = (i: Invite) => INVITE_DAYS - between(i.sent, TODAY);

export function Team() {
  /** Most of the record is the team. A final number comes from the couple themselves. */
  const by = (who: string, gone: string) => {
    const c = who.startsWith("couple:") && s.couples.find((x) => x.id === who.slice(7));
    return who.startsWith("couple:")
      ? c && may("couples")
        ? pair(c)
        : "A couple"
      : (s.people.find((p) => p.id === who)?.name ?? gone);
  };
  const s = useStore();
  const [, arg] = partsOf(useRoute());
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"people" | "roles" | "record">("people");
  const [inviting, setInviting] = useState(false);
  const [links, setLinks] = useState<Links | null>(null);
  const mine = me(s);
  const manage = may("team");
  const open = s.people.find((p) => p.id === arg);
  const rows = s.people.filter((p) => plain(`${p.name} ${p.email} ${roleOf(p.role).label}`).includes(plain(q)));
  const owners = s.people.filter((p) => p.role === "owner" && !p.paused).length;
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>
            {s.people.length === 1 ? "You look" : `${s.people.length} people look`} after {VENUE}
          </h1>
          <p className="lead">
            {s.invites.length
              ? `${s.invites.length} invited and not here yet.`
              : s.people.length === 1
                ? "Invite whoever gives plans or sets out the rooms with you. Each person has a role."
                : "Nobody is waiting to join."}
          </p>
        </div>
        {manage ? (
          <button className="btn primary big" onClick={() => setInviting(true)}>
            <Icon name="plus" />
            Invite people
          </button>
        ) : null}
      </header>
      <div className="bar">
        <Seg
          label="Team"
          value={tab}
          onChange={setTab}
          options={[
            { id: "people", label: "People" },
            { id: "roles", label: "What each role can do" },
            { id: "record", label: "Record" },
          ]}
        />
        {tab === "people" ? (
          <label className="find">
            <Icon name="search" />
            <input
              id="tq"
              type="search"
              placeholder="Find someone"
              aria-label="Find someone"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
        ) : null}
      </div>
      {tab === "people" ? (
        <>
          <table className="table-list people">
            <thead>
              <tr>
                <th>Person</th>
                <th>Role</th>
                <th>Couples</th>
                <th>Last here</th>
                <th>
                  {may("couples") ? (
                    <>
                      <span className="ahead-title">Weddings, by week</span>
                      <span className="ahead" aria-label="Weddings in the next 8 weeks">
                        {Array.from({ length: 8 }, (_, n) => (
                          <span key={n}>{n % 2 ? "" : short(plus(TODAY, n * 7))}</span>
                        ))}
                      </span>
                    </>
                  ) : null}
                </th>
                <th>
                  <span className="sr">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} data-paused={p.paused} onClick={() => go(`team-${p.id}`)}>
                  <td>
                    <span className="person">
                      <Avatar name={p.name} size={36} />
                      <span>
                        <button
                          className="name"
                          onClick={(e) => {
                            e.stopPropagation();
                            go(`team-${p.id}`);
                          }}
                        >
                          {p.name}
                          {p.id === mine.id ? <em> you</em> : null}
                        </button>
                        <small>{p.email}</small>
                      </span>
                    </span>
                  </td>
                  <td>{roleOf(p.role).label}</td>
                  <td>
                    {p.role === "viewer" ? (
                      <small>None</small>
                    ) : (
                      s.couples.filter((c) => c.carer === p.id && !married(c)).length
                    )}
                  </td>
                  <td>
                    {p.paused ? (
                      <span className="state" data-state="paused">
                        <i />
                        Paused
                      </span>
                    ) : (
                      <span className="last">{seen(p.seen)}</span>
                    )}
                  </td>
                  <td>{may("couples") && p.role !== "viewer" ? <Ahead id={p.id} /> : null}</td>
                  <td className="end">
                    <Icon name="right" />
                  </td>
                </tr>
              ))}
              {!q ? s.invites.map((i) => <InviteRow key={i.id} i={i} manage={manage} show={setLinks} />) : null}
            </tbody>
          </table>
          {!rows.length ? (
            <div className="empty-big">
              <h2>Nobody by that name</h2>
              <button className="btn" onClick={() => setQ("")}>
                Show everyone
              </button>
            </div>
          ) : null}
        </>
      ) : null}
      {tab === "roles" ? (
        <div className="scroll">
          <table className="matrix">
            <thead>
              <tr>
                <th />
                {ROLES.map((r) => (
                  <th key={r.id}>
                    <strong>{r.label}</strong>
                    <small>{r.line}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ACTIONS.map((a) => (
                <tr key={a.id}>
                  <th scope="row">{a.label}</th>
                  {ROLES.map((r) => {
                    const y = a.id === "activity" || can(r.id, a.id);
                    return (
                      <td key={r.id} data-yes={y}>
                        {y ? <Icon name="check" size={18} /> : null}
                        <span className="sr">{y ? "Yes" : "No"}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="fine">No role can open a couple’s plan. That is not a setting.</p>
        </div>
      ) : null}
      {tab === "record" ? (
        <ul className="record">
          {s.log.length ? null : <li className="empty">Nothing has happened yet.</li>}
          {s.log.slice(0, 40).map((l) => (
            <li key={l.id}>
              <Avatar name={by(l.who, "Former member")} size={28} />
              <p>
                <strong>{by(l.who, "Someone who has left")}</strong> {l.what.split("|")[0]}
                {(() => {
                  const c = may("couples") && s.couples.find((y) => y.id === l.what.split("|")[1]);
                  return c ? ` ${l.what.split("|")[2] ?? "to"} ${pair(c)}` : "";
                })()}
              </p>
              <small>{seen(l.on)}</small>
            </li>
          ))}
        </ul>
      ) : null}
      {inviting ? <InviteDialog onClose={() => setInviting(false)} /> : null}
      {links ? (
        <Dialog title="A new link" onClose={() => setLinks(null)}>
          <InviteLinks links={links} onDone={() => setLinks(null)} />
        </Dialog>
      ) : null}
      {open ? <PersonDrawer p={open} owners={owners} /> : null}
    </div>
  );
}

function InviteRow({ i, manage, show }: { i: Invite; manage: boolean; show: (l: Links) => void }) {
  const left = daysLeft(i);
  // Only an owner can ask someone to be an owner, or take that back.
  const mine = manage && (i.role !== "owner" || may("owners"));
  return (
    <tr data-invite>
      <td>
        <span className="person">
          <Avatar name="" off size={36} />
          <span>
            <span className="name">{i.email}</span>
            <small>Invited {seen(i.sent).toLowerCase()}</small>
          </span>
        </span>
      </td>
      <td>{roleOf(i.role).label}</td>
      <td />
      <td>
        <small>{left > 0 ? `Link works for ${left} more ${left === 1 ? "day" : "days"}` : "Link has run out"}</small>
      </td>
      <td></td>
      <td className="end">
        {mine ? (
          <Menu
            label={`More for ${i.email}`}
            items={[
              {
                label: "Make a new link",
                icon: "link",
                run: async () => {
                  const reply = await ask({ do: "invite_link", id: i.id });
                  if (!reply.ok || !reply.made?.links) return;
                  act(
                    (x) => ({ invites: x.invites.map((y) => (y.id === i.id ? { ...y, sent: TODAY } : y)) }),
                    recordLine("invite_link", {}, null),
                  );
                  show(reply.made.links);
                },
              },
              {
                label: "Cancel the invitation",
                icon: "bin",
                danger: true,
                run: () =>
                  act(
                    (x) => ({ invites: x.invites.filter((y) => y.id !== i.id) }),
                    recordLine("invite_cancelled", {}, null),
                    "Invitation cancelled. Its link no longer works.",
                    { do: "invite_cancel", id: i.id },
                  ),
              },
            ]}
          >
            <Icon name="more" />
          </Menu>
        ) : null}
      </td>
    </tr>
  );
}

function RolePick({ value, onChange, owners }: { value: Role; onChange: (r: Role) => void; owners: boolean }) {
  return (
    <div className="roles" role="radiogroup" aria-label="Role">
      {ROLES.map((r) => (
        <button
          key={r.id}
          type="button"
          role="radio"
          aria-checked={value === r.id}
          disabled={r.id === "owner" && !owners}
          onClick={() => onChange(r.id)}
        >
          <i />
          <span>
            <strong>{r.label}</strong>
            <small>{r.id === "owner" && !owners ? "Only an owner can add another owner." : r.line}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

/** Shown once: only a fingerprint of each link is kept, so nobody can look it up again. */
function InviteLinks({ links, onDone }: { links: Links; onDone: () => void }) {
  return (
    <div className="dialog-body">
      <p className="lead">
        {links.length === 1 ? "It works" : "Each one works"} for {INVITE_DAYS} days, and only for that address. We
        cannot show {links.length === 1 ? "it" : "them"} again, so copy {links.length === 1 ? "it" : "them"} now.
      </p>
      <ul className="invite-links">
        {links.map((l, n) => (
          <li key={l.email}>
            <strong>{l.email}</strong>
            <LinkLine link={l.link} label="Copy" autoFocus={!n} />
          </li>
        ))}
      </ul>
      <div className="row end">
        <button className="btn" onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}

const MOST = 20;
function InviteDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [text, setText] = useState("");
  const [role, setRole] = useState<Role>("coordinator");
  const [tried, setTried] = useState(false);
  const list = [
    ...new Set(
      text
        .toLowerCase()
        .split(/[\s,;]+/)
        .filter(Boolean),
    ),
  ];
  const good = list.filter((e) => MAIL.test(e));
  const here = good.filter(
    (e) => s.people.some((p) => p.email.toLowerCase() === e) || s.invites.some((i) => i.email === e && daysLeft(i) > 0),
  );
  const fresh = good.filter((e) => !here.includes(e));
  const bad = list.filter((e) => !good.includes(e));
  const [busy, setBusy] = useState(false);
  const [links, setLinks] = useState<Links | null>(null);
  const many = fresh.length > MOST;
  const send = async () => {
    setTried(true);
    if (!fresh.length || bad.length || many || busy) return;
    setBusy(true);
    const reply = await ask({ do: "invite", emails: fresh, role });
    setBusy(false);
    if (!reply.ok || !reply.made?.links) return;
    const made = reply.made.links;
    // These rows stand in until the panel closes, when the server's own take their place.
    act(
      (x) => ({
        invites: [
          ...x.invites.filter((i) => !made.some((m) => m.email === i.email)),
          ...made.map(({ email }) => ({ id: uid(), email, role, by: x.me, sent: TODAY })),
        ],
      }),
      recordLine("invited", { n: made.length, role }, null),
    );
    setLinks(made);
  };
  if (links)
    return (
      <Dialog title={links.length === 1 ? "Give them this link" : "Give each of them their link"} onClose={onClose}>
        <InviteLinks links={links} onDone={onClose} />
      </Dialog>
    );
  return (
    <Dialog title="Invite people" onClose={onClose}>
      <form
        className="dialog-body"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label>
          Work emails
          <textarea
            id="iv"
            data-autofocus
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="One or several, with a space between"
            aria-invalid={tried && (!fresh.length || !!bad.length)}
          />
        </label>
        {tried && bad.length ? (
          <p className="err">
            {bad.join(", ")} {bad.length > 1 ? "are" : "is"} not an email address.
          </p>
        ) : tried && !list.length ? (
          <p className="err">Add at least one email.</p>
        ) : many ? (
          <p className="err">Up to {MOST} at a time.</p>
        ) : null}
        {here.length ? (
          <p className="note">
            <Icon name="check" />
            {here.join(", ")} {here.length > 1 ? "are" : "is"} on the team or invited already.
          </p>
        ) : null}
        <RolePick value={role} onChange={setRole} owners={may("owners")} />
        <div className="row end">
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" aria-busy={busy || undefined}>
            {busy ? "Making links" : fresh.length > 1 ? `Make ${fresh.length} links` : "Make their link"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function PersonDrawer({ p, owners }: { p: Person; owners: number }) {
  const s = useStore();
  const mine = me(s);
  const manage = may("team") && (p.role !== "owner" || may("owners"));
  const lastOwner = p.role === "owner" && !p.paused && owners <= 1;
  const couples = s.couples.filter((c) => c.carer === p.id && !married(c));
  const others = s.people.filter((x) => x.id !== p.id && x.role !== "viewer" && !x.paused);
  const [removing, setRemoving] = useState(false);
  const [to, setTo] = useState("");
  const warning = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (removing) warning.current?.scrollIntoView({ block: "nearest" });
  }, [removing]);
  const first = p.name.split(" ")[0]!;
  const role = (r: Role) => {
    if (lastOwner && r !== "owner") {
      say("A venue always keeps one owner. Make someone else an owner first.");
      return;
    }
    if (r === "viewer" && couples.length) {
      say(`${first} looks after ${plural(couples.length, "couple")}. Give those to someone else first.`);
      return;
    }
    act(
      (x) => ({ people: x.people.map((y) => (y.id === p.id ? { ...y, role: r } : y)) }),
      recordLine("role_changed", { role: r }, null),
      `${first} is now ${r === "owner" ? "an owner" : `a ${r}`}.`,
      { do: "member_role", id: p.id, role: r },
    );
  };
  const remove = () => {
    act(
      (x) => ({
        people: x.people.filter((y) => y.id !== p.id),
        couples: x.couples.map((c) => (c.carer === p.id ? { ...c, carer: to } : c)),
      }),
      recordLine("removed", {}, null),
      `${p.name} no longer has access.`,
      { do: "member_remove", id: p.id, to },
    );
    go("team");
  };
  return (
    <Dialog side title={p.name} onClose={() => go("team")}>
      <div className="drawer-body">
        <div className="person big">
          <Avatar name={p.name} size={56} />
          <span>
            <strong>{p.email}</strong>
            <small>
              Here since {show(p.joined)}. {p.seen ? `Last here ${seen(p.seen).toLowerCase()}.` : ""}
            </small>
          </span>
        </div>
        <h3>Role</h3>
        {manage ? (
          <RolePick value={p.role} onChange={role} owners={may("owners")} />
        ) : (
          <p>
            {roleOf(p.role).label}. {roleOf(p.role).line}
          </p>
        )}
        {lastOwner ? (
          <p className="note">
            <Icon name="alert" />
            The only owner. Add another before changing this.
          </p>
        ) : null}
        {p.role !== "viewer" && may("couples") ? (
          <>
            <h3>Looks after {couples.length ? plural(couples.length, "couple") : "nobody yet"}</h3>
            <ul className="mini">
              {couples.map((c) => (
                <li key={c.id}>
                  <button className="link" onClick={() => go(`couples-${c.id}`)}>
                    {c.a} & {c.b}
                  </button>
                  <small>{c.date ? short(c.date) : ""}</small>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {manage && p.id !== mine.id ? (
          <>
            <h3>Access</h3>
            <div className="row">
              <button
                className="btn"
                disabled={lastOwner}
                onClick={() =>
                  act(
                    (x) => ({ people: x.people.map((y) => (y.id === p.id ? { ...y, paused: !p.paused } : y)) }),
                    recordLine(p.paused ? "unpaused" : "paused", {}, null),
                    p.paused
                      ? `${first} can open the console again.`
                      : `${first} cannot open the console until you turn it back on.`,
                    { do: "member_pause", id: p.id, on: !p.paused },
                  )
                }
              >
                {p.paused ? "Give access back" : "Pause access"}
              </button>
            </div>
            {removing ? (
              <div className="callout" data-hot="true" ref={warning}>
                <strong>Remove {p.name}?</strong>
                <p>They lose access straight away. Everything they did stays on the record.</p>
                {couples.length ? (
                  <label>
                    Give their {couples.length === 1 ? "couple" : `${couples.length} couples`} to
                    <select id="to" value={to} onChange={(e) => setTo(e.target.value)}>
                      <option value="">Choose someone</option>
                      {others.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <div className="row">
                  <button className="btn danger-fill" disabled={!!couples.length && !to} onClick={remove}>
                    Remove {first}
                  </button>
                  <button className="btn" onClick={() => setRemoving(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button className="link danger" disabled={lastOwner} onClick={() => setRemoving(true)}>
                Remove from {VENUE}
              </button>
            )}
          </>
        ) : null}
      </div>
    </Dialog>
  );
}

/** Eight weeks from today, one square a week, with a ring for every wedding this person looks after. It shows who is stretched before they say so. */
function Ahead({ id }: { id: string }) {
  const s = useStore();
  const weeks = Array.from({ length: 8 }, (_, n) => ({
    n,
    on: s.couples.filter(
      (c) => c.carer === id && c.date && c.date >= plus(TODAY, n * 7) && c.date < plus(TODAY, n * 7 + 7),
    ),
  }));
  const total = weeks.reduce((k, w) => k + w.on.length, 0);
  return (
    <span
      className="ahead"
      role="group"
      aria-label={total ? `${plural(total, "wedding")} in the next 8 weeks` : "No weddings in the next 8 weeks"}
    >
      {weeks.map((w) => (
        <span key={w.n}>
          {w.on.length ? (
            w.on.map((c) => (
              <button
                key={c.id}
                aria-label={`${c.a} & ${c.b}, ${short(c.date!)}`}
                onClick={(e) => {
                  e.stopPropagation();
                  go(`couples-${c.id}`);
                }}
              >
                <b />
                <em role="presentation">
                  <strong>
                    {c.a} & {c.b}
                  </strong>
                  {short(c.date!)}, {theirs(s, c)?.snap.name ?? "no room yet"}
                </em>
              </button>
            ))
          ) : (
            <i />
          )}
        </span>
      ))}
    </span>
  );
}
