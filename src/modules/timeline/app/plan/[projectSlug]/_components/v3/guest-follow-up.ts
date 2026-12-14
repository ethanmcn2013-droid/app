/**
 * What the shared page still owes guests after a date was taken off the
 * Timeline or put back. One answer decides two things:
 *
 *   - `wasTaken`: the removal took the date from guests too, so its Undo must
 *     show it to them again;
 *   - `isOwed`: that Undo saved, but the page could not be reached. The date's
 *     row on the page has gone, so only asking to show it again can bring it
 *     back; carrying the save across would find nothing to change.
 */

/** The part of a save's answer this reads. */
export type PageAnswer = Readonly<{ status: string; removed?: readonly string[] }> | undefined;

export function createGuestFollowUp() {
  const taken = new Set<string>();
  const owed = new Set<string>();
  const note = (id: string, page: PageAnswer) => {
    if (page?.removed?.includes(id)) taken.add(id);
  };
  return {
    wasTaken: (id: string) => taken.has(id),
    isOwed: (id: string) => owed.has(id),
    /** Taken off the Timeline. */
    removed(id: string, page: PageAnswer) {
      owed.delete(id);
      taken.delete(id);
      note(id, page);
    },
    /** Put back. `shown`: guests were to see it again as well. */
    putBack(id: string, shown: boolean, page: PageAnswer) {
      taken.delete(id);
      if (shown && page?.status === "stale") owed.add(id);
      else owed.delete(id);
    },
    /** The owner chose who sees it, which settles anything still owed. */
    chosen(id: string) {
      taken.delete(id);
      owed.delete(id);
    },
    /** "Try again" reached the page. It may have finished a removal, whose Undo then has to show the date. */
    retried(id: string, page: PageAnswer) {
      owed.delete(id);
      note(id, page);
    },
  };
}
