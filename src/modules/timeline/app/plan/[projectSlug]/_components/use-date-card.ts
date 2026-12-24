"use client";

/**
 * The owner's dates and the one card that changes them. It sits on the two
 * hooks that already know how to write a date (`use-milestone-edits` and
 * `use-milestone-details`: optimistic, rolled back on failure, refreshed once
 * the last write lands) and adds what a card needs: which one is open, the
 * words typed so far, and what to say afterwards.
 *
 * Typed words are kept here, not in the card, so a save that fails after the
 * card has closed can open it again with the change still in it.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTimelineToasts } from "@/components/app/portfolio/timeline-ui";
import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { truncationNotice } from "@/modules/timeline/lib/freshness";
import type { Master3ItemPresentation } from "@/modules/timeline/lib/master3-presentation";
import { moveRun } from "@/modules/timeline/lib/plan-view";
import type { BigDayKind } from "@/modules/timeline/server/big-day";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";
import { retrySharedPageAction } from "@/modules/timeline/server/actions/audience-timeline";
import { readTypedDate, unreadableDateCopy } from "@/modules/timeline/components/m4/m4-first-date-model";
import {
  bigDayIdOf,
  bigDayLoss,
  CARD_COPY,
  guestTimelineDto,
  movedCopy,
  namesNoBigDay,
  offTheLine,
  ownerTimelineDto,
  refusalOf,
  reviewWriteFor,
  type CardBigDay,
} from "@/modules/timeline/components/m4/m4-date-card-model";
import { buildM4Model } from "@/modules/timeline/components/m4/m4-model";
import { useMilestoneDetails, type MilestoneDetails } from "./v3/use-milestone-details";
import { useMilestoneEdits, type DateBefore } from "./v3/use-milestone-edits";
import { useDatePhotos, type PhotoPlan } from "./use-date-photos";

/** What the page hands the card, all read on the server. */
export type DateCardPlan = Readonly<{
  nodes: EffectiveNode[];
  /** Everything kept beside a date (time, place, note, flags), by its id. */
  items: Readonly<Record<string, Master3ItemPresentation>>;
  /** Null when the settings table is not there, so no field is offered that could not be saved. */
  details: Readonly<Record<string, MilestoneDetails>> | null;
  bigDay: CardBigDay | null;
  /** The kind of big day to put right on open; null when there is none, or nothing may change. */
  healBigDay: BigDayKind | null;
  /** The dates guests can see, or will once the plan is shared. */
  visibleIds: readonly string[];
  /** Guests have a link that works. */
  shared: boolean;
  passedIsDone: boolean;
  canEdit: boolean;
  /** Taking a date away from guests stays possible on an archived plan. */
  canHide: boolean;
  archived: boolean;
  autoSync: boolean;
  /** Left out, the plan has no photos and no way to add one. */
  photos?: PhotoPlan;
}>;

export type CardField = "name" | "date" | "time" | "place" | "note";
type Drafts = Readonly<Record<string, Partial<Record<CardField, string>>>>;
type Open = Readonly<{ kind: "date"; id: string } | { kind: "add" }>;
export type NewDate = Readonly<{ name: string; date: string; visible: boolean }>;
export type CardProblem = Readonly<{ message: string; again: (() => void) | null }>;

const EMPTY_NEW: NewDate = { name: "", date: "", visible: false };
const NO_DETAILS = {};

export function useDateCard({
  plan,
  base,
  workspaceSlug,
  planSlug,
  review,
  onAdded,
  onRemoved,
}: {
  plan: DateCardPlan;
  /** The server's drawing of the plan: its name, its wording and today. */
  base: AudienceTimelineDto;
  workspaceSlug: string;
  planSlug: string;
  /** Review mode: everything stays on this screen. */
  review: boolean;
  /** A date was added here, so its mark can arrive. */
  onAdded?: (node: EffectiveNode) => void;
  /** A date has just left the line, and what opened its card with it. */
  onRemoved?: () => void;
}) {
  const today = base.today;
  const { shared } = plan;
  const { toasts, show, dismiss } = useTimelineToasts();
  const [open, setOpenState] = useState<Open | null>(null);
  const openRef = useRef<Open | null>(null);
  // The big day is about to be hidden or taken off: what that does is said first.
  const [asking, setAsking] = useState<Readonly<{ id: string; how: "hide" | "remove" }> | null>(null);
  // Where the date was when this card opened, so one Undo takes back the whole edit.
  const dateBeforeRef = useRef<(Readonly<{ id: string }> & DateBefore) | null>(null);
  const setOpen = useCallback((next: Open | null) => {
    openRef.current = next;
    setOpenState(next);
    setAsking(null);
    dateBeforeRef.current = null;
  }, []);
  // The card is a sheet over the page, so what there is to say is said in it.
  const [inSheet, setInSheet] = useState(false);

  const [stale, setStale] = useState<string | null>(null);
  const [problems, setProblems] = useState<Readonly<Record<string, CardProblem>>>({});
  const [invalid, setInvalid] = useState<Readonly<{ id: string; message: string }> | null>(null);

  const [drafts, setDraftState] = useState<Drafts>({});
  const draftsRef = useRef<Drafts>({});
  const setDraft = useCallback((id: string, field: CardField, text: string | undefined) => {
    const mine = { ...draftsRef.current[id] };
    if (text === undefined) delete mine[field];
    else mine[field] = text;
    draftsRef.current = { ...draftsRef.current, [id]: mine };
    setDraftState(draftsRef.current);
  }, []);

  // Review only: the first save goes as the address asks, and the next one works.
  const reviewUsed = useRef(false);
  const reviewWrite = useCallback((kind: "save" | "add") => {
    if (reviewUsed.current) return null;
    const outcome = reviewWriteFor(new URLSearchParams(window.location.search).get("say"), kind);
    if (outcome) reviewUsed.current = true;
    return outcome;
  }, []);

  const onSharedPage = useCallback((id: string, isStale: boolean) => {
    setStale((was) => (isStale ? id : was === id ? null : was));
  }, []);

  const edits = useMilestoneEdits({
    initialNodes: plan.nodes,
    workspaceSlug,
    projectSlug: planSlug,
    autoSync: plan.autoSync,
    healBigDay: plan.healBigDay,
    localOnly: review,
    initialVisibleIds: plan.visibleIds,
    onSharedPage,
    reviewWrite: review ? reviewWrite : undefined,
  });
  const { isOwedToGuests } = edits;
  const details = useMilestoneDetails({
    initial: plan.details ?? NO_DETAILS,
    workspaceSlug,
    projectSlug: planSlug,
    localOnly: review,
    onSharedPage: useCallback((id: string, isStale: boolean) => onSharedPage(id, isStale || isOwedToGuests(id)), [isOwedToGuests, onSharedPage]),
    reviewWrite: review ? reviewWrite : undefined,
    lastError: edits.lastError,
  });

  const photos = useDatePhotos({
    plan: plan.photos,
    workspaceSlug,
    planSlug,
    review,
    // The date's own card says it, beside the photo. Anywhere else, a message does.
    onProblem: useCallback((id: string, problem: CardProblem) => {
      const at = openRef.current;
      if (at?.kind !== "date" || at.id !== id) show(problem.message, problem.again ? { label: CARD_COPY.tryAgain, run: problem.again } : undefined);
    }, [show]),
  });

  // Undo, Try again and the end of a save run later than the render that made
  // them, so they read the hooks as they are by then.
  const now = useRef({ edits, details });
  useEffect(() => {
    now.current = { edits, details };
  });
  const nodeOf = (id: string) => now.current.edits.nodes.find((node) => node.id === id);

  const setProblem = useCallback((id: string, problem: CardProblem | null) => {
    setProblems((all) => {
      if (!problem && !all[id]) return all;
      const next = { ...all };
      if (problem) next[id] = problem;
      else delete next[id];
      return next;
    });
  }, []);

  /** One write, with its failure kept beside the change it belongs to. */
  const attempt = async (id: string, run: () => Promise<boolean>, landed?: () => void, failed: string = CARD_COPY.failed): Promise<boolean> => {
    setProblem(id, null);
    // An older refusal must not explain this failure.
    now.current.edits.lastError.current = null;
    if (await run()) {
      landed?.();
      return true;
    }
    const { message, retry } = refusalOf(now.current.edits.lastError.current, failed);
    const again = retry ? () => void attempt(id, run, landed, failed) : null;
    setProblem(id, { message, again });
    // The card may have closed on the way. Bring it back, unless the owner has moved on to another.
    if (openRef.current === null) setOpen({ kind: "date", id });
    else if (!("id" in openRef.current) || openRef.current.id !== id) show(message, again ? { label: CARD_COPY.tryAgain, run: again } : undefined);
    return false;
  };

  /** Save what is typed in one field. False when it cannot be read or did not save. */
  const commit = async (id: string, field: CardField): Promise<boolean> => {
    const text = draftsRef.current[id]?.[field];
    const node = nodeOf(id);
    if (text === undefined || !node || !plan.canEdit) return true;
    const value = text.trim();
    const settle = () => {
      // Typing may have gone on while this saved; only what was saved is put away.
      if (draftsRef.current[id]?.[field] === text) setDraft(id, field, undefined);
    };
    if (field === "name") {
      // A date keeps its name rather than lose it.
      if (!value || value === node.title) { settle(); return true; }
      return attempt(id, () => now.current.edits.saveTitle(nodeOf(id) ?? node, value), settle);
    }
    if (field === "date") {
      const iso = value ? readTypedDate(value, today) : node.targetDate;
      if (!iso && value) {
        setInvalid({ id, message: unreadableDateCopy(today) });
        return false;
      }
      setInvalid(null);
      if (!iso || iso === node.targetDate) { settle(); return true; }
      const before = dateBeforeRef.current?.id === id ? dateBeforeRef.current : { id, dateOverrideMode: node.dateOverrideMode, targetDate: node.targetDate, sourceTargetDate: node.sourceTargetDate };
      if (openRef.current?.kind === "date" && openRef.current.id === id) dateBeforeRef.current = before;
      return attempt(id, () => now.current.edits.setDate(nodeOf(id) ?? node, iso), () => {
        settle();
        show(movedCopy(iso, today), {
          label: CARD_COPY.undo,
          run: () => { dateBeforeRef.current = null; const current = nodeOf(id); if (current) void attempt(id, () => now.current.edits.restoreDate(current, before, iso), undefined, CARD_COPY.notSaved); },
        });
      });
    }
    if ((now.current.details.detailsOf(id)[field] ?? "") === value) { settle(); return true; }
    return attempt(id, () => now.current.details.save(id, field, value), settle);
  };

  // Leaving a field and pressing Done both save it; the second finds the first on its way.
  const onItsWay = useRef(new Set<string>());
  const commitOnce = (id: string, field: CardField) => {
    const key = `${id}|${field}|${draftsRef.current[id]?.[field] ?? ""}`;
    if (onItsWay.current.has(key)) return;
    onItsWay.current.add(key);
    void commit(id, field).finally(() => onItsWay.current.delete(key));
  };
  const flush = (id: string) => {
    for (const field of Object.keys(draftsRef.current[id] ?? {}) as CardField[]) commitOnce(id, field);
  };

  const close = () => {
    const was = openRef.current;
    setOpen(null);
    setInvalid(null);
    if (was?.kind !== "date") return;
    // Words that name no day cannot be saved, so the day stays as it was.
    const typed = draftsRef.current[was.id]?.date;
    if (typed !== undefined && typed.trim() && !readTypedDate(typed, today)) setDraft(was.id, "date", undefined);
    flush(was.id);
  };

  /** "Done": like closing, but words that name no day are pointed at rather than dropped. */
  const finish = () => {
    const was = openRef.current;
    const typed = was?.kind === "date" ? draftsRef.current[was.id]?.date?.trim() : "";
    if (was?.kind === "date" && typed && !readTypedDate(typed, today)) setInvalid({ id: was.id, message: unreadableDateCopy(today) });
    else close();
  };

  // The one way a date is shown or hidden here. The card says how it went in a toast, the share sheet beside its switch.
  const switching = useRef(new Map<string, Promise<boolean>>());
  const setForGuests = (id: string, visible: boolean): Promise<boolean> => {
    // One after another for the same date, so the last press is the one that stands.
    const run = (switching.current.get(id) ?? Promise.resolve(true)).then(() => {
      const node = nodeOf(id);
      return node ? now.current.edits.setVisible(node, visible) : false;
    });
    switching.current.set(id, run);
    void run.finally(() => { if (switching.current.get(id) === run) switching.current.delete(id); });
    return run;
  };
  /** Waits for every switch still saving. False when one of them did not save. */
  const guestsSettled = async () => (await Promise.all(switching.current.values())).every(Boolean);

  const setVisible = (id: string, visible: boolean) => {
    const node = nodeOf(id);
    if (!node || now.current.edits.visibleIds.has(id) === visible) return;
    void attempt(
      id,
      () => setForGuests(id, visible),
      () => show(visible ? (shared ? CARD_COPY.shown : `${CARD_COPY.beforeSharing}.`) : CARD_COPY.hidden, {
        label: CARD_COPY.undo,
        run: () => setVisible(id, !visible),
      }),
      !shared ? CARD_COPY.notSaved : visible ? CARD_COPY.stillHidden : CARD_COPY.stillShown,
    );
  };

  const remove = (id: string) => {
    const node = nodeOf(id);
    if (!node) return;
    draftsRef.current = { ...draftsRef.current, [id]: {} };
    setDraftState(draftsRef.current);
    setOpen(null);
    void attempt(id, () => now.current.edits.setHidden(nodeOf(id) ?? node, true), () => {
      show(CARD_COPY.removed, {
        label: CARD_COPY.undo,
        run: () => { const current = nodeOf(id); if (current) void attempt(id, () => now.current.edits.setHidden(current, false), undefined, CARD_COPY.notSaved); },
      });
      onRemoved?.();
    }, CARD_COPY.stillOn);
  };

  /** From "Removed dates". It comes back for the owner only; showing it to guests is a fresh choice. */
  const putBack = async (id: string) => {
    const node = nodeOf(id);
    if (!node) return;
    const { setHidden, setPublicState, inheritPublicState, visibleIds } = now.current.edits;
    now.current.edits.lastError.current = null;
    const ok = node.hidden
      ? await setHidden(node, false)
      : node.sourceAudienceState === "cancelled"
        ? await setPublicState(node, "next")
        : await inheritPublicState(node);
    if (!ok) {
      const { message, retry } = refusalOf(now.current.edits.lastError.current, CARD_COPY.notSaved);
      show(message, retry ? { label: CARD_COPY.tryAgain, run: () => void putBack(id) } : undefined);
    }
    else show(visibleIds.has(id) && !node.hidden ? CARD_COPY.isBackShown : CARD_COPY.isBack);
  };

  const setTicked = (id: string, ticked: boolean) => {
    const node = nodeOf(id);
    if (!node) return;
    const { setPublicState, inheritPublicState } = now.current.edits;
    void attempt(id, () => ticked ? setPublicState(node, "covered") : node.sourceAudienceState === "covered" || node.source === "manual" ? setPublicState(node, "next") : inheritPublicState(node), undefined, CARD_COPY.notSaved);
  };

  const takeTasksDate = (id: string) => {
    const node = nodeOf(id);
    if (!node) return;
    const before = { dateOverrideMode: node.dateOverrideMode, targetDate: node.targetDate, sourceTargetDate: node.sourceTargetDate };
    dateBeforeRef.current = null;
    setDraft(id, "date", undefined);
    void attempt(id, () => now.current.edits.inheritDate(node), () => {
      now.current.edits.patchNode(id, { driftDetected: false });
      if (node.sourceTargetDate) show(movedCopy(node.sourceTargetDate, today), {
        label: CARD_COPY.undo,
        run: () => { const current = nodeOf(id); if (current) void attempt(id, () => now.current.edits.restoreDate(current, before), undefined, CARD_COPY.notSaved); },
      });
    }, CARD_COPY.notSaved);
  };

  const retryPage = async (id: string) => {
    setStale(null);
    if (review) return;
    try {
      const result = await retrySharedPageAction(workspaceSlug, planSlug, id, { show: now.current.edits.isOwedToGuests(id) });
      if ("ok" in result && result.sharedPage.status !== "stale") {
        now.current.edits.pageRetried(id, result.sharedPage);
        return;
      }
    } catch {
      // Said again below.
    }
    setStale(id);
  };
  // With the card closed there is nowhere on the page to say it, so a toast does.
  const staleAway = stale !== null && !(open?.kind === "date" && open.id === stale) ? stale : null;
  const retryPageRef = useRef(retryPage);
  useEffect(() => { retryPageRef.current = retryPage; });
  useEffect(() => {
    if (staleAway) show(CARD_COPY.stale, { label: CARD_COPY.tryAgain, run: () => void retryPageRef.current(staleAway) });
  }, [show, staleAway]);

  // A refresh from Tasks that failed, or that could not read every date.
  const { syncState, runAutoSync } = edits;
  useEffect(() => {
    if (syncState.kind === "failed") show(syncState.message, syncState.retryable ? { label: CARD_COPY.tryAgain, run: () => void runAutoSync() } : undefined);
    if (syncState.kind === "truncated") {
      const notice = truncationNotice({ truncated: true, importedCount: syncState.imported, sourceCount: syncState.total });
      if (notice) show(notice.replaceAll("milestones", "dates"));
    }
  }, [runAutoSync, show, syncState]);
  // Saved, with something to know (the big day's own message).
  const { errorFlash } = edits;
  const notice = errorFlash && Object.keys(problems).length === 0 && errorFlash.message !== edits.lastError.current ? errorFlash.message : null;
  useEffect(() => { if (notice) show(notice); }, [notice, show]);

  // ── Add a date ──────────────────────────────────────────────────────────
  const [fresh, setFresh] = useState<NewDate>(EMPTY_NEW);
  const [adding, setAdding] = useState(false);
  const [addProblem, setAddProblem] = useState<Readonly<{ field: "name" | "date" | null; message: string; retry?: boolean }> | null>(null);

  const showAdded = (node: EffectiveNode) => {
    onAdded?.(node);
    show(`Added ${node.title}.`, { label: CARD_COPY.undo, run: () => { const current = nodeOf(node.id) ?? node; void attempt(node.id, () => now.current.edits.setHidden(current, true), undefined, CARD_COPY.stillOn); } });
  };
  const addDate = async () => {
    if (adding) return;
    const title = fresh.name.trim();
    const iso = readTypedDate(fresh.date, today);
    if (!title) { setAddProblem({ field: "name", message: CARD_COPY.needName }); return; }
    if (!iso) { setAddProblem({ field: "date", message: unreadableDateCopy(today) }); return; }
    setAddProblem(null);
    setAdding(true);
    const result = await edits.addMilestone({ title, state: "next", date: iso });
    setAdding(false);
    if ("error" in result) {
      setAddProblem({ field: null, ...refusalOf(result.error, CARD_COPY.addFailed) });
      if (openRef.current === null) setOpen({ kind: "add" });
      return;
    }
    setFresh(EMPTY_NEW);
    if (openRef.current?.kind === "add") setOpen(null);
    showAdded(result.node);
    if (fresh.visible) void attempt(result.node.id, () => now.current.edits.setVisible(result.node, true), undefined, shared ? CARD_COPY.stillHidden : CARD_COPY.notSaved);
  };

  // ── What the page draws ─────────────────────────────────────────────────
  const { detailsOf } = details;
  const items = useMemo(() => {
    const items: Record<string, Master3ItemPresentation> = {};
    for (const node of edits.nodes) {
      const saved = plan.items[node.id];
      if (!plan.details) { if (saved) items[node.id] = saved; continue; }
      const { time, place, note, forYou } = detailsOf(node.id);
      const next: Master3ItemPresentation = { ...saved, time: time ?? undefined, place: place ?? undefined, note: note ?? undefined, forYou: forYou || undefined };
      if (Object.values(next).some((value) => value !== undefined)) items[node.id] = next;
    }
    return items;
  }, [detailsOf, edits.nodes, plan.details, plan.items]);
  const dto = useMemo(() => ownerTimelineDto(base, edits.nodes, items, plan.bigDay), [base, edits.nodes, items, plan.bigDay]);
  // Which of these is the big day, if the plan says. Nothing else is ever called it.
  const bigDayId = useMemo(() => bigDayIdOf(edits.nodes, items, plan.bigDay), [edits.nodes, items, plan.bigDay]);
  const noBigDay = useMemo(() => namesNoBigDay(edits.nodes, items, plan.bigDay), [edits.nodes, items, plan.bigDay]);
  const guestDto = useMemo(() => guestTimelineDto(dto, edits.visibleIds, bigDayId), [bigDayId, dto, edits.visibleIds]);
  const bigDayPrivate = useMemo(() => {
    if (!shared || !bigDayId || edits.visibleIds.has(bigDayId)) return null;
    const theirs = buildM4Model(guestDto, { viewer: "guest", noBigDay });
    return { instead: theirs.empty || theirs.after ? null : (theirs.marks[theirs.finalIndex]?.title ?? null) };
  }, [bigDayId, edits.visibleIds, guestDto, noBigDay, shared]);
  /** What hiding it or taking it off does, when this date is the big day; null for any other. */
  const lossOf = (id: string, how: "hide" | "remove") => (id === bigDayId ? bigDayLoss({ how, owner: dto, bigDayId: id, visibleIds: edits.visibleIds, shared }) : null);
  const off = useMemo(() => offTheLine(edits.nodes), [edits.nodes]);
  const onTheLine = useMemo(() => dto.sections.flatMap((section) => (section.state === "cancelled" ? [] : section.items.filter((item) => item.date).map((item) => item.publicId))), [dto]);
  const privateIds = useMemo(
    // Before sharing every date is the owner's alone, so a lock on each would say nothing.
    () => new Set(shared ? onTheLine.filter((id) => !edits.visibleIds.has(id)) : []),
    [edits.visibleIds, onTheLine, shared],
  );

  const openNode = open?.kind === "date" ? edits.nodes.find((node) => node.id === open.id) ?? null : null;
  const openId = openNode?.id ?? null;
  const run = openNode ? moveRun(edits.nodes.filter((node) => !node.hidden), openNode.id) : [];
  const statuses = openId ? [...Object.values(edits.fieldStatus[openId] ?? {}), ...Object.values(details.statusOf(openId))] : [];

  return {
    dto,
    guestDto,
    /** What the page needs to say about the big day: whether there is one, and whether guests see it. */
    bigDay: { none: noBigDay, private: bigDayPrivate },
    /** Set by the card: it is a sheet, and shows the latest message itself. */
    inSheet,
    said: { toast: inSheet ? toasts.at(-1) ?? null : null, dismiss, onSheet: setInSheet },
    privateIds,
    offTheLine: off,
    /** Every date's first picture, by its id, for screens that draw one per date. */
    photos: photos.shown,
    /** Every date's pictures in order, cover first, the one arriving last. */
    photoSets: photos.sets,
    /** Who sees each date, for the share sheet. */
    guests: {
      nodes: edits.nodes, visibleIds: edits.visibleIds, set: setForGuests, settled: guestsSettled,
      /** The big day, and what to say before its switch goes off. */
      bigDay: bigDayId ? { id: bigDayId, loss: lossOf(bigDayId, "hide")! } : null,
      /** Why the last switch did not save. */
      refusal: (plain: string) => refusalOf(now.current.edits.lastError.current, plain).message,
    },
    toasts,
    dismiss,
    plan,
    shared,
    today,
    /** Put a date on the line from elsewhere on the page (the suggestions). */
    addMilestone: edits.addMilestone,
    openId,
    adding: open?.kind === "add",
    openDate: (id: string) => { if (!nodeOf(id)) return; if (openRef.current?.kind === "date" && openRef.current.id !== id) close(); setOpen({ kind: "date", id }); },
    openAdd: () => { close(); setOpen({ kind: "add" }); },
    close,
    finish,
    putBack,
    date: openNode
      ? {
          node: openNode,
          visible: edits.visibleIds.has(openNode.id),
          details: plan.details ? detailsOf(openNode.id) : null,
          photo: photos.of(openNode.id),
          draft: drafts[openNode.id] ?? NO_DETAILS as Partial<Record<CardField, string>>,
          invalidDate: invalid?.id === openNode.id ? invalid.message : null,
          problem: problems[openNode.id] ?? null,
          stale: stale === openNode.id,
          saving: statuses.some((status) => status?.kind === "saving"),
          saved: statuses.some((status) => status?.kind === "saved"),
          /** Its place among the dates that share its day. */
          order: run.length > 1 ? { at: run.findIndex((node) => node.id === openNode.id), of: run.length } : null,
          type: (field: CardField, text: string | undefined) => { if (field === "date") setInvalid(null); setDraft(openNode.id, field, text); },
          commit: (field: CardField) => commitOnce(openNode.id, field),
          setVisible: (visible: boolean) => { if (!visible && openNode.id === bigDayId) setAsking({ id: openNode.id, how: "hide" }); else { setAsking(null); setVisible(openNode.id, visible); } },
          /** The big day is about to go: what that does, and the two answers. */
          ask: asking?.id === openNode.id && lossOf(openNode.id, asking.how)
            ? {
                ...lossOf(openNode.id, asking.how)!,
                how: asking.how,
                no: () => setAsking(null),
                yes: () => { setAsking(null); if (asking.how === "hide") setVisible(openNode.id, false); else remove(openNode.id); },
              }
            : null,
          setForYou: (on: boolean) => void attempt(openNode.id, () => now.current.details.save(openNode.id, "forYou", on), undefined, CARD_COPY.notSaved),
          setTicked: (on: boolean) => setTicked(openNode.id, on),
          move: (direction: "up" | "down") => void attempt(openNode.id, () => now.current.edits.moveNodeByKeyboard(openNode.id, direction), undefined, CARD_COPY.notSaved),
          takeTasksDate: () => takeTasksDate(openNode.id),
          keepMine: () => { const node = nodeOf(openNode.id); if (node) void attempt(node.id, () => now.current.edits.keepMine(node), undefined, CARD_COPY.notSaved); },
          retryPage: () => void retryPage(openNode.id),
          remove: () => { if (openNode.id === bigDayId) setAsking({ id: openNode.id, how: "remove" }); else remove(openNode.id); },
        }
      : null,
    add: {
      value: fresh,
      saving: adding,
      problem: addProblem,
      set: (patch: Partial<NewDate>) => { setFresh((was) => ({ ...was, ...patch })); setAddProblem(null); },
      submit: () => void addDate(),
    },
  };
}

export type DateCard = ReturnType<typeof useDateCard>;
