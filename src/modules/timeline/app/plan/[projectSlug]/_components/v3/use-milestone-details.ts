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
import type { FieldStatus } from "./use-milestone-edits";

export type { MilestoneDetails };
export type DetailField = keyof MilestoneDetails;

export const EMPTY_DETAILS: MilestoneDetails = { time: null, place: null, note: null, forYou: false };
const NETWORK_ERROR = "Couldn’t save that change. Check your connection and try again.";

export type MilestoneDetailsApi = Readonly<{
  detailsOf: (nodeId: string) => MilestoneDetails;
  statusOf: (nodeId: string) => Partial<Record<DetailField, FieldStatus>>;
  /** Text fields take a string (empty clears); "For you" takes a boolean. */
  save: (nodeId: string, field: DetailField, value: string | boolean) => Promise<void>;
}>;

export function useMilestoneDetails({
  initial,
  workspaceSlug,
  projectSlug,
  localOnly = false,
}: {
  initial: Readonly<Record<string, MilestoneDetails>>;
  workspaceSlug: string;
  projectSlug: string;
  localOnly?: boolean;
}): MilestoneDetailsApi {
  const [details, setDetails] = useState<Record<string, MilestoneDetails>>(() => ({ ...initial }));
  const [status, setStatus] = useState<Record<string, Partial<Record<DetailField, FieldStatus>>>>({});

  const mark = useCallback((nodeId: string, field: DetailField, next: FieldStatus | undefined) => {
    setStatus((all) => ({ ...all, [nodeId]: { ...all[nodeId], [field]: next } }));
  }, []);

  const save = useCallback(
    async function run(nodeId: string, field: DetailField, raw: string | boolean): Promise<void> {
      const value = field === "forYou" ? raw === true : (typeof raw === "string" ? raw.trim() : "") || null;
      const before = details[nodeId] ?? EMPTY_DETAILS;
      if (before[field] === value) return;
      setDetails((all) => ({ ...all, [nodeId]: { ...(all[nodeId] ?? EMPTY_DETAILS), [field]: value } }));
      if (localOnly) {
        mark(nodeId, field, { kind: "saved", at: Date.now() });
        return;
      }
      mark(nodeId, field, { kind: "saving" });
      const retry = () => void run(nodeId, field, raw);
      try {
        const result = await saveMilestoneDetailsAction(workspaceSlug, projectSlug, nodeId, { [field]: value });
        if ("error" in result) {
          setDetails((all) => ({ ...all, [nodeId]: { ...(all[nodeId] ?? EMPTY_DETAILS), [field]: before[field] } }));
          mark(nodeId, field, { kind: "error", message: result.error, retry });
          return;
        }
        setDetails((all) => ({ ...all, [nodeId]: result.details }));
        mark(nodeId, field, { kind: "saved", at: Date.now() });
      } catch {
        setDetails((all) => ({ ...all, [nodeId]: { ...(all[nodeId] ?? EMPTY_DETAILS), [field]: before[field] } }));
        mark(nodeId, field, { kind: "error", message: NETWORK_ERROR, retry });
      }
    },
    [details, localOnly, mark, projectSlug, workspaceSlug],
  );

  return {
    detailsOf: (nodeId) => details[nodeId] ?? EMPTY_DETAILS,
    statusOf: (nodeId) => status[nodeId] ?? {},
    save,
  };
}
