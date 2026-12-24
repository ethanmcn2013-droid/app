import { useEffect, useRef, useState } from "react";
import { roleOf, TODAY, VENUE, type Person } from "./data";
import { act, go, set, useRoute, useStore } from "./store";
import { Envelope, SIGNAL_SEAL } from "./seal";
import { uid } from "./room";
import { Icon, Lockup } from "./ui";

/** The venue is named only after the person has proved who they are, so the page never says which venues are customers. */
export function SignIn() {
  const s = useStore(); const route = useRoute(); const invite = route.startsWith("join-") ? s.invites.find((i) => route === `join-${i.id}`) : undefined;
  const [step, setStep] = useState<"email" | "code" | "in">("email"); const [email, setEmail] = useState("roisin@glenmara.example"); const [code, setCode] = useState(""); const [err, setErr] = useState(""); const [name, setName] = useState(""); const box = useRef<HTMLInputElement>(null);
  const person: Person | undefined = s.people.find((p) => p.email === email.trim().toLowerCase());
  useEffect(() => { if (step === "code") box.current?.focus(); if (step === "in") { const t = setTimeout(() => { go("home", "seal", () => set({ signedIn: true, me: (person ?? s.people[0]!).id })); }, matchMedia("(prefers-reduced-motion:reduce)").matches ? 500 : 1500); return () => clearTimeout(t); } }, [step]);
  const check = (v: string) => { const c = v.replace(/\D/g, "").slice(0, 6); setCode(c); setErr(""); if (c.length === 6) { if (person && !person.paused) setStep("in"); else setErr("That code does not match. Check the email address, or ask your venue’s owner to invite you."); } };
  const join = () => { if (s.signedIn) return; if (!invite || !name.trim()) { setErr("Add your name, so the team knows who you are."); return; } const id = uid(); act((x) => ({ people: [...x.people, { id, name: name.trim(), email: invite.email, role: invite.role, joined: TODAY, seen: TODAY, twoStep: true }], invites: x.invites.filter((i) => i.id !== invite.id), me: id, signedIn: true }), `accepted the invitation`); set({ me: id, signedIn: true }); go("home"); };
  const by = invite ? s.people.find((p) => p.id === invite.by) : undefined; const known = step === "in" || !!invite;
  return (
    <div className="gate">
      <div className="gate-form">
        <Lockup />
        <div className="gate-main">
          {invite ? <form onSubmit={(e) => { e.preventDefault(); join(); }}><h1>Join {VENUE}</h1><p className="lead">{by?.name ?? "The owner"} invited you as {invite.role === "owner" ? "an owner" : `a ${invite.role}`}. {roleOf(invite.role).line}</p><label>Your name<input id="jn" autoFocus value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} /></label><label>Work email<input id="je" value={invite.email} readOnly /></label>{err ? <p className="err" role="alert">{err}</p> : null}<button className="btn primary big wide" disabled={s.signedIn}>Join the team</button>{s.signedIn ? <p className="fine">You are looking at their page. Only they can use it.</p> : null}<button type="button" className="link" onClick={() => go(s.signedIn ? "team" : "")}>{s.signedIn ? "Back to the team page" : "Not you?"}</button></form>
            : step === "email" ? <form onSubmit={(e) => { e.preventDefault(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { setErr("Enter your work email."); return; } setErr(""); setStep("code"); }} noValidate><h1>Sign in to your venue</h1><p className="lead">For venue teams. Give plans, set out your rooms and see your couples planning.</p><label>Work email<input id="se" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} aria-invalid={!!err} /></label>{err ? <p className="err" role="alert">{err}</p> : null}<button className="btn primary big wide">Email me a code</button><div className="or"><span>or</span></div><button type="button" className="btn big wide" onClick={() => { setEmail("roisin@glenmara.example"); setStep("in"); }}><G />Continue with Google</button><button type="button" className="btn big wide" onClick={() => { setEmail("roisin@glenmara.example"); setStep("in"); }}><M />Continue with Microsoft</button></form>
            : step === "code" ? <form onSubmit={(e) => e.preventDefault()}><h1>Check your email</h1><p className="lead">If {email} belongs to a venue, a 6 digit code is on its way.</p><label className="code">Code<input id="sc" ref={box} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => check(e.target.value)} aria-invalid={!!err} /><span aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} data-at={i === code.length}>{code[i] ?? ""}</i>)}</span></label>{err ? <p className="err" role="alert">{err}</p> : null}<button type="button" className="btn" onClick={() => check("418203")}>Fill in the sample code</button><button type="button" className="link" onClick={() => { setStep("email"); setCode(""); setErr(""); }}>Use another email</button></form>
            : <div role="status"><h1>{VENUE}</h1><p className="lead">Welcome back, {(person ?? s.people[0]!).name.split(" ")[0]}.</p></div>}
        </div>
        <p className="gate-foot">Planning your own wedding? <a href="https://app.signalstudio.ie">Sign in to your plan</a></p>
      </div>
      <div className="gate-stage" data-in={known}><Envelope names={known ? "Orla & Conor" : "For the two of you"} from={known ? `From ${VENUE}` : "From your venue"} spec={known ? s.sealLive : SIGNAL_SEAL} stamp={known ? "venue" : "signal"} width={680} /></div>
    </div>
  );
}
const G = () => <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.640 9.200c0-.637-.057-1.251-.164-1.840H9v3.481h4.844a4.140 4.140 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" /><path fill="#34A853" d="M9 18c2.430 0 4.467-.806 5.956-2.180l-2.908-2.259c-.806.540-1.837.860-3.048.860-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" /><path fill="#FBBC05" d="M3.964 10.710A5.410 5.410 0 0 1 3.682 9c0-.593.102-1.170.282-1.710V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" /><path fill="#EA4335" d="M9 3.580c1.321 0 2.508.454 3.440 1.345l2.582-2.580C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.290C4.672 5.163 6.656 3.580 9 3.580z" /></svg>;
const M = () => <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="#F25022" d="M0 0h7.600v7.600H0z" /><path fill="#7FBA00" d="M8.400 0H16v7.600H8.400z" /><path fill="#00A4EF" d="M0 8.400h7.600V16H0z" /><path fill="#FFB900" d="M8.400 8.400H16V16H8.400z" /></svg>;
export { Icon };
