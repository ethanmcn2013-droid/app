"use client";

/**
 * The plan, for its owner: Master 4's "couple's view" of the plan as it
 * stands, with Preview as a guest in place (the app shell stays) and Share
 * through the share sheet, because sharing here publishes a real link. Every
 * date opens where it stands and "Add a date" adds one, so there is no
 * separate editor (`useDateCard` makes the changes).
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
import { bigDayName, isAskingFirstDate, suggestionsLeft, withSaidDates } from "@/modules/timeline/components/m4/m4-first-date-model";
import { TimelineToasts, useTimelineKeys } from "@/components/app/portfolio/timeline-ui";
import { M4AddDate } from "@/modules/timeline/components/m4/m4-add-date";
import { M4DateCard } from "@/modules/timeline/components/m4/m4-date-card";
import { useDateCard, type DateCardPlan } from "./use-date-card";
import { ShareSheet } from "./v3/share-sheet";
import type { SharePublicationSummary } from "./v3/share-state";
import styles from "@/modules/timeline/components/m4/m4.module.css";

export type M4OwnerViewProps = Readonly<{
  /** The server's drawing of the plan. Its dates are redrawn here from `dates` as they change. */
  dto: AudienceTimelineDto;
  /** The dates themselves, and what may be done to them. */
  dates: DateCardPlan;
  options: M4Options;
  viewSwitch: ReactNode;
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

export function M4OwnerView({ dto: serverDto, dates, options, viewSwitch, startInPreview, previewNote, share, planSlug: planSlugProp, askFirstDate }: M4OwnerViewProps) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const params = useParams<{ projectSlug?: string }>();
  const planSlug = planSlugProp ?? decoded(params?.projectSlug ?? "");
  const demo = isDemoMode();
  const variant = m4VariantOf(serverDto);
  const canChange = dates.canEdit;

  // "Just said": client state only, so the arrival plays once and never from an address.
  const [said, setSaid] = useState<string | null>(null);
  // The arrival plays once: on while it moves, then off for good, so leaving
  // for the guest preview or resizing can never play it again.
  const [entering, setEntering] = useState(false);
  const [fresh, setFresh] = useState<readonly string[]>([]);
  const popIn = useCallback((date: string | null, title: string) => {
    // Its mark pops in once; the class comes off so nothing can replay it.
    const key = `${date ?? ""}|${title}`;
    setFresh((prev) => [...prev, key]);
    window.setTimeout(() => setFresh((prev) => prev.filter((other) => other !== key)), FRESH_MS);
  }, []);
  const card = useDateCard({
    plan: dates,
    base: serverDto,
    workspaceSlug: share.workspaceSlug,
    planSlug,
    review: demo,
    onAdded: (node) => popIn(node.targetDate, node.title),
  });
  const { dto, addMilestone } = card;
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
        // Review has no server to save the day, so it becomes a date on this screen.
        if (demo) void addMilestone({ title: bigDayName(variant), state: "next", date });
        else router.refresh();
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

  // The count is the answer to what the owner just did, so reading starts there.
  useEffect(() => {
    if (!said) return;
    const frame = requestAnimationFrame(focusCount);
    return () => cancelAnimationFrame(frame);
  }, [said]);

  // Drawn until the plan itself carries the day, then never again: it may be moved from there.
  const [landed, setLanded] = useState(false);
  if (said && !landed && dto.sections.some((section) => section.items.some((item) => item.date === said))) setLanded(true);
  const shownDto = useMemo(
    () => withSaidDates(dto, said && !landed ? { title: bigDayName(variant), date: said } : null, []),
    [dto, landed, said, variant],
  );
  const chips = useMemo<SuggestedChip[]>(() => {
    if (!said || dismissed) return [];
    return suggestionsLeft(suggestDates(variant, said, dto.today).map((chip, order) => ({ ...chip, order })), dto, []);
  }, [dismissed, dto, said, variant]);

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
      const result = demo && reviewChipFails(chipFailUsed)
        ? { error: "review" }
        : await addMilestone({ title: chip.title, state: "next", date: chip.date });
      setBusy((prev) => prev.filter((other) => other !== key));
      if ("error" in result) {
        setChipFailed(true);
        return;
      }
      popIn(chip.date, chip.title);
      setLive(`${chip.title} added.`);
    },
    [addMilestone, demo, popIn],
  );

  const asking = isAskingFirstDate({ allowed: askFirstDate ?? demo, canChange, said: said !== null, hasPrimaryDate: Boolean(dto.primaryDate) });

  // N adds a date wherever "Add a date" is on screen, which the guest preview and the question are not.
  useTimelineKeys({
    n: () => {
      const button = [...document.querySelectorAll<HTMLElement>('[data-m4-opens="add"]')].find((el) => el.offsetParent !== null);
      if (!button) return false;
      button.focus({ preventScroll: true });
      button.click();
    },
  }, canChange && card.openId === null && !card.adding && !open);

  const pageOptions = useMemo<M4Options>(
    () => ({ ...options, hiddenCount: card.privateIds.size, undatedCount: card.offTheLine.undated.length }),
    [card.offTheLine, card.privateIds, options],
  );
  return (
    <>
      <div className={styles.sr} role="status" aria-live="polite">{live}</div>
      <M4Timeline
        dto={shownDto}
        guestDto={card.guestDto}
        options={pageOptions}
        viewSwitch={viewSwitch}
        onOpenDate={card.openDate}
        openDateId={card.openId}
        privateIds={card.privateIds}
        onAddDate={canChange ? card.openAdd : null}
        offTheLine={{ ...card.offTheLine, onPutBack: canChange ? card.putBack : null }}
        dateCard={card.date ? <M4DateCard key={card.date.node.id} card={card} open={card.date} /> : card.adding ? <M4AddDate card={card} /> : null}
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
      <div data-m4-toasts=""><TimelineToasts toasts={card.toasts} onDismiss={card.dismiss} /></div>
      <ShareSheet open={open} onClose={() => setOpen(false)} {...share} />
    </>
  );
}
