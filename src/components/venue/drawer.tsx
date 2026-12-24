import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Couple, Layout } from "@/lib/venue-console/types";
import { recordLine } from "@/lib/venue-console/record";
import { seatsIn, uid } from "@/lib/venue-console/room";
import { askable, askFor, away, dueBy, married, onDay, pair, roomTalk, theirs } from "./couple";
import { MAIL, plural, short, show, weekday } from "./dates";
import { Dialog } from "./dialog";
import { TODAY } from "./live";
import { PlanDrawing } from "./plan";
import { Sheet } from "./sheet";
import { act, get, go, may, set, useStore, type State } from "./store";
import { Icon } from "./ui";
import { flush, later, saveLayout } from "./wire";
import { wrap } from "./wrapper";

type Theirs = NonNullable<ReturnType<typeof theirs>>;
const day = (d: string) => (d === TODAY ? "today" : short(d));
const onDate = (d: string) => (d === TODAY ? "today" : `on ${short(d)}`);
const change = (id: string, p: Partial<Couple>) => (x: State) => ({
  couples: x.couples.map((y) => (y.id === id ? { ...y, ...p } : y)),
});
/** Those who can look after couples, and whoever does now even if they no longer could. */
const carers = (s: State, now: string) => s.people.filter((p) => (p.role !== "viewer" && !p.paused) || p.id === now);

/** A copy of the room for this couple alone, so the layout everyone else chose is never touched. */
function ownRoom(s: State, c: Couple, t: Theirs) {
  const had = s.layouts.find((x) => x.only === c.id);
  const id = had?.id ?? `p${c.id}`;
  const blank: Omit<Layout, "roomId" | "canMove" | "plan"> = {
    id,
    name: pair(c),
    note: "",
    revision: 0,
    published: null,
    versions: [],
    offered: false,
    only: c.id,
  };
  return {
    had,
    open: () => {
      // Kept here only, and saved with the first change: looking is not changing.
      if (!had)
        set((x) => ({
          layouts: [
            ...x.layouts,
            { ...blank, roomId: t.room.id, canMove: t.snap.canMove, plan: structuredClone(t.snap.plan) },
          ],
        }));
      go(`room-${id}`);
    },
    startFrom: (from: Layout) => {
      const p = from.published!;
      act(
        (x) => ({
          layouts: [
            ...x.layouts.filter((y) => y.id !== id),
            {
              ...blank,
              ...had,
              roomId: from.roomId,
              canMove: p.canMove,
              plan: structuredClone(p.plan),
              guests: undefined,
              hand: false,
            },
          ],
        }),
        null,
        `Started from ${p.name}. ${pair(c)} keep their room until they say yes.`,
        saveLayout(id),
      );
      go(`room-${id}`);
    },
  };
}

export function CoupleDrawer({
  c,
  withdraw,
  link,
}: {
  c: Couple;
  withdraw: (c: Couple) => void;
  link: (c: Couple) => void;
}) {
  const s = useStore();
  const t = theirs(s, c);
  const own = t && ownRoom(s, c, t);
  const talk = roomTalk(s, c);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [paper, setPaper] = useState(false);
  useEffect(() => {
    if (!paper) return;
    const off = () => setPaper(false);
    addEventListener("afterprint", off);
    print();
    return () => removeEventListener("afterprint", off);
  }, [paper]);
  const seats = t ? seatsIn(t.snap.plan) : 0;
  const over = (c.coming ?? 0) - seats;
  return (
    <Dialog side title={pair(c)} onClose={() => go("couples")}>
      <div className="drawer-body">
        {editing ? (
          <Details c={c} onDone={() => setEditing(false)} />
        ) : (
          <>
            {c.state === "waiting" ? (
              <div className="callout">
                <strong>They have not opened it yet.</strong>
                <p>The link works until they use it. Their 18 months start when they open it.</p>
                {may("give") ? (
                  <div className="row">
                    <button className="btn primary" onClick={() => link(c)}>
                      <Icon name="link" />
                      Copy their link
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
            {t ? (
              <div className="shot">
                <PlanDrawing room={t.room} plan={t.snap.plan} carry={`c:${c.id}`} />
              </div>
            ) : (
              <div className="shot none">
                <p>{noRoom(s, c)}</p>
              </div>
            )}
            <div className="when">
              <p>
                {c.date ? (
                  <>
                    <strong>
                      {weekday(c.date)} {show(c.date)}
                    </strong>
                    <span>{away(c.date)}</span>
                  </>
                ) : (
                  <strong>No date yet</strong>
                )}
              </p>
              {t ? (
                <p>
                  <span>
                    {t.snap.name} in {t.room.name}, {seats} seats
                  </span>
                </p>
              ) : null}
            </div>
            {t && c.coming && over > 0 && !talk && !married(c) ? (
              <div className="callout">
                <strong>{plural(over, "chair")} short</strong>
                <p>
                  {c.sent?.n === c.coming ? `They sent ${c.coming} ${onDate(c.sent.on)}` : `${c.coming} are coming`},
                  and their room has {seats}. They say yes before anything moves.
                </p>
                {may("draft") ? (
                  <div className="row">
                    <button className="btn primary" onClick={own!.open}>
                      Set their room for {c.coming}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
            <RoomNews c={c} t={t} talk={talk} />
            <div className="row">
              {t && may("draft") && !married(c) ? (
                <button className="btn" onClick={() => setAsking(true)}>
                  <Icon name="rooms" />
                  Change their room
                </button>
              ) : null}
              {t ? (
                <button className="btn" onClick={() => setPaper(true)}>
                  <Icon name="copy" />
                  Print the room sheet
                </button>
              ) : null}
            </div>
            {paper && t
              ? createPortal(
                  <Sheet
                    couple={c}
                    name={t.snap.name}
                    room={t.room}
                    plan={t.snap.plan}
                    status={
                      c.offer ? "This is the agreed room. A change has been sent and is not agreed yet." : "Agreed"
                    }
                  />,
                  wrap(),
                )
              : null}
            {asking && t ? <WhichRoom c={c} t={t} onClose={() => setAsking(false)} /> : null}
            <Facts c={c} t={t} seats={seats} edit={() => setEditing(true)} />
            <Notes c={c} />
            {may("give") ? (
              <button className="link" onClick={() => setEditing(true)}>
                Edit their details
              </button>
            ) : null}
          </>
        )}
        <p className="fine">
          You see the layout they chose and the final number they send. Their guests, money and plans stay with them.
        </p>
        {may("give") && c.state !== "started" ? (
          <button className="link danger" onClick={() => withdraw(c)}>
            Withdraw this plan
          </button>
        ) : null}
      </div>
    </Dialog>
  );
}
const noRoom = (s: State, c: Couple) => {
  const n = s.layouts.filter((x) => x.offered).length;
  if (c.layout) return "They have chosen a room. Its drawing will be here in a moment.";
  if (married(c)) return "They did not choose a room here.";
  if (!n) return "No room chosen yet. Publish a layout and they will see it in Seating.";
  return `No room chosen yet. They will see your ${n === 1 ? "layout" : `${n} layouts`} in Seating.`;
};

/** Where a change to their room has got to. */
function RoomNews({ c, t, talk }: { c: Couple; t: Theirs | null; talk: ReturnType<typeof roomTalk> }) {
  const s = useStore();
  const offered = s.layouts.find((x) => x.id === c.offer?.id);
  const latest = t?.l.offered ? t.l.published?.version : undefined;
  const newer = latest && latest > t!.snap.version ? latest : 0;
  const agree = () =>
    act(
      change(c.id, { layout: { id: c.offer!.id, version: c.offer!.version, on: TODAY }, offer: undefined }),
      recordLine("offer_yes", {}, c.id),
      `Done. The new room is ${pair(c)}’s.`,
      { do: "offer_yes", id: c.id },
    );
  const takeBack = () =>
    act(
      change(c.id, { offer: undefined }),
      recordLine("offer_back", {}, c.id),
      "Taken back. They keep the room they chose.",
      { do: "offer_back", id: c.id },
    );
  return (
    <>
      {c.offer && offered ? (
        <div className="callout">
          <strong>Waiting for their yes</strong>
          <p>
            {offered.only
              ? "You sent them a changed room"
              : `You asked them to move to version ${c.offer.version} of ${offered.name}`}{" "}
            {onDate(c.offer.on)}. They see it in their Seating page. Until they answer, the room above is still theirs.
          </p>
          <div className="row">
            <button className="btn primary" onClick={agree}>
              They agreed by phone
            </button>
            <button className="btn" onClick={() => go(`preview-ask-${c.id}`)}>
              <Icon name="eye" />
              What they see
            </button>
            <button className="link" onClick={takeBack}>
              Take it back
            </button>
          </div>
        </div>
      ) : talk === "unsent" ? (
        <p className="note">
          <Icon name="alert" />
          You changed their room and have not sent it. The room above is still theirs.
        </p>
      ) : newer ? (
        <p className="note">
          <Icon name="alert" />
          This is their version. Version {newer} is out, and they can move to it when they like.
        </p>
      ) : null}
      {t && !t.l.offered && !t.l.only ? (
        <p className="note">
          <Icon name="alert" />
          You no longer offer this layout. Theirs has not changed.
        </p>
      ) : null}
    </>
  );
}

function WhichRoom({ c, t, onClose }: { c: Couple; t: Theirs; onClose: () => void }) {
  const s = useStore();
  const own = ownRoom(s, c, t),
    had = own.had;
  return (
    <Dialog title="Which room?" wide onClose={onClose}>
      <div className="dialog-body">
        <p className="lead">{pair(c)} keep the room they have until they say yes to this one.</p>
        <div className="swaps">
          <button data-autofocus onClick={own.open}>
            <PlanDrawing
              room={had ? (s.rooms.find((r) => r.id === had.roomId) ?? t.room) : t.room}
              plan={had?.plan ?? t.snap.plan}
              thumb
            />
            <strong>{roomTalk(s, c) === "unsent" ? "Carry on with your changes" : "The room they have"}</strong>
            <small>Move tables, change numbers</small>
          </button>
          {s.layouts
            .filter((l) => l.offered && l.published && l.id !== t.l.id)
            .map((l) => {
              const p = l.published!,
                n = seatsIn(p.plan);
              return (
                <button key={l.id} onClick={() => own.startFrom(l)}>
                  <PlanDrawing room={p.room} plan={p.plan} thumb />
                  <strong>{p.name}</strong>
                  <small>
                    {p.room.name}, {n} seats
                  </small>
                  {c.coming && c.coming > n ? (
                    <span className="state" data-state="changed">
                      <i />
                      {c.coming - n} short
                    </span>
                  ) : null}
                </button>
              );
            })}
        </div>
      </div>
    </Dialog>
  );
}

function Facts({ c, t, seats, edit }: { c: Couple; t: Theirs | null; seats: number; edit: () => void }) {
  const s = useStore();
  return (
    <dl className="facts">
      <div>
        <dt>Looked after by</dt>
        <dd>
          <select
            id="care"
            aria-label="Looked after by"
            value={c.carer}
            disabled={!may("give")}
            onChange={(e) => {
              const carer = e.target.value;
              act(
                change(c.id, { carer }),
                recordLine("couple_carer", {}, c.id),
                `${s.people.find((p) => p.id === carer)?.name} now looks after ${pair(c)}.`,
                { do: "couple_carer", id: c.id, carer },
              );
            }}
          >
            {c.carer ? null : (
              <option value="" disabled>
                Nobody yet
              </option>
            )}
            {carers(s, c.carer).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </dd>
      </div>
      {c.email ? (
        <div>
          <dt>Email</dt>
          <dd>
            <a href={`mailto:${c.email}`}>{c.email}</a>
          </dd>
        </div>
      ) : null}
      {c.phone || may("give") ? (
        <div>
          <dt>Phone</dt>
          <dd>
            {c.phone ? (
              <a href={`tel:${c.phone.replace(/ /g, "")}`}>{c.phone}</a>
            ) : (
              <button className="link" onClick={edit}>
                Add a number
              </button>
            )}
          </dd>
        </div>
      ) : null}
      <FinalNumber c={c} seats={t ? seats : null} />
      <div>
        <dt>So far</dt>
        <dd>
          {[
            `Given ${day(c.given)}`,
            c.started ? `opened ${day(c.started)}` : "not opened",
            c.layout && `chose the room ${day(c.layout.on)}`,
          ]
            .filter(Boolean)
            .join(", ")}
          .
        </dd>
      </div>
    </dl>
  );
}

const chairsFor = (seats: number, coming: number) =>
  seats === coming
    ? "Every chair taken"
    : seats > coming
      ? `${plural(seats - coming, "chair")} spare`
      : `${plural(coming - seats, "chair")} short`;

function FinalNumber({ c, seats }: { c: Couple; seats: number | null }) {
  const { id } = c;
  const told = useRef(c.coming);
  const typing = useRef(false);
  const now = () => get().couples.find((y) => y.id === id)?.coming;
  const finish = useRef(() => {});
  useEffect(() => {
    finish.current = () => {
      if (!typing.current) return;
      typing.current = false;
      const n = now();
      flush(`count:${id}`);
      // An empty box is not an answer, so the number it had comes back.
      if (!n) set(change(id, { coming: told.current }));
      else if (n !== told.current) act(() => ({}), recordLine("count_set", { n }, id));
    };
  });
  // Closing the panel ends the typing too.
  useEffect(() => () => finish.current(), []);
  const type = (value: string) => {
    if (!typing.current) told.current = c.coming;
    typing.current = true;
    const v = Math.floor(+value);
    set(change(id, { coming: v > 0 ? Math.min(999, v) : undefined }));
    // The long wait is only for a page that is closed with the box still in use.
    later(`count:${id}`, 30_000, () => {
      const n = now();
      return n && n !== told.current ? { do: "count_set", id, n } : null;
    });
  };
  const useTheirs = () => {
    const n = c.sent!.n;
    act(change(id, { coming: n }), recordLine("count_set", { n }, id), undefined, { do: "count_set", id, n });
  };
  return (
    <div>
      <dt>Final number</dt>
      <dd className="final">
        <input
          id="fin"
          type="number"
          inputMode="numeric"
          min={1}
          max={999}
          aria-label="Final number of guests"
          placeholder="Not yet"
          value={c.coming ?? ""}
          disabled={!may("give")}
          onKeyDown={(e) => {
            if (/^[-+e.,]$/i.test(e.key)) e.preventDefault();
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          onChange={(e) => type(e.target.value)}
          onBlur={() => finish.current()}
        />
        {c.coming && seats !== null ? (
          <span className="state" data-state={seats >= c.coming ? "started" : "changed"}>
            <i />
            {chairsFor(seats, c.coming)}
          </span>
        ) : null}
        {c.sent && c.coming === c.sent.n ? (
          <p className="fine">
            {c.sent.was
              ? `They sent this ${day(c.sent.on)}. It was ${c.sent.was}.`
              : `They sent it ${onDate(c.sent.on)}.`}
          </p>
        ) : c.sent ? (
          <p className="fine">
            They sent {c.sent.n}.{" "}
            {may("give") ? (
              <button className="link" onClick={useTheirs}>
                Use theirs
              </button>
            ) : null}
          </p>
        ) : c.asked && askable(c) ? (
          <p className="fine">
            Asked {day(c.asked)}, to send by {onDay(dueBy(c))}. They see the question in their Seating page.
          </p>
        ) : askable(c) && may("give") ? (
          <button className="btn" onClick={() => askFor([c])}>
            Ask them for it
          </button>
        ) : null}
      </dd>
    </div>
  );
}

function Notes({ c }: { c: Couple }) {
  const { id } = c;
  return (
    <label className="jot">
      Notes for your team
      <textarea
        id="jot"
        rows={2}
        maxLength={400}
        value={c.notes ?? ""}
        disabled={!may("give")}
        placeholder="Only your team sees these. They print on the room sheet."
        onChange={(e) => {
          set(change(id, { notes: e.target.value || undefined }));
          later(`notes:${id}`, 1000, () => {
            const now = get().couples.find((y) => y.id === id);
            return now ? { do: "couple_notes", id, notes: now.notes ?? "" } : null;
          });
        }}
        onBlur={() => flush(`notes:${id}`)}
      />
    </label>
  );
}

function Details({ c, onDone }: { c: Couple; onDone: () => void }) {
  const [form, setForm] = useState({ a: c.a, b: c.b, date: c.date ?? "", email: c.email, phone: c.phone ?? "" });
  const [key] = useState(uid);
  const mailOk = !form.email.trim() || MAIL.test(form.email.trim());
  const late = !!form.date && form.date < TODAY && form.date !== c.date;
  const fine = form.a.trim() && form.b.trim() && mailOk && !late;
  const save = () => {
    if (!fine) return;
    const next = {
      a: form.a.trim(),
      b: form.b.trim(),
      date: form.date || null,
      email: form.email.trim(),
      phone: form.phone.trim(),
    };
    act(
      change(c.id, { ...next, phone: next.phone || undefined }),
      recordLine("couple_saved", {}, c.id),
      "Details changed.",
      { do: "couple_save", id: c.id, ...next },
    );
    onDone();
  };
  const field = (name: keyof typeof form) => ({
    id: `${key}${name}`,
    value: form[name],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [name]: e.target.value }),
  });
  return (
    <form
      className="edit"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="pairs">
        <label>
          First name
          <input maxLength={40} {...field("a")} />
        </label>
        <span aria-hidden="true">&</span>
        <label>
          First name
          <input maxLength={40} {...field("b")} />
        </label>
      </div>
      <label>
        Wedding date
        <input type="date" {...field("date")} />
      </label>
      <label>
        Email
        <input type="email" aria-invalid={!mailOk} {...field("email")} />
      </label>
      <label>
        Phone
        <input type="tel" maxLength={24} {...field("phone")} />
      </label>
      {fine ? null : (
        <p className="err">
          {!mailOk ? "That is not an email address." : late ? "That date has passed." : "Both first names are needed."}
        </p>
      )}
      <div className="row">
        <button className="btn primary" disabled={!fine}>
          Save
        </button>
        <button type="button" className="btn" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
