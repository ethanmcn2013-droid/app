"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { ShellIcon } from "@/components/shell/shell-icons";
import type { Household } from "@/lib/wedding/guests";
import { SEATING_SAMPLE, dinnerCount, type DinnerCount, type SeatTable } from "@/lib/wedding/suite-demo";
import { coupleSeatId, ruleFor, type SavedPlan, type SeatRule, type SeatingState } from "@/lib/wedding/seating";
import { createSeatingSaver, rebaseSeating, staleNotice, type SeatingSaver, type StaleSave } from "@/lib/wedding/seating-rebase";
import { saveSeatingAction } from "@/server/actions/wedding-guests";
import { useCoupleNames, useWedding } from "./wedding-context";
import { useSeatDrag, type DragInfo, type DropResult } from "./seating-drag";
import {
  SAMPLE_RULES, brokenPairs, buildPeople, freePlaces, guestCount, guestsOnly, isOneSide, listNames, matches, movePeople, occupants, peopleCount, railHouseholds, samplePlan, seatMap,
  setUpPlan, signDate, splitPairs, tableInSentence, undoMove,
  type Person,
  type MoveRecord, type Plan, type PlanTable,
} from "./seating-model";
import { ListView, Rail, TablePanel, focusSoon, householdButton, panelCloseButton, panelHeading, panelRow, railToggle, tableButton, type Ask, type SeatingApi } from "./seating-parts";
import { Room } from "./seating-room";
import { VenueRoom } from "./seating-venue";
import type { CoupleVenue } from "@/server/venue-console/couple";
import { ShareDialog, type Copy } from "./seating-share";
import { SuiteDialog, SuiteHead, SuitePage, SuiteTabs, TabPanel, clearConfirmation, showProblem, useUndo } from "./suite-ui";
import ui from "./suite.module.css";
import s from "./seating.module.css";

/**
 * Seating (design pass, 14 Dec 2026). Put people at tables by dragging them
 * there. Households stay together, every move saves at once and can be
 * undone, and the finished plan goes to the caterer, the venue and the guests.
 * A sample: the plan lives in this component and nothing is stored.
 */

export type SeatingSuiteProps = Readonly<{ projectName: string; weddingDate: string | null; today: string; households: readonly Household[]; saved?: SeatingState | null; venue?: CoupleVenue | null }>;

/** A saved plan, with anyone who has since left the list (or isn't coming to dinner) let go. */
function hydrate(saved: SavedPlan, people: Map<string, Person>): Plan {
  const at: Record<string, string[]> = {};
  for (const table of saved.tables) at[table.id] = (saved.at[table.id] ?? []).filter((id) => people.has(id));
  return { tables: saved.tables, at };
}

/** Rules about people who are still on the list. */
function knownRules(rules: readonly SeatRule[], people: Map<string, Person>): readonly SeatRule[] {
  return rules.filter((rule) => people.has(rule.a) && people.has(rule.b));
}

/** How long the screen waits after a change before it saves the plan. */
const SAVE_AFTER_MS = 450;

type Stage = "sample" | "first" | "own";
type View = "room" | "list";

const NARROW = "(max-width: 900px)";
/** Below this a table's panel and the full rail leave the room too little: the rail folds to a strip while a panel is open. */
const TIGHT = "(max-width: 1359px)";
const NOBODY: ReadonlySet<string> = new Set();

/** The last change at a table, kept so the table's own panel can take it back after the foot line has moved on. */
type TableChange = Readonly<{ record: MoveRecord; ids: readonly string[]; label: string; to: string | null }>;

/** Building the plan is a laptop job; a narrow screen reads it as lists. */
function useMedia(media: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(media);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(media).matches,
    () => false,
  );
}

/**
 * On a phone a table opens as a sheet from the foot of the screen, where the confirmation line can also sit.
 * While a line shows there, the sheet is given that much room at its foot, so the line never covers the sheet's last buttons.
 */
function useFootLine(active: boolean, slot: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const wrap = document.querySelector<HTMLElement>('body > [role="status"][aria-live="polite"]');
    const sheet = slot.current;
    if (!active || !wrap || !sheet) return;
    const measure = () => {
      const box = wrap.firstElementChild?.getBoundingClientRect();
      // Only a line at the foot of the screen needs room under the sheet's buttons; one shown at the top is already clear of them.
      const room = box && box.top > window.innerHeight / 2 ? Math.ceil(window.innerHeight - box.top) + 8 : 0;
      sheet.style.setProperty("--foot-line", `${room}px`);
    };
    measure();
    const observer = new MutationObserver(measure);
    observer.observe(wrap, { childList: true, subtree: true, characterData: true });
    return () => { observer.disconnect(); sheet.style.removeProperty("--foot-line"); };
  }, [active, slot]);
}

export function SeatingSuite({ projectName, weddingDate, today, households, saved = null, venue: venueNow = null }: SeatingSuiteProps) {
  const { sample, projectId, PARTNERS, PARTNER_IDS, SAMPLE_VIEWER: viewer } = useWedding();
  const couple = useMemo(() => (sample ? SEATING_SAMPLE.couple : PARTNER_IDS.map((id) => ({ id: coupleSeatId(id), firstName: PARTNERS[id]?.name ?? "You" }))), [sample, PARTNERS, PARTNER_IDS]);
  const people = useMemo(() => buildPeople(households, couple), [households, couple]);
  const guests = useMemo(() => guestsOnly(people), [people]);
  /** Held here, because the first visit and the plan each show it. */
  const [venue, setVenue] = useState(venueNow);
  const [stage, setStage] = useState<Stage>(sample ? "sample" : saved?.plan.tables.length ? "own" : "first");
  // The plan as it opened, which is also the first one the server is known to hold.
  const [opened] = useState(() => ({
    plan: sample ? samplePlan(people) : saved ? hydrate(saved.plan, people) : { tables: [], at: {} },
    rules: sample ? SAMPLE_RULES : knownRules(saved?.plan.rules ?? [], people),
    revision: saved?.revision ?? 0,
  }));
  const [plan, setPlan] = useState<Plan>(opened.plan);
  const [rules, setRules] = useState<readonly SeatRule[]>(opened.rules);
  const [rulePick, setRulePick] = useState<Readonly<{ personId: string; kind: SeatRule["kind"] }> | null>(null);
  const [chosenView, setChosenView] = useState<View>("room");
  const [selected, setSelectedId] = useState<string | null>(null);
  // On a smaller laptop the rail folds to a strip while a table is open. The couple can bring it back; it folds again with the next table.
  const [railShown, setRailShown] = useState(false);
  const [query, setQuery] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [landed, setLanded] = useState<ReadonlySet<string>>(NOBODY);
  const [sharing, setSharing] = useState(false);
  const [shareCopy, setShareCopy] = useState<Copy | null>(null);
  const [live, setLive] = useState("");
  const shareButton = useRef<HTMLButtonElement>(null);
  /** What opened the dialog, so closing it hands focus back there. */
  const shareFrom = useRef<HTMLElement | null>(null);
  const panelSlot = useRef<HTMLDivElement>(null);
  const landedTimer = useRef<number | undefined>(undefined);
  const [pointed, setPointed] = useState<string | null>(null);
  const pointedTimer = useRef<number | undefined>(undefined);
  const [lastAt, setLastAt] = useState<Readonly<Record<string, TableChange>>>({});
  /** The reorder in progress at a table: where its people were before the first step, and where the last step left them. */
  const reordered = useRef<{ tableId: string; id: string; before: readonly string[]; after: readonly string[] } | null>(null);
  useEffect(() => () => { window.clearTimeout(landedTimer.current); window.clearTimeout(pointedTimer.current); }, []);
  const done = useUndo();
  // Every change saves the whole plan a moment later; an Undo is a change too.
  // Each save names the revision it was made from. If the other partner saved
  // first, the server refuses it and sends the latest plan, which is shown at
  // once; Undo on that notice puts this person's change back on top of it.
  const current = useRef<SavedPlan>({ ...opened.plan, rules: opened.rules });
  const saver = useRef<SeatingSaver | null>(null);
  const onStale = useRef<((stale: StaleSave) => SavedPlan) | null>(null);
  const showLatest = ({ latest, mine, base }: StaleSave): SavedPlan => {
    const shown = hydrate(latest.plan, people);
    const shownRules = knownRules(latest.plan.rules, people);
    setPlan(shown);
    setRules(shownRules);
    setSelectedId((id) => (id && shown.tables.some((t) => t.id === id) ? id : null));
    const self = latest.by === viewer;
    const name = latest.by && !self ? PARTNERS[latest.by]?.name ?? null : null;
    const message = staleNotice(name, self);
    setLive(message);
    done(message, () => {
      // On top of whatever is showing now, which may be newer than the plan that came back.
      const next = rebaseSeating(current.current, base, mine);
      setPlan(hydrate(next, people));
      setRules(knownRules(next.rules, people));
    }, self ? "Undo puts back the change made here." : "Undo puts your change back on top of theirs.", 12000);
    return { ...shown, rules: shownRules };
  };
  useEffect(() => {
    current.current = { ...plan, rules };
    onStale.current = showLatest;
  });
  useEffect(() => {
    if (sample || !projectId) return;
    saver.current = createSeatingSaver({
      revision: opened.revision,
      base: { ...opened.plan, rules: opened.rules },
      send: (next, expectedRevision) => saveSeatingAction(projectId, { tables: next.tables, at: next.at, rules: next.rules }, expectedRevision),
      onStale: (stale) => onStale.current?.(stale) ?? stale.latest.plan,
      onProblem: showProblem,
    });
    return () => { saver.current = null; };
  }, [sample, projectId, opened]);
  useEffect(() => {
    if (sample || stage !== "own") return;
    // A name being typed can be blank for a moment; the table gets its number back on blur, and that saves.
    if (plan.tables.some((t) => !t.name.trim())) return;
    const timer = window.setTimeout(() => saver.current?.push({ tables: plan.tables, at: plan.at, rules }), SAVE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [plan, rules, sample, stage]);
  const narrow = useMedia(NARROW);
  const tight = useMedia(TIGHT);
  const view: View = narrow ? "list" : chosenView;

  /** Opens a table, or closes the panel. A sheet on a phone starts with a clear foot of the screen. */
  const setSelected = (id: string | null) => {
    if (id && narrow) clearConfirmation();
    if (id !== selected) setRailShown(false);
    setSelectedId(id);
  };
  useFootLine(narrow && selected !== null, panelSlot);

  const openShare = (copy: Copy | null, from: HTMLElement | null) => {
    shareFrom.current = from;
    setShareCopy(copy);
    setSharing(true);
  };

  const seats = useMemo(() => seatMap(plan), [plan]);
  const broken = useMemo(() => brokenPairs(plan, people, rules), [plan, people, rules]);
  const split = useMemo(() => splitPairs(plan, people, rules), [plan, people, rules]);
  const rail = useMemo(() => railHouseholds(households, people, seats), [households, people, seats]);
  // One count of dinner, shared with Guests and Money. Seating adds only who has a place.
  const dinner = useMemo(() => dinnerCount(households), [households]);
  const comingSeated = guests.filter((p) => !p.waiting && seats.has(p.id)).length;
  const comingLeft = dinner.coming - comingSeated;
  const waitingSeated = guests.filter((p) => p.waiting && seats.has(p.id)).length;
  const coupleTable = plan.tables.find((table) => occupants(plan, table.id).some((id) => people.get(id)?.couple)) ?? null;
  /** Everyone who is coming has a place: the moment the plan is ready to share. */
  const finished = dinner.coming > 0 && comingLeft === 0;
  const selectedTable = plan.tables.find((t) => t.id === selected) ?? null;

  /** Closing the panel hands focus back to the table it was showing. */
  const closePanel = () => {
    const id = selected;
    setSelected(null);
    focusSoon(() => tableButton(id) ?? shareButton.current);
  };

  /** Marks a household's row in Still to seat for a moment, so the eye finds it. */
  const markRow = (householdId: string) => {
    setPointed(householdId);
    window.clearTimeout(pointedTimer.current);
    pointedTimer.current = window.setTimeout(() => setPointed(null), 1600);
  };

  /**
   * Where focus goes when people are put back: their table, or their row in Still to seat.
   * Focus is shown wherever it lands, and the row is marked for a moment, since an Undo pressed with a mouse would otherwise leave no sign of where they went.
   */
  const focusPeople = (ids: readonly string[], tableId: string | null) => {
    const first = people.get(ids[0] ?? "");
    if (!tableId && first) markRow(first.householdId);
    focusSoon(() => (tableId ? tableButton(tableId) : first ? householdButton(first.householdId) ?? railToggle() : null) ?? shareButton.current, true);
  };

  /** Remembers a change against every table it touched. */
  const remember = (change: TableChange) => {
    const touched = new Set<string>(change.to ? [change.to] : []);
    for (const where of Object.values(change.record.from)) if (where) touched.add(where.tableId);
    setLastAt((current) => ({ ...current, ...Object.fromEntries([...touched].map((id) => [id, change])) }));
  };

  /** One move: seat, move between tables, or (with `to` null) back to still to seat. Saves at once, with Undo. */
  const commit = (ids: readonly string[], label: string, to: string | null, fromTable: string | null, addPlaces = 0) => {
    const table = to ? plan.tables.find((t) => t.id === to) : null;
    if (ids.length === 0 || (to && !table)) return;
    const { plan: next, record } = movePeople(plan, ids, to, addPlaces);
    setPlan(next);
    remember({ record, ids, label, to });
    if (to) {
      setLanded(new Set(ids));
      window.clearTimeout(landedTimer.current);
      landedTimer.current = window.setTimeout(() => setLanded(NOBODY), 700);
    }
    const message = !table ? `${label} moved back to Still to seat` : fromTable ? `${label} moved to ${table.name}` : `${label} seated at ${table.name}`;
    // Someone with no reply yet can be given a place, but the headline counts only people who are coming. Say so.
    const waiting = table ? ids.filter((id) => people.get(id)?.waiting).length : 0;
    const notCounted = waiting === 0 ? null
      : waiting === ids.length ? "They have not replied yet, so they are not counted until they do."
      : `${waiting} of them ${waiting === 1 ? "has" : "have"} not replied yet, so ${waiting === 1 ? "that one is" : "those are"} not counted until they do.`;
    // The move that seats the last guest who is coming says so, once, where the couple are looking.
    const comingAfter = guests.filter((p) => !p.waiting && Object.values(next.at).some((list) => list.includes(p.id))).length;
    const lastOne = table && !finished && dinner.coming > 0 && comingAfter === dinner.coming ? "That is everyone who is coming." : null;
    const body = [table && addPlaces ? `${table.name} now has ${table.places + addPlaces} places.` : null, notCounted, lastOne].filter(Boolean).join(" ") || undefined;
    setLive(`${message}.${body ? ` ${body}` : ""}`);
    done(message, () => {
      setPlan((current) => undoMove(current, record));
      setLive(`Undone. ${label} ${fromTable ? "is back where they were" : "is back in Still to seat"}.`);
      focusPeople(ids, fromTable);
    }, body);
  };

  const onDrop = (info: DragInfo, target: string): DropResult => {
    if (target === "rail") {
      if (!info.fromTable) return "none";
      commit(info.ids, info.label, null, info.fromTable);
      focusPeople(info.ids, null);
      return "landed";
    }
    const table = plan.tables.find((t) => t.id === target);
    if (!table || table.id === info.fromTable) return "none";
    if (info.ids.length <= freePlaces(plan, table)) {
      commit(info.ids, info.label, table.id, info.fromTable);
      // A mouse drop leaves focus on the table that took it, never on the page.
      focusSoon(() => tableButton(table.id));
      return "landed";
    }
    setAsk({ ids: info.ids, label: info.label, tableId: table.id, fromTable: info.fromTable });
    return "ask";
  };

  const answerAsk = (choice: "add" | "part" | "cancel") => {
    const pending = ask;
    setAsk(null);
    if (pending) focusSoon(() => tableButton(pending.tableId));
    const table = pending ? plan.tables.find((t) => t.id === pending.tableId) : null;
    if (!pending || !table || choice === "cancel") return;
    const free = freePlaces(plan, table);
    if (choice === "add") {
      commit(pending.ids, pending.label, table.id, pending.fromTable, pending.ids.length - free);
    } else {
      const some = pending.ids.slice(0, free);
      commit(some, listNames(some.map((id) => people.get(id)?.first ?? "")), table.id, pending.fromTable);
    }
  };

  const { drag, begin, wasDrag, ghost } = useSeatDrag(onDrop);

  const api: SeatingApi = {
    plan, people, drag, begin, wasDrag, ask, answerAsk, landed, query, broken, split, rules, selected,
    pickRule: (personId, kind) => setRulePick({ personId, kind }),
    removeRule: (rule) => {
      const a = people.get(rule.a)?.first ?? "They", b = people.get(rule.b)?.first ?? "them";
      setRules((list) => list.filter((r) => r.id !== rule.id));
      const message = rule.kind === "together" ? `${a} and ${b} no longer need to sit together` : `${a} and ${b} no longer need to be kept apart`;
      setLive(`${message}.`);
      done(message, () => setRules((list) => [...list, rule]));
    },
    move: (ids, label, to, fromTable, addPlaces = 0) => commit(ids, label, to, fromTable, addPlaces),
    select: setSelected,
  };

  const editTable = (id: string, patch: Partial<PlanTable>) =>
    setPlan((current) => ({ ...current, tables: current.tables.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

  /** A new round table at the foot of the room, the size most tables already are. Drag it where it goes. */
  const addTable = () => {
    const number = Math.max(0, ...plan.tables.map((t) => t.number)) + 1;
    const sizes = plan.tables.filter((t) => !isOneSide(t)).map((t) => t.places);
    const places = sizes.sort((a, b) => sizes.filter((n) => n === b).length - sizes.filter((n) => n === a).length)[0] ?? 8;
    const id = `t${number}-${Date.now().toString(36)}`;
    const table: PlanTable = { id, number, name: `Table ${number}`, shape: "round", places, x: 0.5, y: 0.94 };
    const before = plan;
    setPlan({ tables: [...plan.tables, table], at: { ...plan.at, [id]: [] } });
    setSelected(id);
    const message = `Table ${number} added`;
    setLive(`${message}, with ${places} places.`);
    done(message, () => { setPlan(before); setSelected(null); focusSoon(() => shareButton.current); }, `${places} places. Drag it where it goes in the room.`);
    focusSoon(() => panelHeading() ?? tableButton(id));
  };

  const removeTable = (table: PlanTable) => {
    const before = plan;
    const count = occupants(plan, table.id).length;
    const at = { ...plan.at };
    delete at[table.id];
    setPlan({ tables: plan.tables.filter((t) => t.id !== table.id), at });
    setSelected(null);
    const message = `${table.name} removed`;
    setLive(`${message}.`);
    done(message, () => { setPlan(before); focusSoon(() => tableButton(table.id)); }, count ? `${peopleCount(count)} went back to Still to seat.` : undefined);
    focusSoon(() => tableButton(plan.tables.find((t) => t.id !== table.id)?.id ?? null) ?? shareButton.current);
  };

  /** Empties a table in one go. The couple keep their places. */
  const clearTable = (table: PlanTable) => {
    const ids = occupants(plan, table.id).filter((id) => !people.get(id)?.couple);
    if (ids.length === 0) {
      // Nothing to clear: say so where every other change is confirmed, with nothing to undo.
      const message = occupants(plan, table.id).length ? `No guests to clear at ${tableInSentence(table)}` : `${table.name} is already empty`;
      setLive(`${message}.`);
      done(message);
      return;
    }
    const { plan: next, record } = movePeople(plan, ids, null);
    setPlan(next);
    remember({ record, ids, label: peopleCount(ids.length), to: null });
    const message = `${table.name} cleared`;
    const body = `${peopleCount(ids.length)} went back to Still to seat.${ids.length < occupants(plan, table.id).length ? " The two of you stay." : ""}`;
    setLive(`${message}. ${body}`);
    done(message, () => {
      setPlan((current) => undoMove(current, record));
      setLive(`Undone. ${peopleCount(ids.length)} ${ids.length === 1 ? "is" : "are"} back at ${table.name}.`);
      focusSoon(() => panelCloseButton() ?? tableButton(table.id));
    }, body);
    focusSoon(panelCloseButton);
  };

  /**
   * A table's last change can be taken back from its own panel for as long as the people it moved are still where it put them.
   * Undoing it puts only those people back; every later change stays.
   */
  const changeAt = (table: PlanTable): TableChange | null => {
    const change = lastAt[table.id];
    if (!change) return null;
    const still = change.ids.every((id) => (seats.get(id) ?? null) === change.to);
    const homes = Object.values(change.record.from).every((where) => where === null || plan.tables.some((t) => t.id === where.tableId));
    return still && homes ? change : null;
  };

  const undoAt = (table: PlanTable) => {
    const change = changeAt(table);
    if (!change) return;
    setPlan((current) => undoMove(current, change.record));
    setLastAt((current) => Object.fromEntries(Object.entries(current).filter(([, kept]) => kept !== change)));
    const homes = [...new Set(Object.values(change.record.from).map((where) => where?.tableId ?? ""))];
    const home = homes.length === 1 ? plan.tables.find((t) => t.id === homes[0]) : undefined;
    const back = home ? `at ${tableInSentence(home)}` : homes.some(Boolean) ? "where they were" : "in Still to seat";
    const message = `${change.label} ${/\bpeople$| and /.test(change.label) ? "are" : "is"} back ${back}`;
    setLive(`Undone. ${message}.`);
    // The foot line now says what was undone, and offers nothing stale.
    done(message);
    // Focus follows the person: their row here if this is where they are again, the table's heading if they have left it.
    const here = change.ids.find((id) => change.record.from[id]?.tableId === table.id);
    focusSoon(() => (here ? panelRow(here) : null) ?? panelHeading() ?? panelCloseButton(), true);
  };

  /**
   * A new order around a table, by dragging or from the keyboard: confirmed in the foot line, with Undo.
   * Several steps with the arrow keys for one person are one change, so Undo puts them back where they started.
   */
  const reorderAt = (table: PlanTable, ids: string[], moved: { id: string; to: number }) => {
    const now = occupants(plan, table.id);
    const last = reordered.current;
    const before = last && last.tableId === table.id && last.id === moved.id && last.after.join() === now.join() ? last.before : now;
    reordered.current = { tableId: table.id, id: moved.id, before, after: ids };
    setPlan((current) => ({ ...current, at: { ...current.at, [table.id]: ids } }));
    const who = people.get(moved.id)?.first ?? "They";
    const message = `${who} moved to place ${moved.to + 1}`;
    setLive(`${message} of ${ids.length} at ${tableInSentence(table)}.`);
    done(message, () => {
      reordered.current = null;
      // Only the order goes back: anyone seated here or moved away since stays as they are.
      setPlan((current) => {
        const there = current.at[table.id] ?? [];
        const same = there.length === before.length && before.every((id) => there.includes(id));
        return same ? { ...current, at: { ...current.at, [table.id]: before } } : current;
      });
      setLive(`Undone. ${who} is back at place ${before.indexOf(moved.id) + 1}.`);
      focusSoon(() => panelRow(moved.id) ?? panelHeading() ?? tableButton(table.id), true);
    });
  };

  /** The next household to seat: its row in Still to seat comes into view, takes focus and is marked for a moment. */
  const pointTo = (householdId: string) => {
    setQuery("");
    setRailShown(true);
    markRow(householdId);
    focusSoon(() => {
      const row = householdButton(householdId);
      row?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return row;
    });
  };

  /** Adds a rule and says at once if the plan already breaks it. The couple decide; nothing is moved for them. */
  const addRule = (personId: string, otherId: string, kind: SeatRule["kind"]) => {
    const a = people.get(personId), b = people.get(otherId);
    setRulePick(null);
    if (!a || !b) return;
    const existing = ruleFor(rules, personId, otherId);
    const rule: SeatRule = { id: `rule-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, kind, a: personId, b: otherId };
    setRules((list) => [...list.filter((r) => r !== existing), rule]);
    const ta = seats.get(personId), tb = seats.get(otherId);
    const tableA = plan.tables.find((t) => t.id === ta), tableB = plan.tables.find((t) => t.id === tb);
    const message = kind === "together" ? `${a.first} and ${b.first} will sit together` : `${a.first} and ${b.first} will be kept apart`;
    const warning = kind === "apart" && tableA && ta === tb ? `They are both at ${tableA.name} now. Move one of them, or leave it: it is your call.`
      : kind === "together" && tableA && tableB && ta !== tb ? `${a.first} is at ${tableA.name} and ${b.first} at ${tableB.name}. Move one of them to sit together.`
      : existing && existing.kind !== kind ? `This replaces the rule to ${existing.kind === "together" ? "seat them together" : "keep them apart"}.`
      : undefined;
    setLive(`${message}.${warning ? ` ${warning}` : ""}`);
    done(message, () => setRules((list) => [...list.filter((r) => r.id !== rule.id), ...(existing ? [existing] : [])]), warning);
    focusSoon(() => panelHeading() ?? shareButton.current);
  };

  const leaveFirstVisit = (next: Plan | null) => {
    if (!next && !sample) return;
    setPlan(next ?? samplePlan(people));
    setStage(next ? "own" : "sample");
    setChosenView("room");
    setSelected(null);
    setAsk(null);
    setQuery("");
    setLastAt({});
  };

  /** A room their venue set out, laid over the plan like any other change: it saves at once. */
  const layRoom = (next: Pick<SavedPlan, "tables" | "at">) => {
    if (stage === "first") { leaveFirstVisit({ tables: next.tables, at: { ...next.at } }); return; }
    setPlan({ tables: next.tables, at: { ...next.at } });
    setSelected(null);
    setAsk(null);
    setLastAt({});
  };

  // The first visit is one question in a centred column, the same as Guests: no header above it.
  if (stage === "first") {
    return (
      <SuitePage>
        <FirstVisit dinner={dinner} projectName={projectName} coupleIds={couple.map((c) => c.id)} onSetUp={leaveFirstVisit} onLeave={sample ? () => leaveFirstVisit(null) : null}
          offer={venue && projectId ? <VenueRoom venue={venue} onVenue={(next) => setVenue((was) => was && next(was))} projectId={projectId} plan={plan} dinner={dinner.coming + couple.length} sayAs="offer" onPlan={layRoom} /> : null} />
      </SuitePage>
    );
  }

  // The same shape as Guests: the strong part first, then what it is out of. Everything else is said once, in the rail.
  // When the last guest who is coming is seated, the headline and its basis change once, calmly, and point at the next step.
  const headline = finished
    ? <span key="done" className={s.settle}>Everyone has a place</span>
    : <span key="count">{comingSeated} seated <em>of {dinner.coming} coming to dinner</em></span>;
  const inSentence = (name: string) => (/\b(household|family)$/i.test(name) ? `the ${name}` : name);
  // Who is coming and has no place yet: named while they are few enough to say in one breath.
  const comingRows = rail.filter((household) => !household.waiting);
  const nextUp = comingRows[0] ?? null;
  const nextName = nextUp ? inSentence(nextUp.name) : "";
  const leftNames = comingRows.length > 0 && comingRows.length <= 3
    ? `: ${listNames(comingRows.map((household) => (household.people.length === household.size ? inSentence(household.name) : listNames(household.people.filter((p) => !p.waiting).map((p) => p.first)))))}`
    : "";
  // Who has a place but is not in the headline's count: said once, under No reply yet in the rail, where the rest of that group is.
  // One or two households are named; more are counted.
  const placedWaiting = guests.filter((p) => p.waiting && seats.has(p.id)).sort((a, b) => a.first.localeCompare(b.first, "en-IE"));
  const ifYes = placedWaiting.length === 0 ? null
    : new Set(placedWaiting.map((p) => p.householdId)).size <= 2 ? `${listNames(placedWaiting.map((p) => p.first))} ${placedWaiting.length === 1 ? "has" : "have"} a place if they say yes`
    : `${guestCount(placedWaiting.length)} have a place if they say yes`;
  const basis = finished
    ? [
        <span key="done" className={s.settle}>
          All {dinner.coming} guests coming to dinner are seated{coupleTable ? `, and the two of you are at ${tableInSentence(coupleTable)}` : ""}.
          {waitingSeated ? ` ${waitingSeated === 1 ? "1 other with a place has" : `${waitingSeated} others with a place have`} not replied yet.` : ""}
        </span>,
      ]
    : [
        // Two parts at most: who still needs a table, and the next step.
        `${comingLeft} still ${comingLeft === 1 ? "needs" : "need"} a table${leftNames}`,
        ...(nextUp ? [<button key="next" type="button" className={ui.linkBtn} onClick={() => pointTo(nextUp.id)}>Seat {nextName} next</button>] : []),
      ];
  // A smaller laptop with a table open: the rail is a strip, so the room keeps a comfortable layout.
  const foldable = !narrow && tight && selectedTable !== null;
  const strip = foldable && !railShown;
  const toggleRail = (shown: boolean) => { setRailShown(shown); focusSoon(railToggle); };
  const work = (
    <div className={s.work} data-panel={selectedTable !== null} data-view={view} data-rail={strip ? "strip" : "full"} data-finished={finished}>
      <Rail api={api} households={rail} query={query} onQuery={setQuery} totals={dinner} pointed={pointed} strip={strip} onFold={foldable ? toggleRail : null} ifYes={ifYes} />
      <div className={s.main}>
        {view === "room"
          ? <Room api={api} finished={finished} onMoveTable={(id, x, y) => editTable(id, { x, y })} />
          : <ListView api={api} />}
      </div>
      {selectedTable ? (
        <div ref={panelSlot} className={`${s.panelSlot} thin-scroll`} data-panel-slot>
          <TablePanel
            key={selectedTable.id}
            api={api}
            table={selectedTable}
            onRename={(name) => editTable(selectedTable.id, { name })}
            onPlaces={(places) => {
              editTable(selectedTable.id, { places });
              setLive(`${selectedTable.name} now has ${places} places.`);
            }}
            onShape={(shape) => editTable(selectedTable.id, { shape })}
            onOneSide={(oneSide) => {
              editTable(selectedTable.id, { oneSide });
              setLive(oneSide ? `${selectedTable.name} now seats along one side, facing the room.` : `${selectedTable.name} now seats along both sides.`);
            }}
            onReorder={(ids, moved) => reorderAt(selectedTable, ids, moved)}
            onClear={() => clearTable(selectedTable)}
            undoLast={changeAt(selectedTable) ? () => undoAt(selectedTable) : null}
            onRemove={() => removeTable(selectedTable)}
            onClose={closePanel}
          />
        </div>
      ) : null}
    </div>
  );

  return (
    <SuitePage wide>
      {/* The header's button keeps its place at the right; a long basis wraps beside it, not under it. */}
      <div className={s.headWrap}>
        <SuiteHead
          title="Seating"
          projectName={projectName}
          weddingDate={weddingDate}
          today={today}
          headline={headline}
          basis={basis}
          sample={sample}
          actions={<button ref={shareButton} type="button" className={`${ui.btnPrimary} ${s.shareBtn}`} data-share-open data-ready={finished} onClick={(event) => openShare(null, event.currentTarget)}>Finish and share</button>}
        />
      </div>
      {venue && projectId ? <VenueRoom venue={venue} onVenue={(next) => setVenue((was) => was && next(was))} projectId={projectId} plan={plan} dinner={dinner.coming + couple.length} onPlan={layRoom} /> : null}
      {finished ? <PlanCard projectName={projectName} weddingDate={weddingDate} onPrint={(from) => openShare("sign", from)} /> : null}
      {narrow ? (
        // Building the room is a laptop job, so a phone gets the list alone: no tab bar for a single view.
        // The households come first; the note about the room follows the lists.
        <>
          {work}
          <p className={s.phoneNote}>The room view is on a bigger screen. Everything else is here.</p>
        </>
      ) : (
        <>
          <SuiteTabs<View>
            label="Seating"
            idBase="seating"
            value={view}
            onChange={setChosenView}
            tabs={[{ id: "room", label: "Room" }, { id: "list", label: "List" }]}
          />
          <TabPanel idBase="seating" tab={view}>{work}</TabPanel>
        </>
      )}

      <p className={s.pageEnd}>
        <button type="button" className={ui.btn} onClick={addTable} disabled={plan.tables.length >= 80}>Add a table</button>
      </p>
      {sample ? (
        <p className={`${ui.stateSwitch} ${s.pageEnd}`} data-state-switch="">
          {stage === "sample"
            ? <button type="button" className={ui.linkBtn} onClick={() => { setStage("first"); setSelected(null); setAsk(null); }}>See the first visit</button>
            : <button type="button" className={ui.linkBtn} onClick={() => leaveFirstVisit(null)}>Back to the sample</button>}
        </p>
      ) : null}
      {rulePick ? (
        <RulePicker
          person={people.get(rulePick.personId) ?? null}
          kind={rulePick.kind}
          people={guests}
          seats={seats}
          plan={plan}
          rules={rules}
          onPick={(otherId) => addRule(rulePick.personId, otherId, rulePick.kind)}
          onClose={() => { setRulePick(null); focusSoon(() => panelHeading() ?? shareButton.current); }}
        />
      ) : null}

      <p className={ui.srOnly} aria-live="polite">{live}</p>
      {ghost}
      <ShareDialog
        open={sharing}
        onClose={() => { setSharing(false); setShareCopy(null); focusSoon(() => shareFrom.current ?? shareButton.current); }}
        copy={shareCopy}
        onCopy={setShareCopy}
        plan={plan}
        people={people}
        broken={broken}
        split={split}
        rules={rules}
        dinner={dinner}
        projectName={projectName}
        weddingDate={weddingDate}
        onOpenTable={(tableId) => {
          // The dialog steps aside and the table opens: its panel takes focus as it arrives.
          setSharing(false);
          setShareCopy(null);
          setSelected(tableId);
          // The closing dialog hands focus back to what opened it; the panel takes it again, since that is where the couple now are.
          const toPanel = () => { if (!document.activeElement?.closest("[data-panel-slot]")) (panelHeading() ?? tableButton(tableId))?.focus(); };
          for (const ms of [0, 140, 340, 640]) window.setTimeout(toPanel, ms);
        }}
      />
    </SuitePage>
  );
}

// ── The finished plan: a card to show someone ────────────────────────────

/**
 * Shown once everyone who is coming has a place. The same ivory paper, serif and gold ampersand as the
 * copies for the caterer and the venue and Money's one-page statement: the plan, as a thing made.
 */
function PlanCard({ projectName, weddingDate, onPrint }: {
  projectName: string;
  weddingDate: string | null;
  onPrint: (from: HTMLElement) => void;
}) {
  const couple = useCoupleNames(projectName);
  const date = signDate(weddingDate);
  return (
    <section className={`${s.paper} ${s.planCard} ${s.settle}`} data-plan-card aria-label="The finished table plan">
      <div className={s.planWho}>
        <p className={s.paperEyebrow}>The table plan for</p>
        <p className={s.paperNames}>{couple[0]} <i>&amp;</i> {couple[1]}</p>
        {date ? <p className={s.paperWhen}>{date}</p> : null}
      </div>
      <span className={s.planRule} aria-hidden="true" />
      <div className={s.planDo}>
        <p className={s.planDone}>Everyone has a place</p>
        <div className={s.planActions}>
          {/* Sharing is the header's one button, in every state; the card keeps the step that is its own. */}
          <button type="button" className={ui.btn} data-plan-print onClick={(event) => onPrint(event.currentTarget)}>Print the table plan</button>
        </div>
      </div>
    </section>
  );
}

// ── First visit: one question ────────────────────────────────────────────

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (next: number) => void }) {
  return (
    <div className={s.stepper} role="group" aria-label={label}>
      <span className={s.stepperLabel}>{label}</span>
      <button type="button" className={s.stepBtn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`${label}: one fewer`}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M3.5 8h9" /></svg>
      </button>
      <output className={s.stepValue} aria-live="polite">{value}</output>
      <button type="button" className={s.stepBtn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`${label}: one more`}>
        <ShellIcon.plus size={14} />
      </button>
    </div>
  );
}

/** A small drawing of the tables as chosen: circles or long tables with a dot for each place, and the two of you marked. */
function Sketch({ plan, caption }: { plan: Plan; caption: string }) {
  const W = 460;
  const H = 128;
  const top = plan.tables.find((table) => isOneSide(table)) ?? null;
  const rest = plan.tables.filter((table) => table !== top);
  const rows = [...new Set(rest.map((table) => table.y))].sort((a, b) => a - b);
  const cols = Math.max(1, ...rows.map((y) => rest.filter((table) => table.y === y).length));
  const rowGap = rows.length > 1 ? (rows[1]! - rows[0]!) * (H - 16) : 52;
  const r = Math.min(18, Math.max(4, Math.min(rowGap, W / cols) / 2 - 6));
  const dot = Math.min(2.6, Math.max(1.3, r * 0.16));
  const coupleAt = plan.tables.find((table) => (plan.at[table.id] ?? []).length > 0) ?? null;
  const rounds = rest.filter((table) => table.shape === "round").length;
  const longs = rest.length - rounds;
  const label = [top ? "a top table" : null, rounds ? `${rounds} round ${rounds === 1 ? "table" : "tables"}` : null, longs ? `${longs} long ${longs === 1 ? "table" : "tables"}` : null]
    .filter(Boolean).join(" and ");
  return (
    <figure className={s.sketch}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`A sketch of the room: ${label}, ${plan.tables[0]?.places ?? 0} places at each.`}>
        {plan.tables.map((table) => {
          const cx = table.x * W;
          const cy = 8 + table.y * (H - 16);
          const places = table.places;
          const mine = table === coupleAt;
          if (table === top) {
            const width = Math.min(W * 0.62, places * 15 + 12);
            const middle = Math.floor(places / 2) - 1;
            return (
              <g key={table.id}>
                <rect className={s.sketchTable} x={cx - width / 2} y={cy - 7} width={width} height={14} rx={4} />
                {Array.from({ length: places }, (_, i) => (
                  <circle key={i} className={s.sketchDot} data-us={mine && (i === middle || i === middle + 1)} cx={cx - width / 2 + (width / places) * (i + 0.5)} cy={cy - 7 - 5} r={dot} />
                ))}
              </g>
            );
          }
          if (table.shape === "long") {
            const width = r * 2.5;
            const height = r * 0.9;
            const above = Math.ceil(places / 2);
            return (
              <g key={table.id}>
                <rect className={s.sketchTable} x={cx - width / 2} y={cy - height / 2} width={width} height={height} rx={Math.min(4, height / 3)} />
                {Array.from({ length: places }, (_, i) => {
                  const upper = i < above;
                  const n = upper ? above : places - above;
                  const k = upper ? i : i - above;
                  return <circle key={i} className={s.sketchDot} data-us={mine && i < 2} cx={cx - width / 2 + (width / n) * (k + 0.5)} cy={cy + (upper ? -1 : 1) * (height / 2 + dot + 2)} r={dot} />;
                })}
              </g>
            );
          }
          return (
            <g key={table.id}>
              <circle className={s.sketchTable} cx={cx} cy={cy} r={r} />
              {Array.from({ length: places }, (_, i) => {
                const angle = (-90 + (360 / places) * i) * (Math.PI / 180);
                return <circle key={i} className={s.sketchDot} data-us={mine && i < 2} cx={cx + Math.cos(angle) * (r + dot + 2)} cy={cy + Math.sin(angle) * (r + dot + 2)} r={dot} />;
              })}
            </g>
          );
        })}
      </svg>
      <figcaption className={s.tabular}>{caption}</figcaption>
    </figure>
  );
}

function FirstVisit({ dinner, projectName, coupleIds, onSetUp, onLeave, offer }: { offer: ReactNode; dinner: DinnerCount; projectName: string; coupleIds: readonly string[]; onSetUp: (plan: Plan) => void; onLeave: (() => void) | null }) {
  const [each, setEach] = useState(8);
  const [chosenCount, setChosenCount] = useState<number | null>(null);
  const [shape, setShape] = useState<SeatTable["shape"]>("round");
  const [topTable, setTopTable] = useState(true);
  // The same sum Guests shows: every guest who might come, plus the couple, against what the venue seats.
  const everyone = dinner.places;
  const venue = useWedding().GUESTS_SAMPLE.dinnerPlaces;
  const suggested = Math.max(1, Math.ceil(everyone / each));
  const count = chosenCount ?? suggested;
  const places = count * each;
  const short = everyone - places;
  const over = venue === null ? 0 : places - venue;
  const tablesOf = `${count} ${count === 1 ? "table" : "tables"} of ${each} is ${places} places.`;
  const sketch = useMemo(() => setUpPlan(count, each, shape, topTable, coupleIds), [count, each, shape, topTable, coupleIds]);
  // The same names the guest sign prints.
  const couple = useCoupleNames(projectName);
  return (
    <div className={ui.first}>
      <p className={ui.firstEyebrow}>For {couple[0]} and {couple[1]}’s wedding</p>
      <h1 className={ui.firstTitle}>How many tables, and how many at each?</h1>
      <p className={ui.firstBody}>Most venues use round tables of 8 to 10. Ask yours, or leave this as it is: you can change it later.</p>
      {offer}
      <div className={s.firstFields}>
        <div className={s.firstSteppers}>
          <Stepper label="Tables" value={count} min={1} max={20} onChange={setChosenCount} />
          <Stepper label="Places at each" value={each} min={4} max={12} onChange={setEach} />
        </div>
        <div className={s.firstRow}>
          <span className={s.firstRowText}>
            <span className={s.firstRowLabel} id="seating-first-shape">Tables are</span>
            <span className={s.firstRowHint} id="seating-first-shape-hint">Long is one straight table.</span>
          </span>
          <div className={ui.segmented} role="group" aria-labelledby="seating-first-shape" aria-describedby="seating-first-shape-hint">
            <button type="button" aria-pressed={shape === "round"} onClick={() => setShape("round")}>Round</button>
            <button type="button" aria-pressed={shape === "long"} onClick={() => setShape("long")}>Long</button>
          </div>
        </div>
        <div className={s.firstRow}>
          <span className={s.firstRowText}>
            <span className={s.firstRowLabel} id="seating-first-top">We’ll have a top table</span>
            <span className={s.firstRowHint} id="seating-first-top-hint">The top table is the long one where the two of you sit.</span>
          </span>
          <button type="button" role="switch" aria-checked={topTable} aria-labelledby="seating-first-top" aria-describedby="seating-first-top-hint" className={s.switch} onClick={() => setTopTable(!topTable)}>
            <i aria-hidden="true" />
          </button>
        </div>
        {/* The sum, said once: who there may be to seat, then what these tables come to. */}
        <p className={s.firstSum} data-warn={short > 0 || over > 0} aria-live="polite">
          <span>{dinner.atMost} {dinner.atMost === 1 ? "guest" : "guests"} at most, plus the two of you, is {everyone}.{venue === null ? "" : ` The venue seats ${venue}.`}</span>{" "}
          {short > 0
            ? `${tablesOf} That is ${short} fewer than the ${everyone} you may need. You can add tables later.`
            : over > 0
              ? `${tablesOf} That is ${over} more than the venue seats, so not every place can be filled.`
              : `${tablesOf} That covers everyone${short < 0 ? `, with ${-short} to spare` : ""}.`}
        </p>
        <Sketch plan={sketch} caption={`For ${couple[0]} and ${couple[1]}, ${everyone} for dinner`} />
      </div>
      <div className={`${ui.firstActions} ${s.firstEnd}`}>
        <button type="button" className={ui.btnPrimary} onClick={() => onSetUp(sketch)}>Set up tables</button>
        <p className={s.firstNext}>Next you give each household a table.</p>
      </div>
      {onLeave ? (
        <p className={`${ui.stateSwitch} ${s.pageEnd}`} data-state-switch="">
          <button type="button" className={ui.linkBtn} onClick={onLeave}>Back to the sample</button>
        </p>
      ) : null}
    </div>
  );
}

// ── Seat with, keep apart: choosing the other person ─────────────────────

function RulePicker({ person, kind, people, seats, plan, rules, onPick, onClose }: {
  person: Person | null;
  kind: SeatRule["kind"];
  people: readonly Person[];
  seats: ReadonlyMap<string, string>;
  plan: Plan;
  rules: readonly SeatRule[];
  onPick: (personId: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  if (!person) return null;
  const others = people.filter((p) => p.id !== person.id && (!query.trim() || matches(p, query))).sort((a, b) => a.first.localeCompare(b.first, "en-IE"));
  const shown = others.slice(0, 60);
  const tableName = (id: string) => plan.tables.find((t) => t.id === seats.get(id))?.name ?? "Still to seat";
  return (
    <SuiteDialog
      open
      onClose={onClose}
      width={480}
      title={kind === "together" ? `Seat ${person.first} with` : `Keep ${person.first} apart from`}
      sub={kind === "together" ? "Choose someone. If they are at different tables, you will see it straight away." : "Choose someone. If they share a table now, you will see it straight away."}
    >
      <div className={s.rulePick}>
        <input className={ui.input} type="search" autoFocus placeholder="Find a guest" aria-label="Find a guest" value={query} onChange={(event) => setQuery(event.target.value)} />
        {shown.length ? (
          <ul className={s.ruleList}>
            {shown.map((p) => {
              const rule = ruleFor(rules, person.id, p.id);
              return (
                <li key={p.id}>
                  <button type="button" className={s.ruleChoice} onClick={() => onPick(p.id)} aria-pressed={rule?.kind === kind}>
                    <span>{p.full}</span>
                    <span>{rule ? (rule.kind === "together" ? "Sitting together" : "Kept apart") : tableName(p.id)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <p className={s.panelEmpty}>No guest matches that.</p>}
        {others.length > shown.length ? <p className={s.panelEmpty}>{others.length - shown.length} more. Type a name to find them.</p> : null}
      </div>
    </SuiteDialog>
  );
}
