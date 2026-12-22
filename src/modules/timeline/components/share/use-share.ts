"use client";

/**
 * Everything the share sheet does. One press of Share puts the page on, makes
 * the link and copies it. The server's answer (`page`) is the truth; what was
 * just done here stands in front of it until the page catches up.
 *
 * A link arrives only as the answer to a press. It is never sent with the
 * page, so before "Copy link" is pressed this does not know it.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  copyShareLinkAction,
  newShareLinkAction,
  sharePlanAction,
  turnOffSharingAction,
  unpublishAudiencePublicationAction,
  updateSharedPageAction,
} from "@/modules/timeline/server/actions/audience-timeline";
import type { SharedPageDifference, SharedPageView } from "@/modules/timeline/server/shared-page";
import { copyText } from "@/lib/copy-text";
import { reviewShareState, SHARE_COPY, shareStatusOf, type ShareStatus } from "./share-model";

/** What the page hands the sheet, all read on the server. */
export type SharePlan = Readonly<{
  workspaceSlug: string;
  planName: string;
  page: SharedPageView | null;
  /** People following the page; null when unknown. */
  followers: number | null;
  /** The owner. Anyone else is told who can change sharing. */
  canManage: boolean;
  /** False on an archived project. Copying and turning off still work there. */
  canPublish: boolean;
  /** New sharing is switched off for everybody. A page that is on stays on. */
  paused: boolean;
  /** "Page details": the shared page's own settings, its link's end date among them. */
  detailsHref: string | null;
  /** Review mode only: the link it shows. */
  reviewUrl: string | null;
  /** Open the sheet with the page. */
  startOpen?: boolean;
}>;

export type ShareBusy = "share" | "copy" | "new" | "off" | "update" | "older";
export type ShareLink = Readonly<{ url: string; /** Said beside it. */ notice: string | null }>;
type Answer<T> = T | { error: string };

const COPIED_MS = 2_500;
const REVIEW_SLOW_MS = 6_000;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const onceOnly = (canCopyAgain: boolean) => (canCopyAgain ? null : SHARE_COPY.once);

export function useShare({ plan, planSlug, review }: { plan: SharePlan; planSlug: string; review: boolean }) {
  const { workspaceSlug, page, startOpen } = plan;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<ShareBusy | null>(null);
  const busyRef = useRef(false);
  const [problem, setProblem] = useState<Readonly<{ on: ShareBusy; message: string }> | null>(null);
  /** Said once, after something worked. */
  const [said, setSaid] = useState<string | null>(null);
  const [link, setLink] = useState<ShareLink | null>(null);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [olderOff, setOlderOff] = useState<ReadonlySet<string>>(new Set());

  // What was just done here, until the server's own answer arrives.
  const [done, setDone] = useState<"on" | "off" | null>(null);
  const [list, setList] = useState<Readonly<{ differences: readonly SharedPageDifference[]; differencesKey: string }> | null>(null);
  const [seen, setSeen] = useState(page);
  if (page !== seen) {
    setSeen(page);
    setDone(null);
    setList(null);
    if (shareStatusOf(page) !== "on") setLink(null);
  }
  const status: ShareStatus = done ?? shareStatusOf(page);

  // After mount, because the sheet is drawn outside the page and the server cannot draw it.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- opens once, when the address asks
    if (startOpen) setOpen(true);
  }, [startOpen]);
  useEffect(() => () => { if (copiedTimer.current) clearTimeout(copiedTimer.current); }, []);

  const showCopied = useCallback(() => {
    setCopied(true);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), COPIED_MS);
  }, []);

  /** Review only: what the address asks for, or null outside review. */
  const asked = () => (review ? reviewShareState(new URLSearchParams(window.location.search).get("say")) : null);
  const failedOnce = useRef(false);
  const reviewStep = async (fails = false) => {
    if (asked() === "share-saving") await wait(REVIEW_SLOW_MS);
    if (!fails || failedOnce.current) return;
    failedOnce.current = true;
    await wait(500);
    throw new Error("review");
  };
  const reviewUrl = () => new URL(plan.reviewUrl ?? "/", window.location.href).href;

  /** One thing at a time. A refusal is said where it happened, and nothing else changes. */
  const run = async <T extends object>(what: ShareBusy, call: () => Promise<Answer<T>>): Promise<T | null> => {
    if (busyRef.current) return null;
    busyRef.current = true;
    setBusy(what);
    setProblem(null);
    setSaid(null);
    try {
      const result = await call();
      if (!("error" in result)) return result;
      setProblem({ on: what, message: result.error });
    } catch {
      setProblem({ on: what, message: SHARE_COPY.failed });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
    return null;
  };

  /**
   * Run something that answers with a link, and copy that link from the same
   * press. `sayWith` is told whether the copy worked. False when refused.
   */
  const withLink = async (
    what: ShareBusy,
    call: () => Promise<Answer<{ url: string | null; notice: string | null }>>,
    landed: (link: ShareLink | null) => void,
    sayWith: (copied: boolean) => string | null,
  ): Promise<boolean> => {
    if (busyRef.current) return false;
    let give: (url: string | null) => void = () => undefined;
    const coming = new Promise<string | null>((resolve) => { give = resolve; });
    const copying = asked() === "share-copy-blocked" ? Promise.resolve(false) : copyText(coming);
    const result = await run(what, call);
    give(result?.url ?? null);
    if (!result) return false;
    const next = result.url ? { url: result.url, notice: result.notice } : null;
    landed(next);
    setSaid(sayWith(false));
    if (!next) return true;
    if (await copying) {
      showCopied();
      setSaid(sayWith(true));
    } else if (what === "copy") setProblem({ on: "copy", message: SHARE_COPY.copyBlocked });
    return true;
  };

  const turnedOn = (next: ShareLink | null) => {
    setLink(next);
    setDone("on");
    if (!review) router.refresh();
  };

  /**
   * The whole job in one press. `settled` waits for switches still saving, so
   * a date just made private can never go out with the page.
   */
  const turnOn = async (settled: () => Promise<boolean>) => {
    await withLink(
      "share",
      async () => {
        if (!(await settled())) return { error: SHARE_COPY.switchFailed };
        if (review) {
          await reviewStep(asked() === "share-failed");
          return { url: reviewUrl(), notice: onceOnly(asked() !== "share-once") };
        }
        const result = await sharePlanAction(workspaceSlug, planSlug);
        return "error" in result ? result : { url: result.url, notice: result.url ? onceOnly(result.canCopyAgain) : null };
      },
      turnedOn,
      (ok) => (ok ? SHARE_COPY.sharedCopied : SHARE_COPY.shared),
    );
    // Closed while it was on its way: the link, or the reason there is none, is still owed.
    setOpen(true);
  };

  const newLink = (): Promise<boolean> =>
    withLink(
      "new",
      async () => {
        if (review) {
          await reviewStep(asked() === "share-link-failed");
          return { url: reviewUrl(), notice: null };
        }
        const result = await newShareLinkAction(workspaceSlug, planSlug);
        return "error" in result ? result : { url: result.url, notice: onceOnly(result.canCopyAgain) };
      },
      turnedOn,
      (ok) => (ok ? SHARE_COPY.newCopied : SHARE_COPY.newReady),
    );

  const copy = async () => {
    if (busyRef.current) return;
    // Known already, so the browser is asked straight from the press.
    if (link) {
      setProblem(null);
      if (asked() !== "share-copy-blocked" && (await copyText(link.url))) showCopied();
      else setProblem({ on: "copy", message: SHARE_COPY.copyBlocked });
      return;
    }
    await withLink(
      "copy",
      async () => {
        if (review) {
          await reviewStep();
          return { url: reviewUrl(), notice: asked() === "share-old" ? "Your old link still works. This is a new one you can copy any time." : null };
        }
        const result = await copyShareLinkAction(workspaceSlug, planSlug);
        return "error" in result ? { error: result.error } : { url: result.url, notice: result.notice ?? null };
      },
      setLink,
      () => null,
    );
  };

  const turnOff = async (): Promise<boolean> => {
    const result = await run("off", async () => {
      if (!review) return turnOffSharingAction(workspaceSlug, planSlug);
      await reviewStep(asked() === "share-link-failed");
      return { ok: true as const };
    });
    if (!result) return false;
    setLink(null);
    setDone("off");
    setSaid(SHARE_COPY.turnedOff);
    if (!review) router.refresh();
    return true;
  };

  const current = list ?? { differences: page?.differences ?? [], differencesKey: page?.differencesKey ?? "" };
  type Updated = Readonly<{ ok: true }> | Readonly<{ ok: false; differences: readonly SharedPageDifference[]; differencesKey: string }>;
  const update = async () => {
    const result = await run<Updated>("update", async () => {
      if (!review) return updateSharedPageAction(workspaceSlug, planSlug, current.differencesKey);
      await reviewStep();
      if (asked() !== "share-changed" || list) return { ok: true };
      return { ok: false, differences: current.differences.slice(0, 1), differencesKey: "review-2" };
    });
    if (!result) return;
    if (!result.ok) {
      setList({ differences: result.differences, differencesKey: result.differencesKey });
      setProblem({ on: "update", message: SHARE_COPY.listChanged });
      return;
    }
    setList({ differences: [], differencesKey: "" });
    setSaid(SHARE_COPY.updated);
    if (!review) router.refresh();
  };

  const turnOffOlder = async (publicationId: string): Promise<boolean> => {
    const result = await run("older", async () => {
      if (review) return { ok: true as const };
      const form = new FormData();
      form.set("workspaceSlug", workspaceSlug);
      form.set("publicationId", publicationId);
      const state = await unpublishAudiencePublicationAction({ status: "idle" }, form);
      return state.status === "error" ? { error: state.message ?? SHARE_COPY.failed } : { ok: true as const };
    });
    if (!result) return false;
    setOlderOff((was) => new Set(was).add(publicationId));
    setSaid(SHARE_COPY.olderGone);
    if (!review) router.refresh();
    return true;
  };

  return {
    plan,
    open,
    show: () => { if (!busyRef.current) { setProblem(null); setSaid(null); } setOpen(true); },
    hide: () => setOpen(false),
    status,
    /** Guests have a link that works. */
    shared: status === "on",
    busy,
    problem,
    clearProblem: () => setProblem(null),
    said,
    link,
    copied,
    /** There is a link to hand over: one just made here, or one the server kept a copy of. */
    canCopy: link !== null || Boolean(page?.canCopyLink),
    differences: status === "on" ? current.differences : [],
    olderLinks: (page?.olderLinks ?? []).filter((older) => !olderOff.has(older.publicationId)),
    turnOn,
    copy,
    newLink,
    turnOff,
    update,
    turnOffOlder,
  };
}

export type Sharing = ReturnType<typeof useShare>;
