import { useEffect, useRef, useState } from "react";
import { recordLine } from "@/lib/venue-console/record";
import type { SealMark, SealSpec } from "@/lib/venue-console/types";
import { ahead, pair } from "./couple";
import { Dialog } from "./dialog";
import { VENUE } from "./live";
import { BORDERS, initialOf, letters as lettersMark, MARKS, readMarks } from "./marks";
import { Envelope, Printed, Seal, warm } from "./seal";
import { act, get, may, say, sealOf, set, useStore } from "./store";
import { Icon } from "./ui";
import { flush, later, leave, release } from "./wire";

const DRAW = "/api/venue/seal";
/** The server takes a picture of 1 MB at most, with its longest side 1024. */
const LONGEST = 1024;
const HEAVIEST = 1_000_000;

/** Any picture becomes a small PNG first, which also strips whatever else the file held. */
async function asPng(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // An SVG may not say how big it is.
    const w = img.naturalWidth || LONGEST,
      h = img.naturalHeight || LONGEST;
    for (let longest = LONGEST; longest >= 128; longest = Math.round(longest * 0.7)) {
      const k = Math.min(1, longest / Math.max(w, h));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w * k));
      c.height = Math.max(1, Math.round(h * k));
      const x = c.getContext("2d")!;
      x.fillStyle = "#fff";
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      const data = c.toDataURL("image/png");
      if (data.length <= HEAVIEST) return data;
    }
    throw new Error("too heavy");
  } finally {
    URL.revokeObjectURL(url);
  }
}
const UNCLEAN = "That drawing did not come out cleanly, so we did not use it. Try again, or say it another way.";
/** Three devices, or why there are none. Nothing at all if it was stopped. */
async function askForMarks(
  about: string,
  logo: string | undefined,
  signal: AbortSignal,
): Promise<{ marks: SealMark[] } | { problem: string } | null> {
  try {
    const r = await fetch(DRAW, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ about, logo }),
      signal,
    });
    if (r.status === 401 || r.status === 403) {
      leave();
      return null;
    }
    const reply = (await r.json()) as { ok: true; text: string } | { ok: false; message: string };
    if (!reply.ok) return { problem: reply.message };
    const marks = readMarks(reply.text);
    return marks.length ? { marks } : { problem: UNCLEAN };
  } catch {
    return signal.aborted ? null : { problem: "That did not reach us. Check your connection and try again." };
  }
}

export const warmSeals = (spec: SealSpec) => {
  warm(spec, 60);
  warm(spec, 36);
  for (const mark of MARKS) warm({ ...spec, mark }, 84);
  warm({ ...spec, mark: { id: "l", name: "", text: spec.mark.text ?? initialOf(VENUE) } }, 84);
  for (const b of BORDERS) warm({ ...spec, border: b.id }, 210);
};

export function SealStudio() {
  const s = useStore();
  const can = may("seal");
  const live = sealOf(s);
  const spec = (can && s.seal) || live;
  const patch = (p: Partial<SealSpec>) => {
    // A seal waiting to be used goes first, as it was when it was chosen.
    release();
    set({ seal: { ...spec, ...p } });
    later("seal", 800, () => {
      const seal = get().seal;
      return seal ? { do: "seal_save", seal } : null;
    });
  };
  const [about, setAbout] = useState("");
  const [logo, setLogo] = useState<{ data: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [made, setMade] = useState<SealMark[]>([]);
  const [stamp, setStamp] = useState(0);
  const [asking, setAsking] = useState(false);
  const stop = useRef<AbortController | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const initial = initialOf(VENUE);
  const [letters, setLetters] = useState(spec.mark.text ?? initial);
  useEffect(() => () => stop.current?.abort(), []);
  const pick = (mark: SealMark) => {
    patch({ mark });
    setStamp((n) => n + 1);
  };
  const draw = async () => {
    if (busy) return;
    setBusy(true);
    setErr("");
    const by = (stop.current = new AbortController());
    const got = await askForMarks(about.trim().slice(0, 600), logo?.data, by.signal);
    setBusy(false);
    if (!got || by.signal.aborted) return;
    if ("problem" in got) {
      setErr(got.problem);
      return;
    }
    setMade(got.marks);
    pick(got.marks[0]!);
  };
  const add = async (f?: File) => {
    if (!f) return;
    if (!/^image\//.test(f.type) || f.size > 8e6) {
      setErr("Use a picture under 8 MB: PNG, JPG, SVG or WebP.");
      return;
    }
    try {
      const data = await asPng(f);
      setErr("");
      setLogo({ data, name: f.name });
    } catch {
      setErr("We could not open that picture. Try a PNG or JPG.");
    }
  };
  const same = JSON.stringify(spec) === JSON.stringify(live);
  const publish = () => {
    act(
      (x) => ({ seal: spec, sealLive: structuredClone(spec), sealVersion: x.sealVersion + 1 }),
      recordLine("seal_used", {}, null),
      s.couples.some((c) => c.state === "waiting")
        ? "Done. Envelopes nobody has opened yet carry the new seal."
        : "Done. Every plan you give carries your seal.",
      { do: "seal_use", seal: spec },
    );
    setAsking(false);
  };
  const tile = (m: SealMark) => (
    <button
      key={m.id}
      className="mark"
      role="radio"
      aria-checked={spec.mark.id === m.id}
      disabled={!can}
      onClick={() => pick(m)}
    >
      <Seal spec={{ ...spec, mark: m }} size={84} />
      <span>{m.name}</span>
    </button>
  );
  const next = may("couples") ? s.couples.filter(ahead).sort((a, b) => a.date!.localeCompare(b.date!))[0] : undefined;
  const word = letters || initial;
  return (
    <div className="seal-page">
      <div className="seal-stage">
        <div className="seal-hero">
          <Seal spec={spec} size={480} lamp pass={stamp} />
        </div>
        <div className="seal-uses">
          <Envelope names={next ? pair(next) : "Their names"} from={`From ${VENUE}`} spec={spec} width={340} />
          <div className="paper">
            <Printed spec={spec} size={spec.border === "name" ? 124 : 96} />
            {spec.border === "name" ? null : <strong>{VENUE}</strong>}
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="use-row">
            <Seal spec={spec} size={60} />
            <Seal spec={spec} size={36} />
            {spec.border === "name" ? <small>Small sizes leave the lettering out.</small> : null}
          </div>
        </div>
      </div>
      <aside className="seal-side">
        <header>
          <h1>Your seal</h1>
          <p className="lead">
            {s.sealLive ? "It closes every envelope you give." : "Your initial closes every envelope until you choose."}{" "}
            The wax is the same for every venue. What is pressed into it is yours.
          </p>
        </header>
        {can ? null : (
          <p className="note">
            <Icon name="alert" />
            An owner or manager can change the seal.
          </p>
        )}
        {made.length ? (
          <section>
            <h2>Drawn for {VENUE}</h2>
            <div className="marks" role="radiogroup" aria-label={`Drawn for ${VENUE}`}>
              {made.map(tile)}
            </div>
            {made.find((m) => m.id === spec.mark.id)?.why ? (
              <p className="fine">{made.find((m) => m.id === spec.mark.id)!.why}</p>
            ) : null}
          </section>
        ) : null}
        <section>
          <h2>Your initial</h2>
          <div className="initial">
            <button
              className="mark"
              aria-pressed={!!spec.mark.text}
              disabled={!can}
              aria-label={`Use ${word}`}
              onClick={() => pick(lettersMark(word))}
            >
              <Seal spec={{ ...spec, mark: { id: "l", name: "", text: word } }} size={84} />
            </button>
            <label>
              One to three letters
              <input
                id="lt"
                value={letters}
                maxLength={3}
                disabled={!can}
                onChange={(e) => {
                  const t = e.target.value.replace(/[^\p{L}&]/gu, "").toUpperCase();
                  setLetters(t);
                  if (t) patch({ mark: lettersMark(t) });
                }}
              />
            </label>
          </div>
        </section>
        <section>
          <h2>{made.length ? "Or one of ours" : "A device"}</h2>
          <div className="marks" role="radiogroup" aria-label="Devices">
            {MARKS.map(tile)}
          </div>
        </section>
        <section>
          <h2>Border</h2>
          <div className="marks four" role="radiogroup" aria-label="Border">
            {BORDERS.map((b) => (
              <button
                key={b.id}
                className="mark"
                role="radio"
                aria-checked={spec.border === b.id}
                disabled={!can}
                onClick={() => {
                  patch({ border: b.id });
                  setStamp((n) => n + 1);
                }}
              >
                <span className="edge" data-b={b.id}>
                  <Seal spec={{ ...spec, border: b.id }} size={210} />
                </span>
                <span>{b.label}</span>
              </button>
            ))}
          </div>
          {spec.border === "name" ? (
            <label>
              Under the device
              <input
                id="sl"
                value={spec.line}
                maxLength={22}
                disabled={!can}
                onChange={(e) => patch({ line: e.target.value })}
              />
            </label>
          ) : null}
        </section>
        {can && s.may.draw ? (
          <section className="ask">
            <h2>Have one drawn</h2>
            <label>
              What should people recognise?
              <textarea
                id="ab"
                rows={3}
                maxLength={600}
                value={about}
                placeholder="A stone house at the head of a lake, with old oaks along the avenue."
                onChange={(e) => setAbout(e.target.value)}
              />
            </label>
            <div className="row">
              {logo ? (
                <span className="logo">
                  {/* A picture that is only in this page, so there is nothing for next/image to fetch. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logo.data} alt="" />
                  <span>{logo.name}</span>
                  <button className="ib" aria-label="Remove the logo" onClick={() => setLogo(null)}>
                    <Icon name="close" />
                  </button>
                </span>
              ) : (
                <button className="btn" onClick={() => file.current?.click()}>
                  <Icon name="upload" />
                  Add your logo
                </button>
              )}
              <input
                ref={file}
                type="file"
                hidden
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                onChange={(e) => {
                  void add(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {busy ? (
                <button className="btn" onClick={() => stop.current?.abort()}>
                  Stop
                </button>
              ) : (
                <button className="btn" disabled={about.trim().length < 8} onClick={draw}>
                  {made.length ? "Draw three more" : "Draw three devices"}
                </button>
              )}
            </div>
            {busy ? (
              <p className="drawing" role="status">
                <i />
                Drawing. This can take a few minutes, and you can carry on here.
              </p>
            ) : err ? (
              <p className="err" role="alert">
                {err}
              </p>
            ) : null}
          </section>
        ) : null}
        {can ? (
          <footer>
            <button className="btn primary big" disabled={same && !!s.sealLive} onClick={() => setAsking(true)}>
              {same && s.sealLive ? "This is the seal in use" : "Use this seal"}
            </button>
            {same ? null : (
              <button
                className="btn big"
                onClick={() => {
                  patch(live);
                  setLetters(live.mark.text ?? initial);
                  flush("seal");
                  say(s.sealLive ? "Back to the seal in use." : "Back to your initial.");
                }}
              >
                Go back
              </button>
            )}
          </footer>
        ) : null}
      </aside>
      {asking ? (
        <Dialog title="Use this seal?" onClose={() => setAsking(false)}>
          <div className="dialog-body">
            <div className="swap">
              <figure>
                <Seal spec={live} size={160} />
                <figcaption>Now</figcaption>
              </figure>
              <Icon name="right" size={24} />
              <figure>
                <Seal spec={spec} size={160} />
                <figcaption>From today</figcaption>
              </figure>
            </div>
            <p>Every plan you give from now carries it, and so does every envelope nobody has opened yet.</p>
            <div className="row end">
              <button className="btn" onClick={() => setAsking(false)}>
                Not yet
              </button>
              <button className="btn primary" data-autofocus onClick={publish}>
                Use this seal
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
