import { useState, type CSSProperties, type ReactNode } from "react";
import { arrange, type Plan, type Room } from "@/lib/venue-console/room";
import type { FilledVenue } from "@/server/actions/venue-setup";
import { hello, NO_GIVING } from "./home";
import { VENUE } from "./live";
import { PlanDrawing } from "./plan";
import { Envelope, Seal } from "./seal";
import { giving, go, may, me, sealOf, useStore, type State } from "./store";
import { Icon } from "./ui";
import { startWire } from "./wire";

/** A room nobody owns, for a venue that has not drawn one of its own yet. */
const EXAMPLE: Room = {
  id: "example",
  name: "A room",
  w: 16,
  h: 10,
  fixtures: [
    { kind: "door", x: 8, y: 10, w: 1.8, wall: "s" },
    { kind: "window", x: 4, y: 0, w: 2, wall: "n" },
    { kind: "window", x: 12, y: 0, w: 2, wall: "n" },
  ],
};
let example: Plan | null = null;
const examplePlan = () => (example ??= { items: [], tables: arrange(EXAMPLE, [], "rounds", 60) });
export const ExampleRoom = () => <PlanDrawing room={EXAMPLE} plan={examplePlan()} />;

type Step = { id: string; done: boolean; title: string; text: string; act?: string; to: string; art: ReactNode };

function sealStep(s: State): Step {
  const done = !!s.sealLive;
  return {
    id: "seal",
    done,
    title: done ? "Your seal is set" : "Choose your seal",
    text: done
      ? "It closes every envelope you give."
      : may("seal")
        ? "It closes every envelope you give. Until you choose, your initial does."
        : "An owner or manager chooses it. Until then, your initial closes every envelope.",
    act: may("seal") ? (done ? "Change it" : "Choose a seal") : undefined,
    to: "seal",
    art: <Seal spec={sealOf(s)} size={220} lamp />,
  };
}

function roomStep(s: State): Step {
  const layouts = s.layouts.filter((l) => !l.only);
  const l = layouts.find((x) => x.offered) ?? layouts[0];
  const room = s.rooms.find((r) => r.id === l?.roomId);
  const base = {
    id: "room",
    done: !!l?.offered,
    art: room && l ? <PlanDrawing room={room} plan={l.plan} /> : <ExampleRoom />,
  };
  if (l?.offered)
    return {
      ...base,
      title: "Your first room is ready",
      text: `Couples can choose ${l.name}${room ? ` in ${room.name}` : ""}.`,
      act: "See your rooms",
      to: "rooms",
    };
  if (l && room)
    return {
      ...base,
      title: "Publish your layout",
      text: `${l.name} in ${room.name} is a draft. Couples can choose it once it is published.`,
      act: may("draft") ? "Carry on" : undefined,
      to: `room-${l.id}`,
    };
  if (s.rooms.length)
    return {
      ...base,
      title: `Set out ${s.rooms[0]!.name}`,
      text: "Say how many guests, and the tables are set out for you.",
      act: may("draft") ? "Open your rooms" : undefined,
      to: "rooms",
    };
  return {
    ...base,
    title: "Add a room",
    text: "Give it a size and its doors. The tables are set out for you, and couples start from your layout.",
    act: may("draft") ? "Add a room" : undefined,
    to: "rooms-new",
  };
}

const giveStep = (s: State): Step => ({
  id: "give",
  done: false,
  title: "Give your first plan",
  text: s.may.give ? "Two first names and you have a link to give them. It opens this envelope." : NO_GIVING,
  act: giving(s) ? "Give a plan" : undefined,
  to: "give",
  art: <Envelope names="Their names" from={`From ${VENUE}`} spec={sealOf(s)} width={340} />,
});

const COUNT = ["", "One step", "Two steps", "Three steps"];
/** The home page until the first plan is given: what a couple will be handed, piece by piece. */
export function FirstRun({ fill }: { fill?: () => Promise<FilledVenue> }) {
  const s = useStore();
  const steps = [sealStep(s), roomStep(s), giveStep(s)];
  const next = steps.find((x) => !x.done && x.act);
  return (
    <div className="page first">
      <header className="page-head">
        <div>
          <p className="hello">
            {hello()}, {me(s).name.split(" ")[0]}
          </p>
          <h1>
            {next ? `${COUNT[steps.filter((x) => !x.done).length]} to your first couple` : `${VENUE} is getting ready`}
          </h1>
          <p className="lead">
            {next
              ? `${steps.filter((x) => !x.done).length > 1 ? "Take them in any order. " : ""}Couples see nothing until you give them a plan.`
              : "Your team is setting things up. Rooms and weddings show here as they are added."}
          </p>
        </div>
      </header>
      <ol className="steps">
        {steps.map((x, i) => (
          <li key={x.id} data-done={x.done || undefined} style={{ "--i": i } as CSSProperties}>
            <div className="step-art" data-art={x.id} aria-hidden="true">
              {x.art}
            </div>
            <div className="step-text">
              <span className="step-n">
                {x.done ? <Icon name="check" /> : i + 1}
                {x.done ? <span className="sr">Done</span> : null}
              </span>
              <h2>{x.title}</h2>
              <p>{x.text}</p>
              {x.act ? (
                <button className={`btn${x === next ? " primary" : ""}`} onClick={() => go(x.to)}>
                  {x.act}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      {s.people.length === 1 && may("team") ? (
        <p className="step-foot">
          Not doing this alone?{" "}
          <button className="link" onClick={() => go("team")}>
            Invite your team
          </button>
        </p>
      ) : null}
      {fill ? <SampleSeason fill={fill} /> : null}
    </div>
  );
}

/** For whoever runs Signal Studio, in a test venue with nobody in it. No venue ever sees this line. */
function SampleSeason({ fill }: { fill: () => Promise<FilledVenue> }) {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState("");
  const press = async () => {
    if (busy) return;
    setBusy(true);
    setWrong("");
    const lost = { ok: false as const, message: "We lost touch with the server. Load the page again to see if it is done." };
    const made = await fill().catch(() => lost);
    if (made.ok) {
      // This line was at the foot of the page, and the year starts at the top. On a phone the window scrolls, elsewhere the panel does.
      for (const it of [window, document.getElementById("main")]) it?.scrollTo(0, 0);
      return startWire(made.venue);
    }
    setBusy(false);
    setWrong(made.message);
  };
  return (
    <p className="step-foot">
      This is a test venue.{" "}
      <button className="link" aria-busy={busy || undefined} onClick={press}>
        {busy ? "Filling it now" : "Fill it with a sample season"}
      </button>{" "}
      <span className="err" role="alert">
        {wrong}
      </span>
    </p>
  );
}
