"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ActionsDropdown, type ActionItem } from "@/components/primitives/context-actions";
import { ShellIcon } from "@/components/shell/shell-icons";
import { ReorderList } from "@/components/ui/reorder-list";
import type { DragInfo, DragState } from "./seating-drag";
import {
  brokenLine, freePlaces, isOneSide, listNames, matches, mealLabel, mealsAtAGlance, needNote, numberLabel, occupants, peopleCount, placesFree, splitLine, tableWhere,
  type BrokenPair, type Person, type Plan, type PlanTable, type RailHousehold, type SplitPair,
} from "./seating-model";
import type { SeatRule } from "@/lib/wedding/seating";
import { SidePanel } from "./suite-ui";
import ui from "./suite.module.css";
import s from "./seating.module.css";

/** A drop that did not fit: the table is short of places for these people. */
export type Ask = Readonly<{ ids: readonly string[]; label: string; tableId: string; fromTable: string | null }>;

/** Everything the rail, the room, the list and the panel share. */
export type SeatingApi = Readonly<{
  plan: Plan;
  people: Map<string, Person>;
  drag: DragState | null;
  begin: (event: ReactPointerEvent<HTMLElement>, info: DragInfo) => void;
  wasDrag: () => boolean;
  /** Seats, moves or (with `to` null) takes people off their table. `addPlaces` makes the table that much bigger first. */
  move: (ids: readonly string[], label: string, to: string | null, fromTable: string | null, addPlaces?: number) => void;
  ask: Ask | null;
  answerAsk: (choice: "add" | "part" | "cancel") => void;
  /** People who landed a moment ago, so their names can settle. */
  landed: ReadonlySet<string>;
  query: string;
  broken: readonly BrokenPair[];
  /** Pairs the couple want together who are at two tables. */
  split: readonly SplitPair[];
  rules: readonly SeatRule[];
  /** Opens the picker to seat this person with someone, or keep them apart. */
  pickRule: (personId: string, kind: SeatRule["kind"]) => void;
  removeRule: (rule: SeatRule) => void;
  selected: string | null;
  select: (tableId: string | null) => void;
}>;

// ── Seat with, keep apart: the couple's own rules ────────────────────────

export function RuleMenu({ api, person }: { api: SeatingApi; person: Person }) {
  const mine = api.rules.filter((rule) => rule.a === person.id || rule.b === person.id);
  const items: ActionItem[] = [
    { id: "with", label: "Seat with someone", group: "open", onSelect: () => api.pickRule(person.id, "together") },
    { id: "apart", label: "Keep apart from someone", group: "open", onSelect: () => api.pickRule(person.id, "apart") },
    ...mine.map((rule): ActionItem => {
      const other = api.people.get(rule.a === person.id ? rule.b : rule.a);
      return { id: `rm-${rule.id}`, label: `${rule.kind === "together" ? "Stop seating with" : "Stop keeping apart from"} ${other?.first ?? "them"}`, group: "organisation", onSelect: () => api.removeRule(rule) };
    }),
  ];
  return (
    <span className={s.moveWrap} onKeyDown={(event) => { if (event.key === "Escape" && (event.target as Element).closest?.('[role="menu"]')) event.stopPropagation(); }}>
      <ActionsDropdown
        items={items}
        triggerLabel={`Seat ${person.full} with someone, or keep them apart`}
        triggerClassName={s.moveBtn}
        trigger={<>{mine.length ? `Rules · ${mine.length}` : "Rules"}<ShellIcon.chevronDown size={14} /></>}
      />
    </span>
  );
}

// ── Focus: never left on the page body after a change ────────────────────

/**
 * Puts focus somewhere sensible once the screen has settled, and again if it then falls back to the page.
 * `shown` asks the browser to draw the focus ring even after a mouse press, where it can.
 */
export function focusSoon(find: () => HTMLElement | null | undefined, shown = false): void {
  const lost = () => {
    const active = document.activeElement;
    return !active || active === document.body || !active.isConnected;
  };
  const go = (force: boolean) => {
    if (!force && !lost()) return;
    find()?.focus(shown ? ({ focusVisible: true } as FocusOptions) : undefined);
  };
  window.requestAnimationFrame(() => go(true));
  for (const ms of [140, 340, 640]) window.setTimeout(() => go(false), ms);
}

/** The button that opens a table: its disc in the room, its heading in the list. */
export const tableButton = (tableId: string | null): HTMLElement | null =>
  tableId ? document.querySelector<HTMLElement>(`[data-drop="${CSS.escape(tableId)}"] [data-table-open]`) : null;

/** A household's row in Still to seat. */
export const householdButton = (householdId: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-hh="${CSS.escape(householdId)}"] button`);

/** The control that folds the rail to a strip, or brings it back, on a smaller laptop. */
export const railToggle = (): HTMLElement | null => document.querySelector<HTMLElement>("[data-rail-toggle]");

export const panelCloseButton = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-panel-slot] button[aria-label="Close"]');

/** The open table's heading: where focus goes when the person it was following is no longer at this table. */
export const panelHeading = (): HTMLElement | null => document.querySelector<HTMLElement>("[data-panel-slot] h2");

/** A person's row in the open table's panel: its handle, the first thing in the row the keyboard can hold. */
export const panelRow = (personId: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-panel-slot] [data-reorder-item][data-id="${CSS.escape(personId)}"] [data-reorder-grip]`);

const MOVE_TRIGGERS = "[data-move-wrap] > button";

export type TableState = "idle" | "fit" | "short" | "source";

/** How a table answers the drag in progress. */
export function tableState(api: SeatingApi, table: PlanTable): TableState {
  if (!api.drag) return "idle";
  if (api.drag.fromTable === table.id) return "source";
  return freePlaces(api.plan, table) >= api.drag.ids.length ? "fit" : "short";
}

export function personsAt(api: SeatingApi, tableId: string): Person[] {
  return occupants(api.plan, tableId).map((id) => api.people.get(id)).filter((p): p is Person => Boolean(p));
}

// ── Small marks ──────────────────────────────────────────────────────────

/** The small ring that marks a dietary or access need that is not an allergy. The room's legend shows the same one. */
export function NeedMark() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="6" cy="6" r="4.75" />
      <circle cx="6" cy="6" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** An allergy: a solid diamond with an exclamation mark cut out of it. A different shape from the ring, not only a different colour. */
export function AllergyMark() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <path d="M7 .4a1.2 1.2 0 0 1 .85.35l5.4 5.4a1.2 1.2 0 0 1 0 1.7l-5.4 5.4a1.2 1.2 0 0 1-1.7 0l-5.4-5.4a1.2 1.2 0 0 1 0-1.7l5.4-5.4A1.2 1.2 0 0 1 7 .4ZM6.15 3.5v4.2h1.7V3.5h-1.7Zm0 5.3v1.7h1.7V8.8h-1.7Z" />
    </svg>
  );
}

/**
 * The mark a name carries for a dietary or access need, named for a screen reader with the need itself.
 * `who` adds the person's name, where the mark sits beside a household and not beside them.
 */
export function NeedBadge({ person, who = false }: { person: Person; who?: boolean }) {
  const note = needNote(person);
  if (!note) return null;
  const label = who ? `${person.full}: ${note.text}` : note.text;
  return (
    <span className={s.need} data-need={note.kind} data-need-for={person.id} role="img" aria-label={label} title={label}>
      {note.kind === "allergy" ? <AllergyMark /> : <NeedMark />}
    </span>
  );
}

/** A small tick for something complete: a full table. */
export function Tick() {
  return (
    <svg className={s.fullTick} width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 8.5l3.2 3.2L13 4.8" />
    </svg>
  );
}

/** The question mark for no reply yet (or not invited yet), and the mark for an allergy or another need. */
export function Marks({ person, reply = true }: { person: Person; /** False where the group above already says nobody in it has replied. */ reply?: boolean }) {
  const why = person.notInvited ? "Not invited yet" : "No reply yet";
  return (
    <>
      {person.waiting && reply ? <span className={s.q} title={why}> ?<span className={ui.srOnly}> ({why.toLowerCase()})</span></span> : null}
      <NeedBadge person={person} />
    </>
  );
}

function Grip() {
  return (
    <svg className={s.grip} width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">
      <circle cx="2.5" cy="3" r="1.2" /><circle cx="7.5" cy="3" r="1.2" />
      <circle cx="2.5" cy="8" r="1.2" /><circle cx="7.5" cy="8" r="1.2" />
      <circle cx="2.5" cy="13" r="1.2" /><circle cx="7.5" cy="13" r="1.2" />
    </svg>
  );
}

// ── Move to: the path without dragging ───────────────────────────────────

export function MoveMenu({ api, ids, label, fromTable }: { api: SeatingApi; ids: readonly string[]; label: string; fromTable: string | null }) {
  /** Moves them, then hands focus to the next Move to in the same list, so the keyboard keeps its place. */
  const choose = (to: string | null, addPlaces = 0) => {
    // The menu that is open is this one; its button is still on the page until the move lands.
    const own = document.querySelector<HTMLElement>(`${MOVE_TRIGGERS}[data-state="open"]`);
    const scope = own?.closest<HTMLElement>("[data-move-scope]") ?? null;
    const inPanel = Boolean(own?.closest("[data-panel-slot]"));
    const index = own && scope ? [...scope.querySelectorAll<HTMLElement>(MOVE_TRIGGERS)].indexOf(own) : -1;
    api.move(ids, label, to, fromTable, addPlaces);
    focusSoon(() => {
      const left = scope?.isConnected ? [...scope.querySelectorAll<HTMLElement>(MOVE_TRIGGERS)] : [];
      const next = index >= 0 ? left[Math.min(index, left.length - 1)] : undefined;
      return next ?? (inPanel ? panelCloseButton() : null) ?? tableButton(to ?? fromTable) ?? panelCloseButton();
    });
  };
  const items: ActionItem[] = [];
  // Tables with room first; then the tables that are short, with the same offer a drop makes: add the places.
  const short: ActionItem[] = [];
  for (const table of api.plan.tables) {
    if (table.id === fromTable) continue;
    const free = freePlaces(api.plan, table);
    if (free >= ids.length) {
      items.push({ id: table.id, label: `${table.name} · ${placesFree(free)}`, group: "open", onSelect: () => choose(table.id) });
    } else {
      const more = ids.length - free;
      short.push({ id: `add-${table.id}`, label: more === 1 ? `Add a place to ${table.name}` : `Add ${more} places to ${table.name}`, group: "workflow", onSelect: () => choose(table.id, more) });
    }
  }
  if (!items.length) {
    items.push({ id: "none", label: ids.length === 1 ? "No table has a place free" : `No table has ${ids.length} places free`, group: "open", disabled: true, onSelect: () => {} });
  }
  items.push(...short);
  if (fromTable) items.push({ id: "unseat", label: "Back to Still to seat", group: "organisation", onSelect: () => choose(null) });
  return (
    // Escape inside the open menu closes the menu only, not the panel or sheet around it.
    <span
      className={s.moveWrap}
      data-move-wrap
      onKeyDown={(event) => { if (event.key === "Escape" && (event.target as Element).closest?.('[role="menu"]')) event.stopPropagation(); }}
    >
      <ActionsDropdown
        items={items}
        triggerLabel={`Move ${label} to`}
        triggerClassName={s.moveBtn}
        trigger={<>Move to<ShellIcon.chevronDown size={14} /></>}
      />
    </span>
  );
}

// ── Short of places: two choices, nothing blocked ────────────────────────

export function ShortPopover({ api, table }: { api: SeatingApi; table: PlanTable }) {
  const ask = api.ask?.tableId === table.id ? api.ask : null;
  const ref = useRef<HTMLDivElement>(null);
  const cancel = api.answerAsk;
  useEffect(() => {
    if (!ask) return;
    ref.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    const onDown = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) cancel("cancel"); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [ask, cancel]);
  if (!ask) return null;
  const free = freePlaces(api.plan, table);
  const count = ask.ids.length;
  const short = count - free;
  return (
    <div
      ref={ref}
      className={s.pop}
      role="dialog"
      aria-label={`${table.name} is short of places`}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); cancel("cancel"); } }}
    >
      <p className={s.popText}>
        <strong>{free === 0 ? `${table.name} is full.` : `${table.name} has ${placesFree(free)}.`}</strong>{" "}
        {count === 1 ? "You are seating 1 person." : `You are seating ${count} people.`}
      </p>
      <button type="button" className={`${ui.btn} ${ui.btnSmall}`} onClick={() => cancel("add")}>
        {short === 1 ? `Add a place to ${table.name}` : `Add ${short} places to ${table.name}`}
      </button>
      {free > 0 ? (
        <button type="button" className={`${ui.btn} ${ui.btnSmall}`} onClick={() => cancel("part")}>Seat {free} of {count} here</button>
      ) : null}
    </div>
  );
}

// ── Still to seat ────────────────────────────────────────────────────────

function HouseholdRow({ api, household, forceOpen, pointed }: { api: SeatingApi; household: RailHousehold; forceOpen: boolean; pointed: boolean }) {
  const [opened, setOpened] = useState(false);
  const single = household.people.length === 1;
  const open = !single && (opened || forceOpen);
  const ids = household.people.map((p) => p.id);
  const whole = household.people.length === household.size;
  const label = whole ? household.name : listNames(household.people.map((p) => p.first));
  const lifted = api.drag !== null && api.drag.fromTable === null && ids.every((id) => api.drag!.ids.includes(id));
  const text = (
    <span className={s.hhText}>
      <span className={s.hhName}>{household.name}{open ? null : household.people.map((person) => <NeedBadge key={person.id} person={person} who />)}</span>
      <span className={s.hhSub}>
        {whole ? peopleCount(household.size) : `${household.people.length} of ${household.size} still to seat`}
        {single ? null : <span className={s.hhChevron} data-open={open}><ShellIcon.chevronRight size={14} /></span>}
      </span>
    </span>
  );
  const start = (event: ReactPointerEvent<HTMLElement>) => api.begin(event, { ids, label, fromTable: null });
  return (
    <li className={s.hh} data-lifted={lifted} data-hh={household.id} data-pointed={pointed}>
      <div className={s.hhRow}>
        {single ? (
          <div className={s.hhMain} onPointerDown={start}><Grip />{text}</div>
        ) : (
          <button
            type="button"
            className={s.hhMain}
            aria-expanded={open}
            onPointerDown={start}
            onClick={() => { if (!api.wasDrag()) setOpened(!open); }}
          >
            <Grip />{text}
          </button>
        )}
        <MoveMenu api={api} ids={ids} label={label} fromTable={null} />
      </div>
      {open ? (
        <ul className={s.hhPeople}>
          {household.people.map((person) => (
            <li key={person.id} className={s.hhPerson} data-lifted={api.drag?.ids.length === 1 && api.drag.ids[0] === person.id}>
              <span className={s.hhPersonName} onPointerDown={(event) => api.begin(event, { ids: [person.id], label: person.full, fromTable: null })}>
                {/* A whole group that has not replied says so once, above it; a mixed household marks each person. */}
                <Grip /><span>{person.full}<Marks person={person} reply={!household.waiting} /></span>
              </span>
              <MoveMenu api={api} ids={[person.id]} label={person.full} fromTable={null} />
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

const series = (parts: readonly string[]): string => parts.join(" and ");

export function Rail({
  api, households, query, onQuery, totals, pointed, strip, onFold, ifYes,
}: {
  api: SeatingApi;
  households: readonly RailHousehold[];
  query: string;
  onQuery: (next: string) => void;
  /** From the guest list: how many are coming to dinner, and how many have not replied. */
  totals: Readonly<{ coming: number; noReply: number }>;
  /** The household the header's next step has just pointed at. */
  pointed: string | null;
  /** Folded to a narrow strip: a count and a way to open it. Still a place to drop someone taken off a table. */
  strip: boolean;
  /** Folds the rail or brings it back. Null where the rail never folds. */
  onFold: ((shown: boolean) => void) | null;
  /** Who has a place already though they have not replied: "Holly and Seán have a place if they say yes". */
  ifYes: string | null;
}) {
  const [unfolded, setUnfolded] = useState(false);
  const shown = households
    .map((household) => ({ ...household, people: household.people.filter((p) => matches(p, query)) }))
    .filter((household) => household.people.length > 0);
  const coming = shown.filter((h) => !h.waiting);
  const waiting = shown.filter((h) => h.waiting && !h.notInvited);
  // An invitation that has not gone out is not a reply to wait for: those households are their own group.
  const notInvited = shown.filter((h) => h.waiting && h.notInvited);
  const left = households.flatMap((h) => h.people);
  const notInvitedLeft = left.filter((p) => p.notInvited).length;
  const waitingLeft = left.filter((p) => p.waiting).length - notInvitedLeft;
  const comingLeft = left.length - waitingLeft - notInvitedLeft;
  const notInvitedAll = [...api.people.values()].filter((p) => p.notInvited).length;
  const returning = api.drag !== null && api.drag.fromTable !== null;
  const searching = query.trim().length > 0;
  // Everyone who is coming has a place: the rail folds down to that, and the rest wait under one heading.
  const finished = comingLeft === 0 && totals.coming > 0;
  const folded = finished && !searching;
  const maybeLeft = waitingLeft + notInvitedLeft;
  // A search also answers "where is she sitting?": everyone already at a table who matches.
  const found = searching
    ? api.plan.tables.flatMap((table) => personsAt(api, table.id).filter((p) => matches(p, query)).map((person) => ({ person, table })))
    : [];
  const FOUND_MAX = 12;
  const rows = (list: readonly RailHousehold[]) => (
    <ul className={s.hhList}>{list.map((h) => <HouseholdRow key={h.id} api={api} household={h} forceOpen={searching} pointed={pointed === h.id} />)}</ul>
  );
  const maybe = (
    <>
      {waiting.length ? (
        <>
          <h3 className={s.railGroup}>
            No reply yet <span>{searching ? "not seated yet" : `${waitingLeft} of ${totals.noReply - notInvitedAll} still to seat${ifYes ? `. ${ifYes}.` : ""}`}</span>
          </h3>
          <p className={s.railNote}>Seat them now. We will flag it if they say no.</p>
          {rows(waiting)}
        </>
      ) : null}
      {notInvited.length ? (
        <>
          <h3 className={s.railGroup}>
            Not invited yet <span>{searching ? "not seated yet" : `${notInvitedLeft} of ${notInvitedAll} still to seat`}</span>
          </h3>
          <p className={s.railNote}>You can seat them before their invitation goes out.</p>
          {rows(notInvited)}
        </>
      ) : null}
    </>
  );
  const dropHint = returning ? <div className={s.railDrop} aria-hidden="true">{strip ? "Drop here" : "Drop here to take them off the table"}</div> : null;
  if (strip) {
    const count = comingLeft > 0 ? `${peopleCount(comingLeft)} coming still to seat` : maybeLeft > 0 ? `everyone coming has a place, ${maybeLeft} more if they say yes` : "everyone has a place";
    return (
      <aside className={s.rail} data-strip="true" data-drop="rail" data-returning={returning} data-over={returning && api.drag?.over === "rail"} aria-label="Still to seat">
        <button type="button" className={s.railStrip} data-rail-toggle aria-expanded={false} aria-label={`Still to seat: ${count}. Show the list`} title="Show Still to seat" onClick={() => onFold?.(true)}>
          <ShellIcon.chevronRight size={16} />
          {comingLeft > 0 ? <span className={s.railBadge}>{comingLeft}</span> : <span className={s.railBadge} data-done="true"><ShellIcon.checkCircle size={16} /></span>}
          <span className={s.railStripLabel}>Still to seat</span>
        </button>
        {dropHint}
      </aside>
    );
  }
  return (
    <aside className={s.rail} data-drop="rail" data-move-scope data-returning={returning} data-over={returning && api.drag?.over === "rail"} aria-label="Still to seat">
      <div className={s.railHead}>
        {onFold ? (
          <button type="button" className={`${ui.iconBtn} ${s.railFoldBtn}`} data-rail-toggle aria-expanded aria-label="Still to seat: hide the list" title="Hide Still to seat" onClick={() => onFold(false)}>
            <ShellIcon.chevronLeft size={16} />
          </button>
        ) : null}
        {finished ? (
          <>
            <h2 className={s.railTitle} data-done="true"><ShellIcon.checkCircle />{households.length === 0 ? "Everyone for dinner has a place" : "Everyone coming has a place"}</h2>
            <p className={s.railHint}>The plan is ready when you are.</p>
          </>
        ) : (
          <>
            <h2 className={s.railTitle}>Still to seat</h2>
            {households.length ? <p className={s.railHint}>Drag a household onto a table.</p> : null}
          </>
        )}
      </div>
      <label className={`${ui.search} ${s.railSearch}`}>
        <ShellIcon.search />
        <input type="search" value={query} onChange={(event) => onQuery(event.target.value)} placeholder="Search a name to see their table" aria-label="Find a guest" />
      </label>
      <div className={`${s.railBody} thin-scroll`}>
        {/* A phone has no dragging to discover, so the one way to seat someone is said once. */}
        {households.length && !searching && !(folded && !unfolded) ? <p className={s.railTap}>Tap Move to next to a household to give it a table.</p> : null}
        {searching && shown.length === 0 && found.length === 0 ? (
          <p className={s.railEmpty}>No guest for dinner matches “{query.trim()}”.</p>
        ) : null}
        {coming.length ? (
          <>
            <h3 className={s.railGroup}>
              Coming <span>{searching ? "not seated yet" : `${comingLeft} of ${totals.coming} still to seat`}</span>
            </h3>
            {rows(coming)}
          </>
        ) : null}
        {folded && maybeLeft > 0 ? (
          <>
            <button type="button" className={s.railFold} aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>
              <span>
                <span className={s.hhName}>If they say yes</span>
                <span className={s.hhSub}>
                  {series([waitingLeft ? `${waitingLeft} yet to reply` : "", notInvitedLeft ? `${notInvitedLeft} still to invite` : ""].filter(Boolean))} {maybeLeft === 1 ? "has" : "have"} no place yet
                </span>
              </span>
              <ShellIcon.chevronRight size={14} />
            </button>
            {unfolded ? maybe : null}
          </>
        ) : maybe}
        {found.length ? (
          <>
            <h3 className={s.railGroup}>Already at a table</h3>
            <ul className={s.foundList}>
              {found.slice(0, FOUND_MAX).map(({ person, table }) => (
                <li key={person.id}>
                  <button type="button" className={s.found} onClick={() => api.select(table.id)}>
                    <span><b>{person.full}</b><NeedBadge person={person} /> is at {tableWhere(table)}</span>
                    <ShellIcon.chevronRight size={14} />
                  </button>
                </li>
              ))}
            </ul>
            {found.length > FOUND_MAX ? <p className={s.foundMore}>and {found.length - FOUND_MAX} more at tables</p> : null}
          </>
        ) : null}
      </div>
      {dropHint}
    </aside>
  );
}

// ── The table panel ──────────────────────────────────────────────────────

export function TablePanel({
  api, table, onRename, onPlaces, onShape, onOneSide, onReorder, onClear, undoLast, onRemove, onClose,
}: {
  api: SeatingApi;
  table: PlanTable;
  onRename: (name: string) => void;
  onPlaces: (places: number) => void;
  onShape: (shape: PlanTable["shape"]) => void;
  /** For a long table: places along the far side only, or along both. */
  onOneSide: (oneSide: boolean) => void;
  onReorder: (ids: string[], moved: { id: string; to: number }) => void;
  /** Sends every guest here back to Still to seat. The couple stay. */
  onClear: () => void;
  /** Takes back this table's most recent change, while it still can be. */
  undoLast: (() => void) | null;
  onRemove: () => void;
  onClose: () => void;
}) {
  const persons = personsAt(api, table.id);
  const free = freePlaces(api.plan, table);
  const hasCouple = persons.some((p) => p.couple);
  const broken = api.broken.filter((pair) => pair.table.id === table.id);
  const split = api.split.filter((pair) => pair.tableA.id === table.id || pair.tableB.id === table.id);
  const number = `Table ${table.number}`;
  const oneSide = isOneSide(table);
  return (
    <SidePanel
      title={table.name.trim() || number}
      sub={<span className={s.tabular}>{number} · {persons.length} of {table.places} places taken</span>}
      onClose={onClose}
    >
      <div className={s.panelControls}>
        <label className={s.nameField}>
          <span className={s.stepperLabel}>Name</span>
          <input
            className={`${ui.input} ${s.nameInput}`}
            value={table.name}
            onChange={(event) => onRename(event.target.value)}
            onBlur={(event) => { if (!event.target.value.trim()) onRename(number); }}
            maxLength={24}
          />
        </label>
        <div className={s.stepper} role="group" aria-label="Places">
          <span className={s.stepperLabel}>Places</span>
          <button
            type="button"
            className={s.stepBtn}
            onClick={() => onPlaces(table.places - 1)}
            disabled={table.places <= Math.max(persons.length, 2)}
            aria-label="One place fewer"
            title={table.places <= persons.length ? "Every place here is taken" : undefined}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M3.5 8h9" /></svg>
          </button>
          <output className={s.stepValue} aria-live="polite">{table.places}</output>
          <button type="button" className={s.stepBtn} onClick={() => onPlaces(table.places + 1)} disabled={table.places >= (table.shape === "long" ? 40 : 16)} aria-label="One more place">
            <ShellIcon.plus size={14} />
          </button>
        </div>
        <div className={ui.segmented} role="group" aria-label="Shape">
          <button type="button" aria-pressed={table.shape === "round"} onClick={() => onShape("round")}>Round</button>
          <button type="button" aria-pressed={table.shape === "long"} onClick={() => onShape("long")}>Long</button>
        </div>
        {table.shape === "long" ? (
          <div className={s.sidesRow}>
            <span className={s.stepperLabel} id={`seating-sides-${table.id}`}>People sit along</span>
            <div className={ui.segmented} role="group" aria-labelledby={`seating-sides-${table.id}`}>
              <button type="button" aria-pressed={oneSide} onClick={() => onOneSide(true)}>One side</button>
              <button type="button" aria-pressed={!oneSide} onClick={() => onOneSide(false)}>Both sides</button>
            </div>
          </div>
        ) : null}
      </div>

      {broken.map((pair) => (
        <p key={`${pair.a.id}-${pair.b.id}`} className={`${ui.note} ${ui.noteWarn} ${s.panelNote}`}><ShellIcon.alert />{brokenLine(pair)} You asked to keep them apart.</p>
      ))}
      {split.map((pair) => (
        <p key={`split-${pair.a.id}-${pair.b.id}`} className={`${ui.note} ${ui.noteWarn} ${s.panelNote}`}><ShellIcon.alert />{splitLine(pair)} You asked to seat them together.</p>
      ))}

      <div className={ui.panelSection} data-move-scope>
        <p className={ui.panelLabel}>
          {persons.length === 0 ? "At this table" : oneSide ? "Along the far side, left to right, facing the room. Drag to change it." : "Around the table, in order. Drag to change it."}
        </p>
        {persons.length === 0 ? (
          <p className={s.panelEmpty}>No one here yet. Drag a household onto this table, or use Move to in Still to seat.</p>
        ) : (
          <ReorderList
            ariaLabel={`Order around ${table.name}`}
            className={s.order}
            items={persons.map((person) => ({ id: person.id, label: person.full }))}
            onReorder={(next, moved) => onReorder(next.map((item) => item.id), moved)}
            renderItem={(item) => {
              const person = api.people.get(item.id);
              if (!person) return null;
              const details = person.couple ? [] : [mealLabel(person.meal), person.isChild ? "Child" : null, person.notInvited ? "Not invited yet" : person.waiting ? "No reply yet" : null].filter(Boolean);
              const note = needNote(person);
              return (
                <div className={s.orderRow} data-person={person.id}>
                  <div className={s.orderText}>
                    <span className={s.orderName}>{person.full}<Marks person={person} /></span>
                    {person.couple ? <span className={s.orderSub}>The two of you</span> : <span className={s.orderSub}>{details.join(" · ")}</span>}
                    {/* The need in words, under the name: an allergy at full strength. */}
                    {note ? <span className={s.orderNeed} data-need={note.kind}>{note.text}</span> : null}
                  </div>
                  {person.couple ? null : <span className={s.rowMenus}><RuleMenu api={api} person={person} /><MoveMenu api={api} ids={[person.id]} label={person.full} fromTable={table.id} /></span>}
                </div>
              );
            }}
          />
        )}
        {free > 0 && persons.length > 0 ? <p className={s.panelFree}>{placesFree(free)}</p> : null}
        {undoLast ? (
          <p className={s.panelUndo}><button type="button" className={ui.linkBtn} data-table-undo onClick={undoLast}>Undo last move at this table</button></p>
        ) : null}
      </div>

      <div className={`${ui.panelSection} ${s.panelFoot}`}>
        {/* Never off: clearing a table with no guests says so at the foot of the screen. */}
        <button type="button" className={ui.ghostBtn} onClick={onClear}>Clear this table</button>
        <button type="button" className={ui.ghostBtn} onClick={onRemove} disabled={hasCouple || api.plan.tables.length <= 1}>Remove this table</button>
        <span className={s.panelFootNote}>
          {hasCouple ? "Clearing sends the guests here back to Still to seat. You two sit here, so the table stays." : "Either way, its people go back to Still to seat."}
        </span>
      </div>
    </SidePanel>
  );
}

// ── List view: the whole plan as names ───────────────────────────────────

function TableCard({ api, table }: { api: SeatingApi; table: PlanTable }) {
  const all = personsAt(api, table.id);
  const persons = all.filter((p) => matches(p, api.query));
  const state = tableState(api, table);
  const free = freePlaces(api.plan, table);
  const over = api.drag?.over === table.id;
  const broken = api.broken.filter((pair) => pair.table.id === table.id);
  const guests = all.filter((p) => !p.couple);
  const number = numberLabel(table);
  const showFree = state === "fit" || (over && state === "short");
  const full = all.length >= table.places;
  if (api.query.trim() && persons.length === 0) return null;
  return (
    <section className={s.card} data-drop={table.id} data-move-scope data-state={state} data-over={over} data-selected={api.selected === table.id} aria-label={table.name}>
      <header className={s.cardHead} data-drop-centre>
        <button type="button" className={s.cardTitle} data-table-open onClick={() => api.select(table.id)} aria-label={`Open ${table.name}`}>
          {table.name}<ShellIcon.chevronRight size={14} />
        </button>
        <span className={s.cardCount} data-free={showFree} data-full={full && !showFree}>
          {showFree ? (free ? placesFree(free) : "No places free") : <>{full ? <Tick /> : null}{all.length} of {table.places}</>}
        </span>
      </header>
      {/* The same summary row under every table: where it is and what is free, then the meals. */}
      <p className={s.cardSum}>
        <span>{[number, isOneSide(table) ? "one side, left to right" : null, free ? placesFree(free) : "Full"].filter(Boolean).join(" · ")}</span>
        <span>{guests.length ? mealsAtAGlance(guests) : "No meals yet"}</span>
      </p>
      {persons.length ? (
        <ul className={s.cardList}>
          {persons.map((person) => (
            <li key={person.id} className={s.cardRow} data-landed={api.landed.has(person.id)} data-lifted={api.drag?.ids.includes(person.id) && api.drag.fromTable === table.id}>
              <span
                className={s.cardName}
                data-couple={person.couple}
                onPointerDown={person.couple ? undefined : (event) => api.begin(event, { ids: [person.id], label: person.full, fromTable: table.id })}
              >
                {person.full}<Marks person={person} />
              </span>
              <span className={s.cardMeal}>{person.couple ? "" : person.meal === "no_preference" ? "" : mealLabel(person.meal)}</span>
              {person.couple ? <span className={s.cardMove} /> : (
                <span className={s.cardMove}><MoveMenu api={api} ids={[person.id]} label={person.full} fromTable={table.id} /></span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className={s.cardEmpty}>No one here yet.</p>
      )}
      {broken.map((pair) => (
        <p key={`${pair.a.id}-${pair.b.id}`} className={s.cardWarn}><ShellIcon.alert size={14} />{brokenLine(pair)}</p>
      ))}
      <ShortPopover api={api} table={table} />
    </section>
  );
}

export function ListView({ api }: { api: SeatingApi }) {
  const anyone = !api.query.trim() || api.plan.tables.some((table) => personsAt(api, table.id).some((p) => matches(p, api.query)));
  if (!anyone) return <p className={s.cardsEmpty}>No one at a table matches “{api.query.trim()}”.</p>;
  return (
    <div className={s.cards}>
      {api.plan.tables.map((table) => <TableCard key={table.id} api={api} table={table} />)}
    </div>
  );
}
