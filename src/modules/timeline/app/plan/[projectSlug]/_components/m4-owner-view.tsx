"use client";

/**
 * The plan's default view: Master 4's "couple's view" of the plan as it
 * stands, with Preview as a guest in place (the app shell stays), Edit
 * timeline into the editor, and Share through the existing share sheet,
 * because sharing here publishes a real link.
 *
 * It also holds the first ten seconds: the question when the plan has no
 * date, and "just said" (client state only), which makes the count arrive.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { useParams, useRouter } from "next/navigation";
import { isDemoMode } from "@/lib/access-mode";
import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { suggestDates } from "@/modules/timeline/lib/first-dates";
import { buildTimelineProjectHref } from "@/modules/timeline/lib/project-switcher-model";
import { M4Timeline } from "@/modules/timeline/components/m4/m4-timeline";
import { m4VariantOf, type M4Options } from "@/modules/timeline/components/m4/m4-model";
import {
  M4FirstDateChips,
  M4FirstDateForm,
  M4SetTheDay,
  rememberJustSaid,
  takeJustSaid,
  useSayTheDay,
  type SuggestedChip,
} from "@/modules/timeline/components/m4/m4-first-date";
import { bigDayName, isAskingFirstDate, suggestionsLeft, withSaidDates, type SaidDate } from "@/modules/timeline/components/m4/m4-first-date-model";
import { healBigDayAction } from "@/modules/timeline/server/actions/big-day";
import { createManualMilestoneAction } from "@/modules/timeline/server/actions/workspaces";
import { ShareSheet } from "./v3/share-sheet";
import type { SharePublicationSummary } from "./v3/share-state";
import styles from "@/modules/timeline/components/m4/m4.module.css";

export type M4OwnerViewProps = Readonly<{
  dto: AudienceTimelineDto;
  options: M4Options;
  viewSwitch: ReactNode;
  editHref: string | null;
  startInPreview: boolean;
  previewNote: string;
  share: Readonly<{
    workspaceSlug: string;
    planName: string;
    todayIso: string;
    publication: SharePublicationSummary | null;
    manageHref: string;
    previewHref: string;
    canManage: boolean;
    canPublish: boolean;
  }>;
  /** The plan on this page. Left out, it is read from the address. */
  planSlug?: string;
  /**
   * Ask "When is the big day?" while the plan has no date. The page sends true
   * only for the Project's own plan, and only when the Project has no target
   * date, so an answer can never replace one. Left out, only review mode asks,
   * where nothing is stored.
   */
  askFirstDate?: boolean;
}>;

/** Longer than the whole arrival: count 900ms, mark at 900ms, chips from 1000ms. */
const ARRIVAL_MS = 2_000;
/** Longer than a new mark's pop. */
const FRESH_MS = 700;

function decoded(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Put the keyboard on the countdown that is on screen (the stage or the phone column). */
function focusCount() {
  for (const el of document.querySelectorAll<HTMLElement>("[data-m4-count]")) {
    if (el.offsetParent !== null) {
      el.focus({ preventScroll: true });
      return;
    }
  }
}

/** Review only: `?say=chip-failed` fails the first tap, so the state can be seen. */
function reviewChipFails(used: { current: boolean }): boolean {
  if (used.current || new URLSearchParams(window.location.search).get("say") !== "chip-failed") return false;
  used.current = true;
  return true;
}

function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <path d="M12 3v12" /><path d="M7.5 7.5L12 3l4.5 4.5" /><path d="M8 11H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 18 11h-2" />
    </svg>
  );
}

export function M4OwnerView({ dto, options, viewSwitch, editHref, startInPreview, previewNote, share, planSlug: planSlugProp, askFirstDate }: M4OwnerViewProps) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const params = useParams<{ projectSlug?: string }>();
  const planSlug = planSlugProp ?? decoded(params?.projectSlug ?? "");
  const demo = isDemoMode();
  const variant = m4VariantOf(dto);
  // Review fixtures have no real owner and store nothing, so the flow is always showable there.
  const canChange = demo || (share.canManage && share.canPublish);

  // "Just said": client state only, so the arrival plays once and never from an address.
  const [said, setSaid] = useState<string | null>(null);
  // The arrival plays once: on while it moves, then off for good, so leaving
  // for the guest preview or resizing can never play it again.
  const [entering, setEntering] = useState(false);
  const [fresh, setFresh] = useState<readonly string[]>([]);
  const [added, setAdded] = useState<readonly SaidDate[]>([]);
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState<readonly string[]>([]);
  const [chipFailed, setChipFailed] = useState(false);
  const [live, setLive] = useState("");
  const [, startTransition] = useTransition();
  const chipFailUsed = useRef(false);

  const say = useSayTheDay({
    workspaceSlug: share.workspaceSlug,
    variant,
    today: dto.today,
    onSaid: (date, savedPlanSlug) => {
      // The countdown lives on the Project's own plan. If that is not this one, go there.
      if (!demo && savedPlanSlug !== planSlug) {
        const query = new URLSearchParams(window.location.search);
        rememberJustSaid(savedPlanSlug, date);
        router.push(buildTimelineProjectHref(savedPlanSlug, { workspaceId: query.get("workspaceId"), planningPeriodId: query.get("planningPeriodId") }));
        return;
      }
      // One transition, so "Starting…" holds until the saved plan is on screen.
      startTransition(() => {
        setSaid(date);
        setEntering(true);
        if (!demo) router.refresh();
      });
    },
  });

  // Arriving from the no-plan question: the day was said one page ago. Read
  // after mount, because the note is in the browser and the server cannot see it.
  useLayoutEffect(() => {
    const date = planSlug ? takeJustSaid(planSlug) : null;
    if (!date) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a one-off read of browser storage, before paint
    setSaid(date);
    setEntering(true);
  }, [planSlug]);

  useEffect(() => {
    if (!entering) return;
    const timer = window.setTimeout(() => setEntering(false), ARRIVAL_MS);
    return () => window.clearTimeout(timer);
  }, [entering]);

  // A target date set on the Project page has no row here yet: put it right once.
  const healed = useRef(false);
  useEffect(() => {
    if (healed.current || demo || !canChange || !planSlug) return;
    healed.current = true;
    healBigDayAction(share.workspaceSlug, planSlug, variant)
      .then((result) => { if ("ok" in result && result.changed) router.refresh(); })
      .catch(() => undefined);
  }, [canChange, demo, planSlug, router, share.workspaceSlug, variant]);

  // The count is the answer to what the owner just did, so reading starts there.
  useEffect(() => {
    if (!said) return;
    const frame = requestAnimationFrame(focusCount);
    return () => cancelAnimationFrame(frame);
  }, [said]);

  const shownDto = useMemo(
    () => withSaidDates(dto, said ? { title: bigDayName(variant, dto.label), date: said } : null, added),
    [added, dto, said, variant],
  );
  const chips = useMemo<SuggestedChip[]>(() => {
    if (!said || dismissed) return [];
    return suggestionsLeft(suggestDates(variant, said, dto.today).map((chip, order) => ({ ...chip, order })), dto, added);
  }, [added, dismissed, dto, said, variant]);

  // When the last suggestion goes, the keyboard goes back to the countdown.
  const chipCount = useRef(0);
  useEffect(() => {
    const emptied = chipCount.current > 0 && chips.length === 0;
    chipCount.current = chips.length;
    if (emptied && (!document.activeElement || document.activeElement === document.body)) focusCount();
  }, [chips.length]);

  const addChip = useCallback(
    async (chip: SuggestedChip) => {
      const key = `${chip.date}|${chip.title}`;
      setChipFailed(false);
      setBusy((prev) => [...prev, key]);
      let ok = false;
      try {
        // Review keeps the date on screen and stores nothing, as the editor does.
        if (demo) ok = !reviewChipFails(chipFailUsed);
        else ok = "ok" in (await createManualMilestoneAction(share.workspaceSlug, planSlug, { title: chip.title, state: "next", date: chip.date }));
      } catch {
        ok = false;
      }
      setBusy((prev) => prev.filter((other) => other !== key));
      if (!ok) {
        setChipFailed(true);
        return;
      }
      setAdded((prev) => [...prev, { title: chip.title, date: chip.date }]);
      // Its mark pops in once; the class comes off so nothing can replay it.
      setFresh((prev) => [...prev, key]);
      window.setTimeout(() => setFresh((prev) => prev.filter((other) => other !== key)), FRESH_MS);
      setLive(`${chip.title} added.`);
      if (!demo) router.refresh();
    },
    [demo, planSlug, router, share.workspaceSlug],
  );

  const asking = isAskingFirstDate({ allowed: askFirstDate ?? demo, canChange, said: said !== null, hasPrimaryDate: Boolean(dto.primaryDate) });
  return (
    <>
      <div className={styles.sr} role="status" aria-live="polite">{live}</div>
      <M4Timeline
        dto={shownDto}
        options={options}
        viewSwitch={viewSwitch}
        editHref={editHref}
        startInPreview={startInPreview}
        previewNote={previewNote}
        firstDate={asking && say.phase !== "not-sure" ? <M4FirstDateForm say={say} variant={variant} today={dto.today} /> : undefined}
        heroAction={asking && say.phase === "not-sure" ? <M4SetTheDay say={say} /> : undefined}
        suggestions={chips.length > 0 ? <M4FirstDateChips chips={chips} busy={busy} failed={chipFailed} entering={entering} onAdd={addChip} onDismiss={() => setDismissed(true)} /> : undefined}
        arrival={entering}
        saidHere={said !== null}
        fresh={fresh}
        shareControl={
          <button type="button" className={styles.btnOutline} onClick={() => setOpen(true)} aria-haspopup="dialog">
            <ShareIcon />
            <span>Share<span className={styles.long}> this timeline</span></span>
          </button>
        }
      />
      <ShareSheet open={open} onClose={() => setOpen(false)} {...share} />
    </>
  );
}
