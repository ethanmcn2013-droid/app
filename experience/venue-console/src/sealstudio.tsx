import { useEffect, useRef, useState } from "react";
import { VENUE } from "./data";
import { MARKS, readMarks, SEAL_BRIEF, type Border, type Mark, type SealSpec } from "./marks";
import { Envelope, Printed, Seal, warm } from "./seal";
import { act, may, say, set, useStore } from "./store";
import { Dialog, Icon } from "./ui";

type Sample = ((input: string, opts?: { modelTier?: string; signal?: AbortSignal; images?: Blob[]; cache?: boolean }) => Promise<{ text: string; truncated: boolean }>) & { limits(): Promise<{ images?: unknown }> };
declare global { interface Window { claude?: { use(n: string): Promise<unknown> } } }

/** Any picture becomes a small PNG first, which also strips whatever else the file held. */
async function asPng(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode(); const k = Math.min(1, 900 / Math.max(img.naturalWidth || 900, img.naturalHeight || 900)); const c = document.createElement("canvas"); c.width = Math.max(1, (img.naturalWidth || 900) * k); c.height = Math.max(1, (img.naturalHeight || 900) * k);
    const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("empty"))), "image/png"));
  } finally { URL.revokeObjectURL(url); }
}

export const warmSeals = (spec: SealSpec) => { warm(spec, 60); warm(spec, 36); for (const mark of MARKS) warm({ ...spec, mark }, 84); warm({ ...spec, mark: { id: "l", name: "", text: "G" } }, 84); for (const b of BORDERS) warm({ ...spec, border: b.id }, 210); };

export function SealStudio() {
  const s = useStore(); const can = may("seal"); const spec = can ? s.seal : s.sealLive; const patch = (p: Partial<SealSpec>) => set({ seal: { ...spec, ...p } });
  const [sample, setSample] = useState<Sample | null | undefined>(undefined); const [images, setImages] = useState(false);
  const [about, setAbout] = useState("A Georgian house from 1824 at the head of a sea inlet, with mountains behind it and old oaks along the avenue."); const [logo, setLogo] = useState<{ blob: Blob; url: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [made, setMade] = useState<Mark[]>([]); const [stamp, setStamp] = useState(0); const [asking, setAsking] = useState(false); const stop = useRef<AbortController | null>(null); const file = useRef<HTMLInputElement>(null); const [letters, setLetters] = useState(spec.mark.text ?? "G");
  useEffect(() => { let on = true; (async () => { try { const u = window.claude ? ((await window.claude.use("sample")) as Sample | null) : null; if (!on) return; setSample(() => u); if (u) setImages(!!(await u.limits()).images); } catch { if (on) setSample(null); } })(); return () => { on = false; stop.current?.abort(); }; }, []);
  const pick = (mark: Mark) => { patch({ mark }); setStamp((n) => n + 1); };
  const draw = async () => {
    if (!sample || busy) return; setBusy(true); setErr(""); stop.current = new AbortController();
    try {
      const { text } = await sample(`${SEAL_BRIEF}\n\nThe venue: ${JSON.stringify({ name: spec.name, about: about.slice(0, 600) })}${logo ? "\nIts current logo is the attached picture. Base the first device closely on it, redrawn to these rules, and the other two on the description." : ""}`, { modelTier: "complex", signal: stop.current.signal, cache: false, ...(logo && images ? { images: [logo.blob] } : {}) });
      const marks = readMarks(text); if (!marks.length) throw new Error("none"); setMade(marks); pick(marks[0]!);
    } catch (e) { const code = (e as { code?: string }).code; if (code === "not_granted") { setSample(null); } if (!stop.current.signal.aborted) setErr(code === "rate_limited" ? "Too many in a row. Give it a minute, then try again." : code === "not_granted" ? "Drawing was not allowed on this page. Everything else here still works." : "That drawing did not come out cleanly, so we did not use it. Try again, or say it another way."); }
    setBusy(false);
  };
  const add = async (f?: File) => { if (!f) return; if (!/^image\//.test(f.type) || f.size > 8e6) { setErr("Use a picture under 8 MB: PNG, JPG, SVG or WebP."); return; } try { const blob = await asPng(f); setErr(""); setLogo({ blob, url: URL.createObjectURL(blob), name: f.name }); } catch { setErr("We could not open that picture. Try a PNG or JPG."); } };
  const same = JSON.stringify(s.seal) === JSON.stringify(s.sealLive);
  const publish = () => { act((x) => ({ sealLive: structuredClone(x.seal), sealVersion: x.sealVersion + 1 }), "published the seal", "Your new seal goes on every plan from now."); setAsking(false); };
  const tile = (m: Mark) => <button key={m.id} className="mark" role="radio" aria-checked={spec.mark.id === m.id} disabled={!can} onClick={() => pick(m)}><Seal spec={{ ...spec, mark: m }} size={84} /><span>{m.name}</span></button>;
  const word = letters || "G";
  return (
    <div className="seal-page">
      <div className="seal-stage">
        <div className="seal-hero"><Seal spec={spec} size={480} lamp pass={stamp} /></div>
        <div className="seal-uses"><Envelope names={may("couples") ? "Orla & Conor" : "Their names"} from={`From ${VENUE}`} spec={spec} width={340} /><div className="paper"><Printed spec={spec} size={spec.border === "name" ? 124 : 96} />{spec.border === "name" ? null : <strong>{VENUE}</strong>}<i /><i /><i /><i /></div><div className="use-row"><Seal spec={spec} size={60} /><Seal spec={spec} size={36} />{spec.border === "name" ? <small>Small sizes leave the lettering out.</small> : null}</div></div>
      </div>
      <aside className="seal-side">
        <header><h1>Your seal</h1><p className="lead">It closes every envelope you give. The wax is the same for every venue. What is pressed into it is yours.</p></header>
        {can ? null : <p className="note"><Icon name="alert" />An owner or manager can change the seal.</p>}
        {made.length ? <section><h2>Drawn for {VENUE}</h2><div className="marks" role="radiogroup" aria-label={`Drawn for ${VENUE}`}>{made.map(tile)}</div>{made.find((m) => m.id === spec.mark.id)?.why ? <p className="fine">{made.find((m) => m.id === spec.mark.id)!.why}</p> : null}</section> : null}
        <section><h2>Your initial</h2><div className="initial"><button className="mark" aria-pressed={!!spec.mark.text} disabled={!can} aria-label={`Use ${word}`} onClick={() => pick({ id: "letters", name: "Letters", text: word })}><Seal spec={{ ...spec, mark: { id: "l", name: "", text: word } }} size={84} /></button><label>One to three letters<input id="lt" value={letters} maxLength={3} disabled={!can} onChange={(e) => { const t = e.target.value.replace(/[^\p{L}&]/gu, "").toUpperCase(); setLetters(t); if (t) patch({ mark: { id: "letters", name: "Letters", text: t } }); }} /></label></div></section>
        <section><h2>{made.length ? "Or one of ours" : "A device"}</h2><div className="marks" role="radiogroup" aria-label="Devices">{MARKS.map(tile)}</div></section>
        <section><h2>Border</h2><div className="marks four" role="radiogroup" aria-label="Border">{BORDERS.map((b) => <button key={b.id} className="mark" role="radio" aria-checked={spec.border === b.id} disabled={!can} onClick={() => { patch({ border: b.id }); setStamp((n) => n + 1); }}><span className="edge" data-b={b.id}><Seal spec={{ ...spec, border: b.id }} size={210} /></span><span>{b.label}</span></button>)}</div>{spec.border === "name" ? <label>Under the device<input id="sl" value={spec.line} maxLength={22} disabled={!can} onChange={(e) => patch({ line: e.target.value })} /></label> : null}</section>
        {can && sample !== null ? <section className="ask"><h2>Have one drawn</h2><label>What should people recognise?<textarea id="ab" rows={3} maxLength={600} value={about} onChange={(e) => setAbout(e.target.value)} /></label>
          <div className="row">{logo ? <span className="logo"><img src={logo.url} alt="" /><span>{logo.name}</span><button className="ib" aria-label="Remove the logo" onClick={() => setLogo(null)}><Icon name="close" /></button></span> : images ? <button className="btn" onClick={() => file.current?.click()}><Icon name="upload" />Add your logo</button> : null}<input ref={file} type="file" hidden accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={(e) => { void add(e.target.files?.[0]); e.target.value = ""; }} />
            {busy ? <button className="btn" onClick={() => stop.current?.abort()}>Stop</button> : <button className="btn" disabled={!sample || about.trim().length < 8} onClick={draw}>{made.length ? "Draw three more" : "Draw three devices"}</button>}</div>
          {busy ? <p className="drawing" role="status"><i />Drawing. This takes a minute or two, and you can carry on.</p> : err ? <p className="err" role="alert">{err}</p> : null}</section> : null}
        {can ? <footer><button className="btn primary big" disabled={same} onClick={() => setAsking(true)}>{same ? "This is the seal in use" : "Use this seal"}</button>{same ? null : <button className="btn big" onClick={() => { set({ seal: structuredClone(s.sealLive) }); say("Back to the seal in use."); }}>Go back</button>}</footer> : null}
      </aside>
      {asking ? <Dialog title="Use this seal?" onClose={() => setAsking(false)}><div className="dialog-body"><div className="swap"><figure><Seal spec={s.sealLive} size={160} /><figcaption>Now</figcaption></figure><Icon name="right" size={24} /><figure><Seal spec={spec} size={160} /><figcaption>From today</figcaption></figure></div><p>New plans carry the new seal. Couples who already have a plan keep the one they were given.</p><div className="row end"><button className="btn" onClick={() => setAsking(false)}>Not yet</button><button className="btn primary" data-autofocus onClick={publish}>Use this seal</button></div></div></Dialog> : null}
    </div>
  );
}
const BORDERS: { id: Border; label: string }[] = [{ id: "line", label: "Line" }, { id: "pearls", label: "Pearls" }, { id: "laurel", label: "Laurel" }, { id: "name", label: "Your name" }];
