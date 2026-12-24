import { useEffect, useRef, useState } from "react";
import { VENUE } from "./data";
import { MARKS, readMarks, SEAL_BRIEF, type Mark, type SealSpec } from "./marks";
import { Envelope, Seal } from "./seal";
import { act, may, say, set, useStore } from "./store";
import { Dialog, Icon, Seg } from "./ui";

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

export function SealStudio() {
  const s = useStore(); const can = may("seal"); const spec = can ? s.seal : s.sealLive; const patch = (p: Partial<SealSpec>) => set({ seal: { ...spec, ...p } });
  const [sample, setSample] = useState<Sample | null | undefined>(undefined); const [images, setImages] = useState(false);
  const [about, setAbout] = useState("A Georgian house from 1824 at the head of a sea inlet, with mountains behind it and old oaks along the avenue."); const [logo, setLogo] = useState<{ blob: Blob; url: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [made, setMade] = useState<Mark[]>([]); const [stamp, setStamp] = useState(0); const [asking, setAsking] = useState(false); const stop = useRef<AbortController | null>(null); const file = useRef<HTMLInputElement>(null); const [letters, setLetters] = useState(spec.mark.text ?? "GH");
  useEffect(() => { let on = true; (async () => { try { const u = window.claude ? ((await window.claude.use("sample")) as Sample | null) : null; if (!on) return; setSample(() => u); if (u) setImages(!!(await u.limits()).images); } catch { if (on) setSample(null); } })(); return () => { on = false; stop.current?.abort(); }; }, []);
  const pick = (mark: Mark) => { patch({ mark }); setStamp((n) => n + 1); };
  const draw = async () => {
    if (!sample || busy) return; setBusy(true); setErr(""); stop.current = new AbortController();
    try {
      const { text } = await sample(`${SEAL_BRIEF}\n\nThe venue: ${JSON.stringify({ name: spec.name, about: about.slice(0, 600) })}${logo ? "\nIts current logo is the attached picture. Base the first mark closely on it, redrawn to these rules, and the other two on the description." : ""}`, { modelTier: "complex", signal: stop.current.signal, cache: false, ...(logo && images ? { images: [logo.blob] } : {}) });
      const marks = readMarks(text); if (!marks.length) throw new Error("none"); setMade(marks); pick(marks[0]!);
    } catch (e) { const code = (e as { code?: string }).code; if (code === "not_granted") { setSample(null); } if (!stop.current.signal.aborted) setErr(code === "rate_limited" ? "Too many in a row. Give it a minute, then try again." : code === "not_granted" ? "Drawing was not allowed on this page. The marks below still work." : "That drawing did not come out cleanly, so we did not use it. Try again, or say it another way."); }
    setBusy(false);
  };
  const add = async (f?: File) => { if (!f) return; if (!/^image\//.test(f.type) || f.size > 8e6) { setErr("Use a picture under 8 MB: PNG, JPG, SVG or WebP."); return; } try { const blob = await asPng(f); setErr(""); setLogo({ blob, url: URL.createObjectURL(blob), name: f.name }); } catch { setErr("We could not open that picture. Try a PNG or JPG."); } };
  const same = JSON.stringify(s.seal) === JSON.stringify(s.sealLive);
  const publish = () => { act((x) => ({ sealLive: structuredClone(x.seal), sealVersion: x.sealVersion + 1 }), "published the seal", "Your new seal goes on every plan from now."); setAsking(false); };
  const tile = (m: Mark, fresh?: boolean) => <button key={m.id} className="mark" role="radio" aria-checked={spec.mark.id === m.id} disabled={!can} onClick={() => pick(m)}><Seal spec={{ ...spec, mark: m, name: "", line: "" }} size={71} flat className={fresh ? "draw" : ""} /><span><strong>{m.name}</strong>{m.why ? <small>{m.why}</small> : null}</span></button>;
  return (
    <div className="seal-page">
      <div className="seal-stage">
        <div className="seal-hero" key={stamp}><Seal spec={spec} size={440} className={stamp ? "draw" : ""} /></div>
        <div className="seal-uses"><figure><Envelope names="Orla & Conor" from={`From ${VENUE}`} spec={spec} width={300} /><figcaption>On the envelope</figcaption></figure><figure><span className="use-row"><Seal spec={spec} size={104} /><Seal spec={spec} size={56} flat /><Seal spec={spec} size={32} flat /></span><figcaption>Card, app and list sizes</figcaption></figure></div>
      </div>
      <aside className="seal-side">
        <header><h1>Your seal</h1><p className="lead">It closes every envelope you give. The shape and indigo are the same for every venue. The mark, edge and words are yours.</p></header>
        {can && sample !== null ? <section className="ask"><label>What should people recognise?<textarea id="ab" rows={3} maxLength={600} value={about} onChange={(e) => setAbout(e.target.value)} /></label>
          <div className="row">{logo ? <span className="logo"><img src={logo.url} alt="" /><span>{logo.name}</span><button className="ib" aria-label="Remove the logo" onClick={() => setLogo(null)}><Icon name="close" /></button></span> : images ? <button className="btn" onClick={() => file.current?.click()}><Icon name="upload" />Add your logo</button> : null}<input ref={file} type="file" hidden accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={(e) => { void add(e.target.files?.[0]); e.target.value = ""; }} />
            {busy ? <button className="btn" onClick={() => stop.current?.abort()}>Stop</button> : <button className="btn primary" disabled={!sample || about.trim().length < 8} onClick={draw}>{made.length ? "Draw three more" : "Draw three marks"}</button>}</div>
          {busy ? <p className="drawing" role="status"><i />We are drawing. This takes up to a minute.</p> : err ? <p className="err" role="alert">{err}</p> : null}</section> : can ? <p className="fine">Choose a mark or use your letters. Drawing one from your logo is not switched on here.</p> : <p className="note"><Icon name="alert" />An owner or manager can change the seal.</p>}
        {made.length ? <section><h2>Drawn for you</h2><div className="marks" role="radiogroup" aria-label="Drawn for you">{made.map((m) => tile(m, true))}</div></section> : null}
        <section><h2>{made.length ? "Or start from these" : "Marks"}</h2><div className="marks small" role="radiogroup" aria-label="Marks">{MARKS.map((m) => tile(m))}
          <div className="mark" data-letters aria-checked={!!spec.mark.text}><button disabled={!can} aria-label={`Use the letters ${letters}`} onClick={() => pick({ id: "letters", name: "Letters", paths: [], text: letters || "GH" })}><Seal spec={{ ...spec, mark: { id: "l", name: "", paths: [], text: letters || "GH" }, name: "", line: "" }} size={71} flat /></button><label>Letters<input id="lt" value={letters} maxLength={3} disabled={!can} onChange={(e) => { const t = e.target.value.replace(/[^\p{L}&]/gu, "").toUpperCase(); setLetters(t); if (t) patch({ mark: { id: "letters", name: "Letters", paths: [], text: t } }); }} /></label></div></div></section>
        {can ? <section className="tune"><h2>Line, edge and words</h2><div className="field"><span>Line</span><Seg label="Line weight" value={spec.weight} onChange={(weight) => patch({ weight })} options={[{ id: "fine", label: "Fine" }, { id: "regular", label: "Regular" }, { id: "bold", label: "Bold" }]} /></div><div className="field"><span>Edge</span><Seg label="Edge" value={spec.edge} onChange={(edge) => patch({ edge })} options={[{ id: "milled", label: "Milled" }, { id: "plain", label: "Plain" }, { id: "beaded", label: "Beaded" }]} /></div><label>Words along the bottom<input id="sl" value={spec.line} maxLength={26} onChange={(e) => patch({ line: e.target.value })} /></label></section> : null}
        {can ? <footer><button className="btn primary big" disabled={same} onClick={() => setAsking(true)}>{same ? `Version ${s.sealVersion} is on your plans` : "Use this seal"}</button>{same ? null : <button className="btn big" onClick={() => { set({ seal: structuredClone(s.sealLive) }); say("Back to the seal in use."); }}>Go back</button>}</footer> : null}
      </aside>
      {asking ? <Dialog title="Use this seal?" onClose={() => setAsking(false)}><div className="dialog-body"><div className="swap"><figure><Seal spec={s.sealLive} size={150} /><figcaption>Now</figcaption></figure><Icon name="right" size={24} /><figure><Seal spec={spec} size={150} /><figcaption>From today</figcaption></figure></div><p>New plans carry the new seal. Couples who already have a plan keep the one they were given.</p><div className="row end"><button className="btn" onClick={() => setAsking(false)}>Not yet</button><button className="btn primary" data-autofocus onClick={publish}>Use this seal</button></div></div></Dialog> : null}
    </div>
  );
}
