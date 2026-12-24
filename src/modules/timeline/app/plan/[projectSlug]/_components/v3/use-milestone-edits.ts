"use client";

/**
 * Every write the owner's plan makes, in one place (v3 redesign).
 *
 * LIFTED, NOT REWRITTEN, from the retired `CurationSurface` so the new
 * presentation inherits its proved behaviour unchanged:
 *
 *   - optimistic state with an exact rollback when a write fails, and a
 *     per-milestone retry closure that repeats the same write;
 *   - `upsertNodeOverlayAction` for name (a label override), date (inherit /
 *     a date / no date), hidden, and where guests see it (audience override);
 *   - `reorderNodesAction`, writing the WHOLE shown order so a reload is
 *     deterministic (BV-2), with `buildOwnerKeyboardReorder`;
 *   - `createManualMilestoneAction`, which keeps its draft on failure;
 *   - the pending-write gate (C1a/C1c): while a write is settling, a fresh
 *     server tree must not replace optimistic edits with an older one, so the
 *     refresh waits for the last write to land.
 *
 * ONE REFRESH OWNER. The plan used to run two refreshes from Tasks: the view
 * mode's freshness line and the edit mode's own auto-sync, deliberately kept
 * apart so they never doubled a Tasks read. With one surface there is one
 * owner, here: it runs once on mount, reads `complete` / `totalCount` for the
 * truncation sentence, skips the page refresh when nothing changed or a newer
 * refresh already landed, and distinguishes a retryable failure from a
 * settled refusal (archived, access gone), which offers no Retry.
 */

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";
import type { AudienceItemState } from "@/modules/timeline/server/db/timeline-schema";
import {
  createManualMilestoneAction,
  reorderNodesAction,
  syncMilestonesAction,
  upsertNodeOverlayAction,
  type UpsertOverlayResult,
} from "@/modules/timeline/server/actions/workspaces";
import { setDateVisibilityAction } from "@/modules/timeline/server/actions/audience-timeline";
import { healBigDayAction } from "@/modules/timeline/server/actions/big-day";
import type { BigDayKind } from "@/modules/timeline/server/big-day";
import { buildOwnerKeyboardReorder, type OwnerReorderDirection } from "@/modules/timeline/lib/owner-reorder";
import { applyRunOrder, moveRun } from "@/modules/timeline/lib/plan-view";
import { createGuestFollowUp, type PageAnswer } from "./guest-follow-up";

// ── Lane and state derivation (unchanged from CurationSurface) ─────────────

function laneForAudienceState(state: AudienceItemState, targetDate: string | null): EffectiveNode["lane"] {
  if (state === "covered") return "Shipped";
  if (state === "now") return "In flight";
  if (state === "later" || state === "cancelled") return "Later";
  return targetDate ? "Next" : "Later";
}

function sourceStateForDate(node: EffectiveNode, targetDate: string | null): AudienceItemState {
  if (node.audienceStateOverride) return node.audienceStateOverride;
  if (node.status === "shipped") return "covered";
  if (node.status === "refused") return "cancelled";
  if (node.status === "in-flight" || node.status === "waiting") return "now";
  return targetDate ? "next" : "later";
}

const NETWORK_ERROR = "Couldn’t save that change. Check your connection and try again.";
const ADD_ERROR = "Couldn’t add that date. Check your connection and try again.";
const SYNC_NETWORK_ERROR =
  "Timeline couldn’t refresh dates from Tasks. Check your connection and try again.";

export type EditField = "name" | "date" | "hidden" | "state" | "order" | "visible";

/** A date setting as it was before an edit, for Undo. */
export type DateBefore = Pick<EffectiveNode, "dateOverrideMode" | "targetDate" | "sourceTargetDate">;

/** What the Undo of a date asks of the Project's target date. */
type BigDayUndo = Pick<NonNullable<Parameters<typeof upsertNodeOverlayAction>[3]>, "withBigDay" | "takeBack">;

/** Review only: what the next write does, so each state can be seen. Null is an ordinary save. */
export type ReviewWrite = "fail" | "stale" | "slow" | null;
const REVIEW_WAIT_MS = { fail: 500, stale: 500, slow: 6_000 } as const;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const NO_IDS: readonly string[] = [];

/** A date the owner has just added, as the plan will hold it. */
function addedNode(input: { id: string; title: string; date: string | null; state: AudienceItemState; projectSlug: string; workspaceSlug: string; sortOrder: number }): EffectiveNode {
  return {
    id: input.id,
    projectSlug: input.projectSlug,
    workspaceSlug: input.workspaceSlug,
    title: input.title,
    status: "next",
    targetDate: input.date,
    sourceTargetDate: input.date,
    sortOrder: input.sortOrder,
    lane: laneForAudienceState(input.state, input.date),
    audienceState: input.state,
    sourceAudienceState: input.state,
    audienceStateOverride: input.state,
    hidden: false,
    laneOverride: null,
    labelOverride: null,
    dateOverride: null,
    dateOverrideMode: "inherit",
    source: "manual",
    driftDetected: false,
    updatedAt: new Date(),
  };
}

export type FieldStatus =
  | { kind: "saving" }
  | { kind: "saved"; at: number }
  | { kind: "error"; message: string; retry: (() => void) | null };

export type SyncState =
  | { kind: "idle" }
  | { kind: "refreshing" }
  /** `retryable: false` is a settled refusal: stated once, no Retry. */
  | { kind: "failed"; message: string; retryable: boolean }
  | { kind: "truncated"; imported: number; total: number | null };

export type AddMilestoneInput = { title: string; state: AudienceItemState; date: string | null };

export function useMilestoneEdits({
  initialNodes,
  workspaceSlug,
  projectSlug,
  autoSync,
  healBigDay = null,
  localOnly = false,
  initialVisibleIds = NO_IDS,
  onSharedPage,
  reviewWrite,
}: {
  initialNodes: EffectiveNode[];
  workspaceSlug: string;
  projectSlug: string;
  /** Off for archived Projects and review, which have no Tasks source to refresh from. */
  autoSync: boolean;
  /**
   * The kind of big day to put right on open, as the plan's own page does;
   * null when this plan carries none (or cannot be changed).
   */
  healBigDay?: BigDayKind | null;
  /**
   * Review: edits apply on this screen and nowhere else. No Server Action is
   * called, so the review boundary never reaches for a database (access-mode
   * safety invariant), and the page says so in its status line.
   */
  localOnly?: boolean;
  /** The dates guests can see (before sharing: the ones they will). */
  initialVisibleIds?: readonly string[];
  /** After a save: whether the shared page could not be brought up to date with it. */
  onSharedPage?: (nodeId: string, stale: boolean) => void;
  /** Review only: how the next write of this kind should go. */
  reviewWrite?: (kind: "save" | "add") => ReviewWrite;
}) {
  const router = useRouter();
  const [nodes, setNodes] = useState(initialNodes);
  const [, startTransition] = useTransition();

  // C1c: in-flight writes. The ref is read by async callbacks; the state lets
  // render decide whether a new server tree may be absorbed.
  const pendingWriteCount = useRef(0);
  const [pendingWrites, setPendingWrites] = useState(0);
  const refreshAfterWrites = useRef(false);

  // C1a: absorb server updates into local state, but only when no writes are
  // settling. While a write is pending the optimistic state is authoritative;
  // the refresh that follows the last write brings the confirmed tree.
  const [absorbed, setAbsorbed] = useState(initialNodes);
  if (initialNodes !== absorbed) {
    setAbsorbed(initialNodes);
    if (pendingWrites === 0) setNodes(initialNodes);
  }

  // Who sees each date, absorbed by the same rule.
  const [visibleIds, setVisibleIds] = useState<ReadonlySet<string>>(() => new Set(initialVisibleIds));
  const [absorbedIds, setAbsorbedIds] = useState(initialVisibleIds);
  if (initialVisibleIds !== absorbedIds) {
    setAbsorbedIds(initialVisibleIds);
    if (pendingWrites === 0) setVisibleIds(new Set(initialVisibleIds));
  }

  const [fieldStatus, setFieldStatus] = useState<Record<string, Partial<Record<EditField, FieldStatus>>>>({});
  const [errorFlash, setErrorFlash] = useState<{ message: string; ts: number } | null>(null);
  const errorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [syncState, setSyncState] = useState<SyncState>({ kind: "idle" });
  const didAutoSync = useRef(false);
  const didHealBigDay = useRef(false);
  // Rows whose last date change took the Project's target date along, so Undo can bring it back.
  const carriedBigDay = useRef(new Set<string>());
  // What guests are still owed after a removal or its Undo.
  const [guests] = useState(createGuestFollowUp);
  // Why the last write was refused, for a caller that says so in its own words.
  const lastError = useRef<string | null>(null);

  // UX-2: router.refresh() instead of window.location.reload()
  const refresh = useCallback(() => {
    startTransition(() => {
      router.refresh();
    });
  }, [router]);

  const requestRefreshAfterWrite = useCallback(() => {
    refreshAfterWrites.current = true;
    if (pendingWriteCount.current === 0) {
      refreshAfterWrites.current = false;
      refresh();
    }
  }, [refresh]);

  const handleWriteStart = useCallback(() => {
    pendingWriteCount.current += 1;
    setPendingWrites(pendingWriteCount.current);
  }, []);

  const handleWriteEnd = useCallback(() => {
    pendingWriteCount.current = Math.max(0, pendingWriteCount.current - 1);
    setPendingWrites(pendingWriteCount.current);
    if (pendingWriteCount.current === 0 && refreshAfterWrites.current) {
      refreshAfterWrites.current = false;
      refresh();
    }
  }, [refresh]);

  useEffect(
    () => () => {
      pendingWriteCount.current = 0;
      refreshAfterWrites.current = false;
      if (errorTimer.current) clearTimeout(errorTimer.current);
    },
    [],
  );

  const patchNode = useCallback((nodeId: string, patch: Partial<EffectiveNode>) => {
    setNodes((current) => current.map((node) => (node.id === nodeId ? { ...node, ...patch } : node)));
  }, []);

  const patchVisible = useCallback((nodeId: string, visible: boolean) => {
    setVisibleIds((current) => {
      if (current.has(nodeId) === visible) return current;
      const next = new Set(current);
      if (visible) next.add(nodeId);
      else next.delete(nodeId);
      return next;
    });
  }, []);

  const setStatus = useCallback((nodeId: string, field: EditField, status: FieldStatus | null) => {
    setFieldStatus((current) => {
      const forNode = { ...(current[nodeId] ?? {}) };
      if (status) forNode[field] = status;
      else delete forNode[field];
      return { ...current, [nodeId]: forNode };
    });
  }, []);

  // A save that lands clears the last refusal.
  const flashSaved = useCallback(() => {
    if (errorTimer.current) clearTimeout(errorTimer.current);
    setErrorFlash(null);
  }, []);

  const flashError = useCallback((message: string, forMs = 4000) => {
    setErrorFlash({ message, ts: Date.now() });
    if (errorTimer.current) clearTimeout(errorTimer.current);
    errorTimer.current = setTimeout(() => setErrorFlash(null), forMs);
  }, []);

  /**
   * The one overlay write. Applies `optimistic` at once, writes `overlay`,
   * and on failure restores exactly the fields it changed and leaves a Retry
   * that repeats the same write (C2, the NodeCard pattern).
   */
  const writeOverlay = useCallback(
    function writeOverlay(
      node: EffectiveNode,
      field: EditField,
      optimistic: Partial<EffectiveNode>,
      overlay: Omit<Parameters<typeof upsertNodeOverlayAction>[2], "nodeId">,
      bigDay: BigDayUndo = {},
    ): Promise<boolean> {
      const revert = Object.fromEntries(
        Object.keys(optimistic).map((key) => [key, node[key as keyof EffectiveNode]]),
      ) as Partial<EffectiveNode>;
      const retry = () => void writeOverlay(node, field, optimistic, overlay, bigDay);
      patchNode(node.id, optimistic);
      // Removing a date takes it from guests too; putting it back leaves it just for the owner, unless this is the undo.
      const showGuests = field === "hidden" && overlay.hidden === false && guests.wasTaken(node.id);
      const wasVisible = visibleIds.has(node.id);
      if (field === "hidden") patchVisible(node.id, showGuests);
      const undo = () => {
        patchNode(node.id, revert);
        if (field === "hidden") patchVisible(node.id, wasVisible);
      };
      if (localOnly) {
        const outcome = reviewWrite?.("save") ?? null;
        const land = () => {
          if (outcome === "fail") {
            undo();
            lastError.current = NETWORK_ERROR;
            setStatus(node.id, field, { kind: "error", message: NETWORK_ERROR, retry });
            return false;
          }
          if (field === "hidden") {
            if (overlay.hidden) guests.removed(node.id, { status: "updated", removed: wasVisible ? [node.id] : [] });
            else guests.putBack(node.id, showGuests, undefined);
          }
          setStatus(node.id, field, { kind: "saved", at: Date.now() });
          onSharedPage?.(node.id, outcome === "stale");
          flashSaved();
          return true;
        };
        if (!outcome) return Promise.resolve(land());
        setStatus(node.id, field, { kind: "saving" });
        return wait(REVIEW_WAIT_MS[outcome]).then(land);
      }
      setStatus(node.id, field, { kind: "saving" });
      handleWriteStart();
      return new Promise<boolean>((resolve) => {
        startTransition(async () => {
          try {
            const result: UpsertOverlayResult = await upsertNodeOverlayAction(workspaceSlug, projectSlug, {
              nodeId: node.id,
              ...overlay,
            }, { ...bigDay, ...(showGuests ? { showGuests } : {}) });
            if ("error" in result) {
              flashError(result.error);
              undo();
              lastError.current = result.error;
              setStatus(node.id, field, { kind: "error", message: result.error, retry });
              resolve(false);
              return;
            }
            setStatus(node.id, field, { kind: "saved", at: Date.now() });
            if (field === "date") {
              if (result.movedBigDay) carriedBigDay.current.add(node.id);
              else carriedBigDay.current.delete(node.id);
            }
            if (field === "hidden") {
              if (overlay.hidden) guests.removed(node.id, result.sharedPage);
              else guests.putBack(node.id, showGuests, result.sharedPage);
            }
            // A later save that lands does not settle what an Undo still owes guests.
            onSharedPage?.(node.id, result.sharedPage?.status === "stale" || guests.isOwed(node.id));
            flashSaved();
            if (result.notice) flashError(result.notice, 9000);
            requestRefreshAfterWrite();
            resolve(true);
          } catch {
            flashError(NETWORK_ERROR);
            undo();
            lastError.current = NETWORK_ERROR;
            setStatus(node.id, field, { kind: "error", message: NETWORK_ERROR, retry });
            resolve(false);
          } finally {
            handleWriteEnd();
          }
        });
      });
    },
    [flashError, flashSaved, guests, handleWriteEnd, handleWriteStart, localOnly, onSharedPage, patchNode, patchVisible, projectSlug, requestRefreshAfterWrite, reviewWrite, setStatus, visibleIds, workspaceSlug],
  );

  // ── Name ────────────────────────────────────────────────────────────────
  /** A rename is a label override; `null` goes back to the name from Tasks. */
  const saveTitle = useCallback(
    (node: EffectiveNode, nextTitle: string | null) => {
      const trimmed = nextTitle?.trim() ?? null;
      if (trimmed === "" || (trimmed !== null && trimmed === node.title)) return Promise.resolve(true);
      return writeOverlay(
        node,
        "name",
        trimmed === null ? { labelOverride: null } : { title: trimmed, labelOverride: trimmed },
        { labelOverride: trimmed },
      );
    },
    [writeOverlay],
  );

  // ── Date ────────────────────────────────────────────────────────────────
  /** A date, or `""` for "No date". */
  const setDate = useCallback(
    (node: EffectiveNode, dateStr: string, bigDay?: BigDayUndo) => {
      const nextDate = dateStr || null;
      const nextMode = dateStr ? "date" : "undated";
      const nextState = sourceStateForDate(node, nextDate);
      return writeOverlay(
        node,
        "date",
        {
          targetDate: nextDate,
          dateOverride: nextDate,
          dateOverrideMode: nextMode,
          audienceState: nextState,
          lane: laneForAudienceState(nextState, nextDate),
        },
        { dateOverride: nextDate, dateOverrideMode: nextMode },
        bigDay,
      );
    },
    [writeOverlay],
  );

  /** "Use the date from Tasks". */
  const inheritDate = useCallback(
    (node: EffectiveNode, withBigDay = false) => {
      const nextState = sourceStateForDate(node, node.sourceTargetDate);
      return writeOverlay(
        node,
        "date",
        {
          targetDate: node.sourceTargetDate,
          dateOverride: null,
          dateOverrideMode: "inherit",
          audienceState: nextState,
          lane: laneForAudienceState(nextState, node.sourceTargetDate),
        },
        { dateOverride: null, dateOverrideMode: "inherit" },
        { withBigDay },
      );
    },
    [writeOverlay],
  );

  /** Put a date setting back exactly as it was. `undone` is the day this Undo takes back. */
  const restoreDate = useCallback(
    (node: EffectiveNode, previous: DateBefore, undone?: string) => {
      // Only a date from Tasks has a source to go back to. A date added here
      // is put back by its day, so the big day takes the target date back too.
      if (previous.dateOverrideMode === "inherit" && node.source === "synced") return inheritDate(node, carriedBigDay.current.has(node.id));
      const day = previous.dateOverrideMode === "undated" ? "" : (previous.targetDate ?? "");
      const withBigDay = carriedBigDay.current.has(node.id);
      // It was the wedding's first day, so to undo it is to have no wedding date again.
      const first = withBigDay && !day && !previous.sourceTargetDate;
      return setDate(node, day, { withBigDay, ...(first ? { takeBack: undone } : {}) });
    },
    [inheritDate, setDate],
  );

  // ── Drift: Tasks changed something the owner had edited ─────────────────
  /** Keep mine: write the owner's overrides again, so they are newer than Tasks. */
  const keepMine = useCallback(
    (node: EffectiveNode) =>
      writeOverlay(
        node,
        "date",
        { driftDetected: false },
        {
          ...(node.labelOverride ? { labelOverride: node.labelOverride } : {}),
          ...(node.dateOverrideMode === "date" && node.targetDate
            ? { dateOverrideMode: "date" as const, dateOverride: node.targetDate }
            : node.dateOverrideMode === "undated"
              ? { dateOverrideMode: "undated" as const, dateOverride: null }
              : {}),
        },
      ),
    [writeOverlay],
  );

  // ── Shared page ─────────────────────────────────────────────────────────
  const setHidden = useCallback(
    (node: EffectiveNode, hidden: boolean) => writeOverlay(node, "hidden", { hidden }, { hidden }),
    [writeOverlay],
  );

  /** "Guests can see this" or "Just for you". Hiding is never refused, so it works on an archived plan too. */
  const setVisible = useCallback(
    async (node: EffectiveNode, visible: boolean): Promise<boolean> => {
      const before = visibleIds.has(node.id);
      patchVisible(node.id, visible);
      const refused = (message: string) => {
        patchVisible(node.id, before);
        lastError.current = message;
        setStatus(node.id, "visible", { kind: "error", message, retry: null });
        return false;
      };
      if (localOnly) {
        const outcome = reviewWrite?.("save") ?? null;
        if (outcome) {
          setStatus(node.id, "visible", { kind: "saving" });
          await wait(REVIEW_WAIT_MS[outcome]);
          if (outcome === "fail") return refused(NETWORK_ERROR);
        }
        setStatus(node.id, "visible", { kind: "saved", at: Date.now() });
        return true;
      }
      setStatus(node.id, "visible", { kind: "saving" });
      handleWriteStart();
      try {
        const result = await setDateVisibilityAction(workspaceSlug, projectSlug, node.id, visible);
        if ("error" in result) return refused(result.error);
        setStatus(node.id, "visible", { kind: "saved", at: Date.now() });
        guests.chosen(node.id);
        onSharedPage?.(node.id, false);
        requestRefreshAfterWrite();
        return true;
      } catch {
        return refused(NETWORK_ERROR);
      } finally {
        handleWriteEnd();
      }
    },
    [guests, handleWriteEnd, handleWriteStart, localOnly, onSharedPage, patchVisible, projectSlug, requestRefreshAfterWrite, reviewWrite, setStatus, visibleIds, workspaceSlug],
  );

  /** "Try again" reached the shared page: draw what it did. */
  const pageRetried = useCallback(
    (nodeId: string, page: PageAnswer) => {
      if (guests.isOwed(nodeId)) patchVisible(nodeId, true);
      guests.retried(nodeId, page);
      if (guests.wasTaken(nodeId)) patchVisible(nodeId, false);
      requestRefreshAfterWrite();
    },
    [guests, patchVisible, requestRefreshAfterWrite],
  );

  const setPublicState = useCallback(
    (node: EffectiveNode, state: AudienceItemState) =>
      writeOverlay(
        node,
        "state",
        { audienceState: state, audienceStateOverride: state, lane: laneForAudienceState(state, node.targetDate) },
        { audienceStateOverride: state },
      ),
    [writeOverlay],
  );

  /** "Automatic": the state Tasks implies. */
  const inheritPublicState = useCallback(
    (node: EffectiveNode) =>
      writeOverlay(
        node,
        "state",
        {
          audienceState: node.sourceAudienceState,
          audienceStateOverride: null,
          lane: laneForAudienceState(node.sourceAudienceState, node.targetDate),
        },
        { audienceStateOverride: null },
      ),
    [writeOverlay],
  );

  // ── Order ───────────────────────────────────────────────────────────────
  // Batch-writes EVERY node's order (BV-2), in the order the page shows them.
  const persistReorderedNodes = useCallback(
    (updated: EffectiveNode[], previousNodes: EffectiveNode[], movedId: string) => {
      setNodes(updated);
      if (localOnly) {
        setStatus(movedId, "order", { kind: "saved", at: Date.now() });
        flashSaved();
        return Promise.resolve(true);
      }
      setStatus(movedId, "order", { kind: "saving" });
      handleWriteStart();
      return new Promise<boolean>((resolve) => {
        startTransition(async () => {
          try {
            const result = await reorderNodesAction(
              workspaceSlug,
              projectSlug,
              updated.map((node) => node.id),
            );
            if ("error" in result) {
              flashError(result.error);
              setNodes(previousNodes);
              lastError.current = result.error;
              setStatus(movedId, "order", { kind: "error", message: result.error, retry: null });
              resolve(false);
              return;
            }
            flashSaved();
            setStatus(movedId, "order", { kind: "saved", at: Date.now() });
            requestRefreshAfterWrite();
            resolve(true);
          } catch {
            flashError("Couldn’t save that reorder. Check your connection and try again.");
            setNodes(previousNodes);
            lastError.current = NETWORK_ERROR;
            setStatus(movedId, "order", { kind: "error", message: NETWORK_ERROR, retry: null });
            resolve(false);
          } finally {
            handleWriteEnd();
          }
        });
      });
    },
    [flashError, flashSaved, handleWriteEnd, handleWriteStart, localOnly, projectSlug, requestRefreshAfterWrite, setStatus, workspaceSlug],
  );

  /**
   * Move up or down among the dates it can trade places with (same state,
   * same day). The card says its new place.
   */
  const moveNodeByKeyboard = useCallback(
    (sourceId: string, direction: OwnerReorderDirection) => {
      const run = moveRun(nodes, sourceId);
      // Within a run every node shares a group, so the keyboard reorder sees
      // one sibling set; hidden ones move too (they keep their place).
      const result = buildOwnerKeyboardReorder(
        run.map((node) => ({ id: node.id, title: node.title, audienceState: run[0].audienceState, hidden: false })),
        sourceId,
        direction,
      );
      if (!result) return Promise.resolve(false);
      const updated = applyRunOrder(nodes, result.orderedIds);
      return persistReorderedNodes(
        updated,
        nodes,
        sourceId,
      );
    },
    [nodes, persistReorderedNodes],
  );

  // ── Add ─────────────────────────────────────────────────────────────────
  /** C1d: on failure the caller keeps its draft; the error is returned to show inline. */
  const addMilestone = useCallback(
    async (input: AddMilestoneInput): Promise<{ ok: true; node: EffectiveNode } | { error: string }> => {
      const title = input.title.trim();
      if (!title) return { error: "What’s happening on the day?" };
      const rowFor = (id: string) =>
        addedNode({ id, title, date: input.date || null, state: input.state, projectSlug, workspaceSlug, sortOrder: nodes.length });
      const place = (node: EffectiveNode) =>
        setNodes((current) => (current.some((other) => other.id === node.id) ? current : [...current, { ...node, sortOrder: current.length }]));
      if (localOnly) {
        const outcome = reviewWrite?.("add") ?? null;
        if (outcome) await wait(REVIEW_WAIT_MS[outcome]);
        if (outcome === "fail") return { error: ADD_ERROR };
        const node = rowFor(`local:${projectSlug}:${nodes.length}:${title}`);
        place(node);
        flashSaved();
        return { ok: true, node };
      }
      handleWriteStart();
      try {
        const result = await createManualMilestoneAction(workspaceSlug, projectSlug, {
          title,
          state: input.state,
          date: input.date || null,
        });
        if ("error" in result) return { error: result.error };
        // On the line at once; the refresh brings the saved row under the same id.
        const node = rowFor(result.nodeId);
        place(node);
        flashSaved();
        requestRefreshAfterWrite();
        return { ok: true, node };
      } catch {
        return { error: ADD_ERROR };
      } finally {
        handleWriteEnd();
      }
    },
    [flashSaved, handleWriteEnd, handleWriteStart, localOnly, nodes.length, projectSlug, requestRefreshAfterWrite, reviewWrite, workspaceSlug],
  );

  // ── Refresh from Tasks: the one owner ───────────────────────────────────
  const runAutoSync = useCallback(async () => {
    setSyncState({ kind: "refreshing" });
    try {
      const result = await syncMilestonesAction(workspaceSlug, projectSlug);
      if ("error" in result) {
        setSyncState({ kind: "failed", message: result.error, retryable: result.retryable });
        return;
      }
      // Truncated, and said so. Rows that did not come back are not proof of
      // absence and nothing was deleted for them.
      if (result.complete === false) {
        setSyncState({ kind: "truncated", imported: result.count, total: result.totalCount ?? null });
      } else {
        setSyncState({ kind: "idle" });
      }
      // An unchanged digest updates freshness without rewriting nodes, and
      // `superseded` means a newer refresh already landed. Otherwise defer the
      // page refresh while owner writes settle (C1c), so a synced tree cannot
      // replace optimistic edits with an older one.
      if (result.changed !== false && result.superseded !== true) requestRefreshAfterWrite();
    } catch {
      // A thrown request is the network, which is what Retry is for.
      setSyncState({ kind: "failed", message: SYNC_NETWORK_ERROR, retryable: true });
    }
  }, [projectSlug, requestRefreshAfterWrite, workspaceSlug]);

  // D11 auto-sync on load: pulls Tasks milestones into the private draft. It
  // never publishes; the shared page only changes when the owner publishes.
  useEffect(() => {
    if (!autoSync || didAutoSync.current) return;
    didAutoSync.current = true;
    void runAutoSync();
  }, [autoSync, runAutoSync]);

  // A target date set on the Project page has no row here yet: put it right
  // once, as the plan's own page does. The page already draws it.
  useEffect(() => {
    if (!healBigDay || didHealBigDay.current) return;
    didHealBigDay.current = true;
    healBigDayAction(workspaceSlug, projectSlug, healBigDay)
      .then((result) => { if ("ok" in result && result.changed) requestRefreshAfterWrite(); })
      .catch(() => undefined);
  }, [healBigDay, projectSlug, requestRefreshAfterWrite, workspaceSlug]);

  return {
    nodes,
    visibleIds,
    setVisible,
    isOwedToGuests: guests.isOwed,
    pageRetried,
    lastError,
    fieldStatus,
    errorFlash,
    syncState,
    runAutoSync,
    saveTitle,
    setDate,
    inheritDate,
    restoreDate,
    keepMine,
    setHidden,
    setPublicState,
    inheritPublicState,
    moveNodeByKeyboard,
    addMilestone,
    patchNode,
    setStatus,
  };
}
