"use client";

import { useEffect, useState } from "react";
import { roleOf, type VenueState } from "@/lib/venue-console/types";
import { Couples } from "./couples";
import { listenPresses } from "./dialog";
import { Editor } from "./editor";
import { Find, pages } from "./find";
import { Give } from "./give";
import { Home } from "./home";
import { VENUE } from "./live";
import { Preview } from "./preview";
import { Rooms } from "./rooms";
import { listenRoute, partsOf } from "./route";
import { Seal } from "./seal";
import { SealStudio, warmSeals } from "./sealstudio";
import { giving, go, hush, may, me, sealOf, useRoute, useStore, useToast } from "./store";
import { Team } from "./team";
import { Avatar, Icon, Lockup, Menu } from "./ui";
import { finish, listenWire, startWire } from "./wire";
import { setTheme, useTheme, VenueUi } from "./wrapper";

/**
 * The venue console. Load it in the browser only: what it shows is kept in one
 * place in the page (`state.ts`), which on a server would be shared between
 * venues.
 */
export function VenueConsole({ initial, signOut }: { initial: VenueState; signOut: () => void | Promise<void> }) {
  // Before anything is drawn, so no page ever sees an empty venue.
  useState(() => startWire(initial));
  useEffect(() => {
    const off = [listenPresses(), listenRoute(), listenWire()];
    // The Seal page shows a dozen seals. They are cut while nothing else is happening, so the page opens at once.
    const t = setTimeout(() => warmSeals(sealOf(initial)), 1500);
    return () => {
      clearTimeout(t);
      off.forEach((f) => f());
    };
    // What it was opened with. Later copies come through the wire.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const leave = async () => {
    await finish();
    await signOut();
  };
  return (
    <VenueUi page>
      <Pages signOut={leave} />
      <Message />
    </VenueUi>
  );
}

function Message() {
  const toast = useToast();
  if (!toast) return null;
  return (
    <div className="toast" role="status" key={toast.id}>
      <span>{toast.text}</span>
      {toast.undo ? (
        <button
          onClick={() => {
            toast.undo!();
            hush();
          }}
        >
          Undo
        </button>
      ) : null}
      <button className="ib" aria-label="Dismiss" onClick={hush}>
        <Icon name="close" />
      </button>
    </div>
  );
}

function Pages({ signOut }: { signOut: () => Promise<void> }) {
  const route = useRoute() || "home";
  const [finding, setFinding] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      setFinding(true);
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, []);
  const [page, arg] = partsOf(route);
  if (page === "preview") return <Preview draft={arg} />;
  return (
    <div className="shell" data-page={page}>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to the page
      </a>
      <Rail page={page} find={() => setFinding(true)} signOut={signOut} />
      <main id="main" tabIndex={-1} className="panel" key={page === "couples" || page === "team" ? page : route}>
        <Page page={page} arg={arg} />
      </main>
      {finding ? <Find onClose={() => setFinding(false)} /> : null}
    </div>
  );
}

function Page({ page, arg }: { page: string; arg: string }) {
  if ((page === "couples" && !may("couples")) || (page === "give" && !may("give")))
    return (
      <div className="page">
        <div className="empty-big">
          <h2>Couples are not part of your role</h2>
          <p>As a viewer you see activity and layouts. An owner can change that.</p>
          <button className="btn" onClick={() => go("home")}>
            Go home
          </button>
        </div>
      </div>
    );
  switch (page) {
    case "couples":
      return <Couples />;
    case "give":
      return <Give />;
    case "rooms":
      return <Rooms />;
    case "room":
      return <Editor id={arg} />;
    case "seal":
      return <SealStudio />;
    case "team":
      return <Team />;
    default:
      return <Home />;
  }
}

function Rail({ page, find, signOut }: { page: string; find: () => void; signOut: () => Promise<void> }) {
  const s = useStore();
  const who = me(s);
  const theme = useTheme();
  const on = page === "room" ? "rooms" : page;
  return (
    <nav className="rail" aria-label="Venue console">
      <div className="rail-top">
        <Lockup />
        <button className="ib" aria-label="Find" title="Find (Ctrl K)" onClick={find}>
          <Icon name="search" />
        </button>
      </div>
      <div className="venue">
        <Seal spec={sealOf(s)} size={44} carry="seal" />
        <span>
          <strong>{VENUE}</strong>
          <small>Venue console</small>
        </span>
      </div>
      {giving(s) ? (
        <button
          className="btn primary give-btn"
          aria-current={page === "give" ? "page" : undefined}
          onClick={() => go("give")}
        >
          <Icon name="plus" />
          Give a plan
        </button>
      ) : may("give") ? (
        <p className="no-give">Plans cannot be given just now.</p>
      ) : null}
      <ul>
        {pages().map((n) => (
          <li key={n.id}>
            <button aria-current={on === n.id ? "page" : undefined} onClick={() => go(n.id)}>
              <Icon name={n.id} />
              <span>{n.label}</span>
              {n.id === "couples" && s.couples.length ? <small>{s.couples.length}</small> : null}
            </button>
          </li>
        ))}
      </ul>
      <div className="grow" />
      <Menu
        className="me"
        label={`${who.name}, ${roleOf(who.role).label}. Your account`}
        items={[
          {
            label: theme === "light" ? "Dark theme" : "Light theme",
            icon: "sun",
            run: () => setTheme(theme === "light" ? "dark" : "light"),
          },
          { label: "Sign out", icon: "out", run: () => void signOut() },
        ]}
      >
        <Avatar name={who.name} size={32} />
        <span>
          <strong>{who.name}</strong>
          <small>{roleOf(who.role).label}</small>
        </span>
      </Menu>
    </nav>
  );
}
