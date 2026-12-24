import { useState } from "react";
import { differences, seatsIn, settleInto, type Plan, type Table } from "@/lib/venue-console/room";
import type { Layout, Snapshot } from "@/lib/venue-console/types";
import { pair, theirs } from "./couple";
import { plural } from "./dates";
import { changed, snapshot } from "./layouts";
import { VENUE } from "./live";
import { PlanDrawing } from "./plan";
import { go, may, useStore, type State } from "./store";
import { Icon, Seg } from "./ui";

/** What a couple sees in their own Seating page. It reads only what has been published. */
export function Preview({ draft }: { draft: string }) {
  if (!draft.startsWith("ask-")) return <Choose draft={draft} />;
  if (may("couples")) return <Ask id={draft.slice(4)} />;
  return (
    <div className="couple">
      <div className="empty-big">
        <h2>Couples are not part of your role</h2>
        <button className="btn" onClick={() => go("home")}>
          Go home
        </button>
      </div>
    </div>
  );
}

type Offer = { id: string; snap: Snapshot; trial?: boolean };
/** What is offered, and first the one being worked on, as it would be if it were published now. */
function offersIn(s: State, mine: Layout | undefined): Offer[] {
  const room = mine && s.rooms.find((r) => r.id === mine.roomId);
  const trial = room && (!mine.offered || changed(mine)) && may("draft");
  return [
    ...(trial ? [{ id: mine.id, snap: snapshot(mine, room), trial }] : []),
    ...s.layouts
      .filter((l) => l.offered && l.published && !l.only && !(trial && l.id === mine.id))
      .map((l) => ({ id: l.id, snap: l.published! })),
  ];
}

function Choose({ draft }: { draft: string }) {
  const s = useStore();
  const mine = s.layouts.find((l) => l.id === draft);
  const offers = offersIn(s, mine);
  const trial = offers.find((o) => o.trial);
  const [pick, setPick] = useState(draft);
  const o = offers.find((x) => x.id === pick) ?? offers[0];
  const [used, setUsed] = useState(false);
  // A number most of the rooms could hold, so the first thing seen is a room that works.
  const [guests, setGuests] = useState(() =>
    Math.min(142, Math.max(20, Math.floor((o ? seatsIn(o.snap.plan) : 0) / 10) * 10)),
  );
  return (
    <div className="couple">
      <div className="couple-note">
        <Icon name="eye" />
        <b className="phone">What a couple sees</b>
        <span>
          {trial
            ? `This is what a couple would see. ${trial.snap.name} is not published yet.`
            : "You are looking at what a couple sees."}
        </span>
        <label>
          Guests coming
          <input
            id="pg"
            type="number"
            min={10}
            max={400}
            value={guests}
            onChange={(e) => setGuests(+e.target.value || 0)}
          />
        </label>
        <button
          className="btn"
          onClick={() => go(mine ? `room-${mine.id}` : "rooms", mine ? `l:${mine.id}` : undefined)}
        >
          Back to {mine ? mine.name : "your console"}
        </button>
      </div>
      {o ? (
        <Room key={o.snap.room.id} o={o} offers={offers} guests={guests} used={used} setUsed={setUsed} pick={setPick} />
      ) : (
        <div className="empty-big">
          <h2>No layouts yet</h2>
          <p>Couples start from an empty room until you publish one.</p>
        </div>
      )}
    </div>
  );
}

function Room({
  o,
  offers,
  guests,
  used,
  setUsed,
  pick,
}: {
  o: Offer;
  offers: Offer[];
  guests: number;
  used: boolean;
  setUsed: (used: boolean) => void;
  pick: (id: string) => void;
}) {
  const { room, plan, name, note } = o.snap;
  const seats = seatsIn(plan);
  const settled = useWalking(plan);
  return (
    <div className={`couple-main${used ? "" : " choose"}`}>
      <header>
        <div>
          <h1>{used ? `Your tables are set out as ${name}` : `Your room at ${VENUE}`}</h1>
          <p className="lead">
            {used
              ? `They are in Seating, ready for your guests. You can still move and change them. ${VENUE} sees which one you chose.`
              : "Choose one and your tables are set out the same way. You can still move and change them."}
          </p>
        </div>
        {used ? (
          <button className="btn big" onClick={() => setUsed(false)}>
            Choose another
          </button>
        ) : null}
      </header>
      <div className="couple-room">
        <PlanDrawing room={room} plan={settled} guests={used ? undefined : guests} carry={`l:${o.id}`} />
        {used ? null : (
          <div className="couple-about">
            <p>{note}</p>
            <span className="state" data-state={seats >= guests ? "started" : "changed"}>
              <i />
              {seats > guests
                ? `Everyone sits, with ${plural(seats - guests, "chair")} to spare`
                : seats === guests
                  ? "Everyone sits"
                  : `${plural(guests - seats, "guest")} without a chair`}
            </span>
          </div>
        )}
      </div>
      {used ? null : (
        <div className="couple-pick">
          <div className="options" role="radiogroup" aria-label="Layouts">
            {offers.map((x) => (
              <button key={x.id} role="radio" aria-checked={x.id === o.id} onClick={() => pick(x.id)}>
                <PlanDrawing room={x.snap.room} plan={x.snap.plan} thumb />
                <span>
                  <strong>{x.snap.name}</strong>
                  <small>
                    {x.snap.room.name}
                    {x.trial ? ", not published" : ""}
                  </small>
                  <small>Seats {seatsIn(x.snap.plan)}</small>
                </span>
              </button>
            ))}
          </div>
          <button className="btn primary big" onClick={() => setUsed(true)}>
            Use {name}
          </button>
        </div>
      )}
    </div>
  );
}
/** The same room set another way: its tables walk to their new places, so each keeps the name it is drawn by. */
function useWalking(plan: Plan): Plan {
  const [at, setAt] = useState<{ plan: Plan; tables: Table[] }>({ plan, tables: plan.tables });
  if (at.plan !== plan && JSON.stringify(at.plan) !== JSON.stringify(plan)) {
    const next = { plan, tables: settleInto(at.tables, plan.tables) };
    setAt(next);
    return { ...plan, tables: next.tables };
  }
  return { ...at.plan, tables: at.tables };
}

/** The question a couple is asked when their room changes. Pressing an answer here only shows what happens next. */
function Ask({ id }: { id: string }) {
  const s = useStore();
  const c = s.couples.find((x) => x.id === id);
  const was = c && theirs(s, c);
  const l = s.layouts.find((x) => x.id === c?.offer?.id);
  const next = l?.versions.find((v) => v.version === c!.offer!.version);
  const [said, setSaid] = useState<"yes" | "no" | null>(null);
  const [side, setSide] = useState<"new" | "now">("new");
  if (!c || !was || !next)
    return (
      <div className="couple">
        <div className="empty-big">
          <h2>Nothing is waiting for an answer</h2>
          <button className="btn" onClick={() => go(c ? `couples-${c.id}` : "couples")}>
            Back to your console
          </button>
        </div>
      </div>
    );
  const diff = differences(was.snap.plan, next.plan);
  const a = seatsIn(was.snap.plan),
    b = seatsIn(next.plan);
  const show2 = side === "new" ? next : was.snap;
  const moved = was.snap.room.id !== next.room.id;
  return (
    <div className="couple">
      <div className="couple-note">
        <Icon name="eye" />
        <b className="phone">What {pair(c)} see. Nothing you press here answers for them.</b>
        <span>This is what {pair(c)} see. Pressing an answer here does not answer for them.</span>
        <button className="btn" onClick={() => go(`couples-${c.id}`)}>
          Back to {pair(c)}
        </button>
      </div>
      <div className="couple-main ask-room">
        <header>
          <div>
            <h1>
              {said === "yes"
                ? "This is your room now"
                : said === "no"
                  ? "Your room stays as it was"
                  : `${VENUE} has changed your room`}
            </h1>
            <p className="lead">
              {said
                ? `${VENUE} can see your answer. ${said === "yes" ? "Your tables are set out in Seating." : ""}`
                : moved
                  ? `${next.room.name} instead of ${was.snap.room.name}, with ${b} seats. Nothing moves until you say yes.`
                  : `${[...diff.says, a !== b && `${a} seats become ${b}`].filter((says) => says).join(". ") || "A small change"}. Nothing moves until you say yes.`}
            </p>
          </div>
          {said ? (
            <button className="btn big" onClick={() => setSaid(null)}>
              Ask again
            </button>
          ) : (
            <Seg
              label="Which room"
              value={side}
              onChange={setSide}
              options={[
                { id: "now", label: "Yours now" },
                { id: "new", label: "Changed" },
              ]}
            />
          )}
        </header>
        <div className="couple-room">
          <PlanDrawing
            room={said === "no" ? was.snap.room : said === "yes" ? next.room : show2.room}
            plan={said === "no" ? was.snap.plan : said === "yes" ? next.plan : show2.plan}
            selected={!said && !moved && side === "new" ? diff.ids : undefined}
          />
        </div>
        {said ? null : (
          <div className="row">
            <button className="btn primary big" onClick={() => setSaid("yes")}>
              Use the new room
            </button>
            <button className="btn big" onClick={() => setSaid("no")}>
              Keep mine
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
