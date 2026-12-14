"use client";

/**
 * "Tell the 42 people following?" Everything the news bar and its sheet do.
 * The offers come with the page, so one survives a reload. Nothing is emailed
 * until `send`, and only the email on screen: the server is given its key, and
 * answers with the new one when it, or the number of people, has changed.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  dismissGuestNewsAction,
  guestNewsProgressAction,
  sendGuestNewsAction,
  type SendGuestNewsResult,
} from "@/modules/timeline/server/actions/guest-news";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";
import type { GuestNewsOffer, GuestNewsProgress } from "@/modules/timeline/server/guest-news";
import {
  changedLine,
  NEWS_COPY,
  reviewMoves,
  reviewNewsState,
  reviewProgress,
  stillNews,
  type NewsSend,
  type ReviewAnswers,
} from "@/modules/timeline/components/m4/m4-news-model";

/** What the page hands over, read on the server. */
export type NewsPlan = Readonly<{
  offers: readonly GuestNewsOffer[];
  /** Review only: how many people it says are following. */
  followers: number;
}>;

const ASK_AGAIN_MS = 2_000;
/** No email has gone in this long, so the daily run will have to finish it. */
const STALLED_MS = 30_000;
const MAX_MISSES = 4;
const DOUBLE_PRESS_MS = 400;
const REVIEW_TICK_MS = 120;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const NO_ANSWERS: ReviewAnswers = new Map();

export function useNewsOffer({ news, workspaceSlug, planName, today, live, before, seenIds, nodes, visibleIds, review }: {
  news: NewsPlan;
  workspaceSlug: string;
  planName: string;
  today: string;
  /** Guests have a working link, and the owner may email them. */
  live: boolean;
  /** Review only: the dates, and who saw them, as the page opened. */
  before: readonly EffectiveNode[];
  seenIds: readonly string[];
  /** The dates as they are on screen now. */
  nodes: readonly EffectiveNode[];
  visibleIds: ReadonlySet<string>;
  review: boolean;
}) {
  const router = useRouter();
  /** Answered here, until the page comes back without them. An answered offer never reopens. */
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  const [answers, setAnswers] = useState<ReviewAnswers>(NO_ANSWERS);
  const [problem, setProblem] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  /** The email in the sheet. It stays put while the page behind moves on. Null: nothing left to tell. */
  const [shown, setShown] = useState<GuestNewsOffer | null>(null);
  const [changed, setChanged] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<NewsSend | null>(null);
  const busy = useRef(false);
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const offers = useMemo(() => {
    if (!live) return [];
    const fixed = news.offers.filter((offer) => !answered.has(offer.id) && stillNews(offer, nodes, visibleIds));
    if (!review) return fixed;
    const moves = reviewMoves({ planName, today, followers: news.followers, before, nodes, visibleIds, seenIds, answers });
    return [...moves, ...fixed.filter((offer) => !moves.some((move) => move.nodeId === offer.nodeId))];
  }, [answered, answers, before, live, news, nodes, planName, review, seenIds, today, visibleIds]);
  const offer = offers[0] ?? null;

  const settle = (about: GuestNewsOffer, wasSent: boolean) => {
    setAnswered((was) => new Set(was).add(about.id));
    if (review && about.nodeId) {
      const nodeId = about.nodeId;
      setAnswers((was) => new Map(was).set(nodeId, { sent: wasSent, fromDate: about.fromDate, toDate: about.toDate }));
    }
  };
  const putBack = (about: GuestNewsOffer) => {
    setAnswered((was) => new Set([...was].filter((id) => id !== about.id)));
    if (about.nodeId) setAnswers((was) => new Map([...was].filter(([id]) => id !== about.nodeId)));
  };

  // ── Review ────────────────────────────────────────────────────────────────
  const asked = () => (review ? reviewNewsState(new URLSearchParams(window.location.search).get("say")) : null);
  const usedOnce = useRef(false);
  const once = () => (usedOnce.current ? false : (usedOnce.current = true));
  const reviewSend = async (about: GuestNewsOffer): Promise<SendGuestNewsResult> => {
    const say = asked();
    await wait(say === "news-slow" ? 6_000 : 500);
    if (say === "news-failed" && once()) throw new Error("review");
    if (say === "news-gone") return { ok: false, offer: null };
    if (say === "news-changed" && once()) {
      return { ok: false, offer: { ...about, recipientCount: about.recipientCount + 1, key: `${about.key}-more` } };
    }
    return { ok: true, recipientCount: about.recipientCount };
  };
  const reviewFollow = async (count: number) => {
    const end = reviewProgress(asked(), count);
    for (let gone = 0; gone < end.sent && alive.current; gone += 1) {
      setSent({ count, state: "going", progress: { recipientCount: count, sent: gone, notSent: 0, skipped: 0, waiting: count - gone } });
      await wait(REVIEW_TICK_MS);
    }
    if (alive.current) setSent(asked() === "news-lost" ? { count, state: "lost", progress: null } : { count, state: end.waiting > 0 ? "stalled" : "done", progress: end });
  };

  // ── The press, and what came of it ────────────────────────────────────────
  /** Ask how it is getting on until every email has gone, or none has for a while. */
  const follow = async (newsId: string, count: number) => {
    let progress: GuestNewsProgress | null = null;
    let movedAt = Date.now();
    let misses = 0;
    while (alive.current) {
      await wait(ASK_AGAIN_MS);
      if (!alive.current) return;
      const answer = await guestNewsProgressAction(workspaceSlug, newsId).catch(() => null);
      if (!answer || "error" in answer || !answer.progress) {
        misses += 1;
        if (misses < MAX_MISSES) continue;
        setSent({ count, state: "lost", progress: null });
        return;
      }
      misses = 0;
      if (answer.progress.waiting !== progress?.waiting) movedAt = Date.now();
      progress = answer.progress;
      const state = progress.waiting === 0 ? "done" : Date.now() - movedAt > STALLED_MS ? "stalled" : "going";
      setSent({ count, state, progress });
      if (state !== "going") return;
    }
  };

  const send = async () => {
    if (!shown || busy.current || sent) return;
    busy.current = true;
    setSending(true);
    setProblem(null);
    setChanged(null);
    try {
      const result = review ? await reviewSend(shown) : await sendGuestNewsAction(workspaceSlug, shown.id, shown.key);
      if ("error" in result) setProblem(result.error);
      else if (result.ok) {
        settle(shown, true);
        setSent({ count: result.recipientCount, state: "going", progress: null });
        void (review ? reviewFollow(result.recipientCount) : follow(shown.id, result.recipientCount));
      } else {
        if (result.offer) setChanged(changedLine(shown, result.offer));
        else settle(shown, false);
        setShown(result.offer);
        if (!review) router.refresh();
      }
    } catch {
      setProblem(NEWS_COPY.failed);
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  const close = () => {
    setOpen(false);
    setChanged(null);
    // A problem belongs to the press that met it, unless that press is still on its way.
    if (!busy.current) setProblem(null);
    if (sent && sent.state !== "going") setSent(null);
  };

  const notNow = async () => {
    const about = open ? shown : offer;
    if (!about || busy.current) return;
    busy.current = true;
    setOpen(false);
    setProblem(null);
    setChanged(null);
    settle(about, false);
    try {
      if (review) {
        if (asked() === "news-keep-failed" && once()) { await wait(500); throw new Error("review"); }
      } else {
        const result = await dismissGuestNewsAction(workspaceSlug, about.id);
        if ("error" in result) throw new Error(result.error);
      }
    } catch {
      putBack(about);
      setProblem(NEWS_COPY.notSaved);
    } finally {
      // The next offer takes this one's place, so a double press must not answer that one too.
      await wait(DOUBLE_PRESS_MS);
      busy.current = false;
    }
  };

  const see = useCallback(() => {
    if (!offer || busy.current) return;
    setProblem(null);
    setChanged(null);
    setShown(offer);
    setOpen(true);
  }, [offer]);

  return {
    /** The newest thing followers have not been told, or null. */
    offer,
    open,
    shown,
    changed,
    sending,
    problem,
    sent,
    see,
    send: () => void send(),
    notNow: () => void notNow(),
    close,
  };
}

export type News = ReturnType<typeof useNewsOffer>;
