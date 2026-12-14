"use client";

/**
 * A milestone's optional time, place, guest note and "For you" flag, for the editor.
 *
 * Each field saves on its own, like every other panel field: optimistic, with
 * an exact rollback and a retry when the write fails. Review mode keeps edits
 * on this screen and calls no Server Action (access-mode safety invariant).
 */

import { useCallback, useState } from "react";
import { saveMilestoneDetailsAction, type MilestoneDetails } from "@/modules/timeline/server/actions/workspaces";
import type { FieldStatus, ReviewWrite } from "./use-milestone-edits";

export type { MilestoneDetails };
export type DetailField = keyof MilestoneDetails;

export const EMPTY_DETAILS: MilestoneDetails = { time: null, place: null, note: null, forYou: false };
const NETWORK_ERROR = "Couldn’t save that change. Check your connection and try again.";

export type MilestoneDetailsApi = Readonly<{
  detailsOf: (nodeId: string) => MilestoneDetails;
  statusOf: (nodeId: string) => Partial<Record<DetailField, FieldStatus>>;
  /** Text fields take a string (empty clears); "For you" takes a boolean. */
  save: (nodeId: string, field: DetailField, value: string | boolean) => Promise<boolean>;
}>;

export function useMilestoneDetails({
  initial,
  workspaceSlug,
  projectSlug,
  localOnly = false,
  onSharedPage,
  reviewWrite,
  lastError,
}: {
  initial: Readonly<Record<string, MilestoneDetails>>;
  workspaceSlug: string;
  projectSlug: string;
  localOnly?: boolean;
  /** As in `useMilestoneEdits`. */
  onSharedPage?: (nodeId: string, stale: boolean) => void;
  reviewWrite?: (kind: "save" | "add") => ReviewWrite;
  /** Where the reason for a refused save is left, for a caller that says it in its own words. */
  lastError?: { current: string | null };
}): MilestoneDetailsApi {
  const [details, setDetails] = useState<Record<string, MilestoneDetails>>(() => ({ ...initial }));
  const [status, setStatus] = useState<Record<string, Partial<Record<DetailField, FieldStatus>>>>({});

  const mark = useCallback((nodeId: string, field: DetailField, next: FieldStatus | undefined) => {
    setStatus((all) => ({ ...all, [nodeId]: { ...all[nodeId], [field]: next } }));
  }, []);

  const save = useCallback(
    async function run(nodeId: string, field: DetailField, raw: string | boolean): Promise<boolean> {
      const value = field === "forYou" ? raw === true : (typeof raw === "string" ? raw.trim() : "") || null;
      const before = details[nodeId] ?? EMPTY_DETAILS;
      if (before[field] === value) return true;
      setDetails((all) => ({ ...all, [nodeId]: { ...(all[nodeId] ?? EMPTY_DETAILS), [field]: value } }));
      const retry = () => void run(nodeId, field, raw);
      const refused = (message: string) => {
        setDetails((all) => ({ ...all, [nodeId]: { ...(all[nodeId] ?? EMPTY_DETAILS), [field]: before[field] } }));
        if (lastError) lastError.current = message;
        mark(nodeId, field, { kind: "error", message, retry });
        return false;
      };
      if (localOnly) {
        const outcome = reviewWrite?.("save") ?? null;
        if (outcome) {
          mark(nodeId, field, { kind: "saving" });
          await new Promise((resolve) => setTimeout(resolve, outcome === "slow" ? 6_000 : 500));
          if (outcome === "fail") return refused(NETWORK_ERROR);
        }
        mark(nodeId, field, { kind: "saved", at: Date.now() });
        onSharedPage?.(nodeId, outcome === "stale");
        return true;
      }
      mark(nodeId, field, { kind: "saving" });
      try {
        const result = await saveMilestoneDetailsAction(workspaceSlug, projectSlug, nodeId, { [field]: value });
        if ("error" in result) return refused(result.error);
        setDetails((all) => ({ ...all, [nodeId]: result.details }));
        mark(nodeId, field, { kind: "saved", at: Date.now() });
        onSharedPage?.(nodeId, result.sharedPage?.status === "stale");
        return true;
      } catch {
        return refused(NETWORK_ERROR);
      }
    },
    [details, lastError, localOnly, mark, onSharedPage, projectSlug, reviewWrite, workspaceSlug],
  );

  return {
    detailsOf: (nodeId) => details[nodeId] ?? EMPTY_DETAILS,
    statusOf: (nodeId) => status[nodeId] ?? {},
    save,
  };
}
