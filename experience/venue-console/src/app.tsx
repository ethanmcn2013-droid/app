import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ALLOWANCE, roleOf, short, VENUE } from "./data";
import { Couples, Give } from "./couples";
import { Home, pair, warmHeat } from "./home";
import { Editor, Preview, Rooms } from "./rooms";
import { SealStudio, warmSeals } from "./sealstudio";
import { Seal } from "./seal";
import { SignIn } from "./signin";
import { get, go, hush, may, me, plain, reset, set, useRoute, useStore, useToast } from "./store";
import { Team } from "./team";
import { Avatar, Dialog, Icon, Lockup, Menu } from "./ui";

const NAV = [["home", "Home", "home"], ["couples", "Couples", "couples"], ["rooms", "Rooms", "rooms"], ["seal", "Seal", "seal"], ["team", "Team", "team"]] as const;

function Find({ onClose }: { onClose: () => void }) {
  const s = useStore(); const [q, setQ] = useState(""); const [at, setAt] = useState(0); const t = plain(q);
  const all = useMemo(() => [...(may("couples") ? s.couples.map((c) => ({ k: "Couple", t: pair(c), n: c.date ? short(c.date) : "", to: `couples-${c.id}` })) : []), ...s.layouts.filter((l) => !l.only && (l.offered || may("draft"))).map((l) => ({ k: "Layout", t: may("draft") ? l.name : l.published!.name, n: s.rooms.find((r) => r.id === l.roomId)?.name ?? "", to: `room-${l.id}` })), ...s.people.map((p) => ({ k: "Team", t: p.name, n: roleOf(p.role).label, to: `team-${p.id}` })), ...NAV.map(([to, l]) => ({ k: "Page", t: l, n: "", to })), ...(may("give") ? [{ k: "Page", t: "Give a plan", n: "", to: "give" }] : [])], [s]);
  const hits = (t ? all.filter((h) => plain(h.t).includes(t)) : all.filter((h) => h.k === "Page")).slice(0, 8); const open = (i: number) => { const h = hits[i]; if (h) { onClose(); setTimeout(() => go(h.to)); } };
  return <Dialog title="Find" onClose={onClose}><div className="finder"><input id="fq" data-autofocus role="combobox" aria-expanded="true" aria-controls="hits" aria-activedescendant={hits.length ? `h${at}` : undefined} value={q} placeholder="A couple, a layout, a person" aria-label="Find" onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setAt((at + 1) % Math.max(1, hits.length)); } if (e.key === "ArrowUp") { e.preventDefault(); setAt((at - 1 + hits.length) % Math.max(1, hits.length)); } if (e.key === "Enter") { e.preventDefault(); open(at); } }} /><ul id="hits" role="listbox">{hits.map((h, i) => <li key={h.to} id={`h${i}`} role="option" aria-selected={i === at} onPointerEnter={() => setAt(i)} onClick={() => open(i)}><strong>{h.t}</strong><span>{h.n}</span><small>{h.k}</small></li>)}</ul>{hits.length ? null : <p className="empty">Nothing by that name.</p>}</div></Dialog>;
}

function App() {
  const s = useStore(); const route = useRoute() || "home"; const toast = useToast(); const [finding, setFinding] = useState(false); const who = me(s);
  useEffect(() => { document.documentElement.dataset.theme = s.light ? "light" : "dark"; }, [s.light]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && get().signedIn) { e.preventDefault(); setFinding(true); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  const [page, arg] = [route.split("-")[0]!, route.includes("-") ? route.slice(route.indexOf("-") + 1) : ""]; const toastEl = toast ? <div className="toast" role="status" key={toast.id}><span>{toast.text}</span>{toast.undo ? <button onClick={() => { toast.undo!(); hush(); }}>Undo</button> : null}<button className="ib" aria-label="Dismiss" onClick={hush}><Icon name="close" /></button></div> : null;
  if (!s.signedIn || page === "join") return <><SignIn />{toastEl}</>;
  if (page === "preview") return <><Preview draft={arg} />{toastEl}</>;
  const no = (page === "couples" && !may("couples")) || (page === "give" && !may("give")); const on = page === "room" ? "rooms" : page === "give" ? "" : page;
  return (
    <div className="shell" data-page={page}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to the page</a>
      <nav className="rail" aria-label="Venue console">
        <div className="rail-top"><Lockup /><button className="ib" aria-label="Find" title="Find (Ctrl K)" onClick={() => setFinding(true)}><Icon name="search" /></button></div>
        <div className="venue"><Seal spec={s.sealLive} size={44} carry="seal" /><span><strong>{VENUE}</strong><small>Venue console</small></span></div>
        {may("give") ? <button className="btn primary give-btn" aria-current={page === "give" ? "page" : undefined} onClick={() => go("give")}><Icon name="plus" />Give a plan</button> : null}
        <ul>{NAV.filter(([id]) => id !== "couples" || may("couples")).map(([id, label, icon]) => <li key={id}><button aria-current={on === id ? "page" : undefined} onClick={() => go(id)}><Icon name={icon} /><span>{label}</span>{id === "couples" ? <small>{s.couples.length}</small> : null}</button></li>)}</ul>
        <div className="grow" />
        <Menu className="me" label={`${who.name}, ${roleOf(who.role).label}. Your account`} items={[...s.people.filter((p) => p.id !== who.id && !p.paused && ["roisin", "dara", "siobhan", "pauline"].includes(p.id)).map((p) => ({ label: `See it as ${p.name.split(" ")[0]}, ${roleOf(p.role).label.toLowerCase()}`, icon: "team", run: () => { set({ me: p.id }); go("home"); } })), null, { label: s.light ? "Dark theme" : "Light theme", icon: "sun", run: () => set({ light: !s.light }) }, { label: "Start the demo again", icon: "undo", run: () => { reset(); go("home"); } }, { label: "Sign out", icon: "out", run: () => { set({ signedIn: false }); go(""); } }]}><Avatar name={who.name} size={32} /><span><strong>{who.name}</strong><small>{roleOf(who.role).label}</small></span></Menu>
      </nav>
      <main id="main" tabIndex={-1} className="panel" key={page === "couples" || page === "team" ? page : route}>
        {no ? <div className="page"><div className="empty-big"><h2>Couples are not part of your role</h2><p>As a viewer you see activity and layouts. An owner can change that.</p><button className="btn" onClick={() => go("home")}>Go home</button></div></div>
          : page === "couples" ? <Couples /> : page === "give" ? <Give /> : page === "rooms" ? <Rooms /> : page === "room" ? <Editor id={arg} /> : page === "seal" ? <SealStudio /> : page === "team" ? <Team /> : <Home />}
      </main>
      {finding ? <Find onClose={() => setFinding(false)} /> : null}{toastEl}
    </div>
  );
}
const h = matchMedia("(prefers-reduced-motion:reduce)"); document.documentElement.classList.toggle("anim", !h.matches);
// For captures and links: ?as=home signs the sample owner in; add &light for the light theme.
const p = new URLSearchParams(location.search); if (p.has("as")) { set({ signedIn: true, me: p.get("who") ?? "roisin", light: p.has("light") }); location.hash = p.get("as")!; } else if (p.has("light")) set({ light: true });
void ALLOWANCE;
// The Seal page shows a dozen seals. They are cut while nothing else is happening, so the page opens at once.
setTimeout(() => { if (get().signedIn) { warmHeat(); warmSeals(get().seal); } }, 1500);
document.documentElement.dataset.theme = get().light ? "light" : "dark";
createRoot(document.getElementById("root")!).render(<App />);
