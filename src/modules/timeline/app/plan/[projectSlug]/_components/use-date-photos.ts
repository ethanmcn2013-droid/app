"use client";

/**
 * The photos on the owner's dates: which there are, one being added with how
 * far it has got, and one being deleted. A new photo is on the page as soon as
 * it is chosen; if it does not save, the date goes back to what it had.
 *
 * Kept beside the plan, not in the card, so a photo carries on after the card
 * is closed.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PHOTO_COPY, reviewPhotoFor, type M4OwnerPhoto, type M4Photo } from "@/modules/timeline/components/m4/m4-photo-model";
import {
  OWNER_PHOTOS_ENDPOINT,
  PHOTO_BUSY,
  PHOTO_NOT_SAVED,
  type PhotoRemoveResponse,
  type PhotoUploadResponse,
} from "@/modules/timeline/lib/date-photo";
import { shrinkPhoto } from "@/modules/timeline/lib/shrink-photo";

/** What the page hands over, read on the server. */
export type PhotoPlan = Readonly<{
  byDate: Readonly<Record<string, M4OwnerPhoto>>;
  /** False before the photo tables exist, without storage, and where nothing may change: there is then no button. */
  canAdd: boolean;
  /** Taking a photo down stays possible on an archived plan. */
  canRemove: boolean;
}>;

export type PhotoBusy = Readonly<{ kind: "adding"; /** 0 to 100. */ percent: number } | { kind: "removing" }>;
export type PhotoProblem = Readonly<{ message: string; again: (() => void) | null }>;

const NO_PHOTOS: PhotoPlan = { byDate: {}, canAdd: false, canRemove: false };
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** `fetch` cannot say how much has gone, so this is the older request. */
function send(form: FormData, onPercent: (percent: number) => void): Promise<PhotoUploadResponse> {
  return new Promise((resolve) => {
    const lost = () => resolve({ ok: false, code: "not_saved", message: PHOTO_NOT_SAVED });
    const request = new XMLHttpRequest();
    request.open("POST", OWNER_PHOTOS_ENDPOINT);
    request.responseType = "json";
    request.timeout = 120_000;
    // The last part is the server's own work on it.
    request.upload.onprogress = (event) => { if (event.lengthComputable) onPercent(Math.round((event.loaded / event.total) * 92)); };
    request.onload = () => {
      const answer = request.response as PhotoUploadResponse | null;
      if (answer && typeof answer === "object" && "ok" in answer) resolve(answer);
      else lost();
    };
    request.onerror = lost;
    request.ontimeout = lost;
    request.onabort = lost;
    request.send(form);
  });
}

async function requestRemoval(photoId: string): Promise<PhotoRemoveResponse> {
  try {
    const response = await fetch(OWNER_PHOTOS_ENDPOINT, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ photoId }) });
    const answer = (await response.json()) as PhotoRemoveResponse;
    // Already gone is what was asked for.
    return answer.ok || response.status === 404 ? { ok: true } : answer;
  } catch {
    return { ok: false, code: "not_removed", message: PHOTO_COPY.notRemoved };
  }
}

function without<T>(all: Readonly<Record<string, T>>, id: string): Readonly<Record<string, T>> {
  if (!(id in all)) return all;
  const next = { ...all };
  delete next[id];
  return next;
}

export function useDatePhotos({ plan = NO_PHOTOS, workspaceSlug, planSlug, review, onProblem }: {
  plan?: PhotoPlan;
  workspaceSlug: string;
  planSlug: string;
  /** Review mode: everything stays on this screen. */
  review: boolean;
  /** It went wrong with no card open to say so. */
  onProblem: (dateId: string, problem: PhotoProblem) => void;
}) {
  // What was changed here, over what the page came with. Null: deleted here.
  const [changed, setChanged] = useState<Readonly<Record<string, M4OwnerPhoto | null>>>({});
  const [arriving, setArriving] = useState<Readonly<Record<string, M4Photo>>>({});
  const [busy, setBusy] = useState<Readonly<Record<string, PhotoBusy>>>({});
  const [problems, setProblems] = useState<Readonly<Record<string, PhotoProblem>>>({});

  const working = useRef(new Set<string>());
  const pictures = useRef(new Set<string>());
  useEffect(() => {
    const made = pictures.current;
    return () => { for (const url of made) URL.revokeObjectURL(url); made.clear(); };
  }, []);

  const reviewUsed = useRef(false);
  const nextReview = () => {
    const asked = reviewPhotoFor(reviewUsed.current ? null : new URLSearchParams(window.location.search).get("say"));
    reviewUsed.current = true;
    return asked;
  };

  const fail = useCallback((id: string, message: string, again: (() => void) | null) => {
    const problem = { message, again };
    setProblems((all) => ({ ...all, [id]: problem }));
    onProblem(id, problem);
  }, [onProblem]);

  const add = async (id: string, file: Blob): Promise<void> => {
    if (working.current.has(id)) return;
    working.current.add(id);
    setProblems((all) => without(all, id));
    const percent = (value: number) => setBusy((all) => ({ ...all, [id]: { kind: "adding", percent: value } }));
    percent(0);
    try {
      const shrunk = await shrinkPhoto(file);
      // The same file would be refused again, so there is nothing to try again.
      if (!shrunk.ok) { fail(id, shrunk.message, null); return; }
      const url = URL.createObjectURL(shrunk.blob);
      pictures.current.add(url);
      const local: M4Photo = { large: url, small: url, width: shrunk.width, height: shrunk.height };
      setArriving((all) => ({ ...all, [id]: local }));
      let answer: PhotoUploadResponse;
      if (review) {
        const asked = nextReview();
        for (let step = 1; step <= 8; step += 1) {
          await wait(asked.slow ? 750 : 70);
          percent(step * 12);
        }
        answer = asked.fails
          ? { ok: false, code: "review", message: asked.fails }
          : { ok: true, photo: { id: `review-${id}`, width: shrunk.width, height: shrunk.height, version: "" } };
      } else {
        const form = new FormData();
        form.set("workspaceSlug", workspaceSlug);
        form.set("projectSlug", planSlug);
        form.set("nodeId", id);
        form.set("photo", shrunk.blob, "photo.jpg");
        answer = await send(form, percent);
      }
      if (!answer.ok) { fail(id, answer.message, answer.message === PHOTO_NOT_SAVED || answer.message === PHOTO_BUSY ? () => void add(id, file) : null); return; }
      const { photo } = answer;
      // The picture already on screen stays, so nothing flashes as it lands.
      setChanged((all) => ({ ...all, [id]: { ...local, id: photo.id } }));
    } finally {
      working.current.delete(id);
      setArriving((all) => without(all, id));
      setBusy((all) => without(all, id));
    }
  };

  const byDate = useMemo(() => {
    const now: Record<string, M4OwnerPhoto> = { ...plan.byDate };
    for (const [id, photo] of Object.entries(changed)) {
      if (photo) now[id] = photo;
      else delete now[id];
    }
    return now;
  }, [changed, plan.byDate]);

  const remove = async (id: string): Promise<boolean> => {
    const photo = byDate[id];
    if (!photo || working.current.has(id)) return false;
    working.current.add(id);
    setProblems((all) => without(all, id));
    setBusy((all) => ({ ...all, [id]: { kind: "removing" } }));
    try {
      let answer: PhotoRemoveResponse;
      if (review) {
        const asked = nextReview();
        await wait(asked.slow ? 4_000 : 250);
        answer = asked.fails ? { ok: false, code: "review", message: PHOTO_COPY.notRemoved } : { ok: true };
      } else answer = await requestRemoval(photo.id);
      if (!answer.ok) { fail(id, answer.message, null); return false; }
      setChanged((all) => ({ ...all, [id]: null }));
      return true;
    } finally {
      working.current.delete(id);
      setBusy((all) => without(all, id));
    }
  };

  /** Every picture to draw, the one on its way included. */
  const shown = useMemo<Readonly<Record<string, M4Photo>>>(() => ({ ...byDate, ...arriving }), [arriving, byDate]);

  return {
    shown,
    of: (id: string) => ({
      value: shown[id] ?? null,
      saved: Boolean(byDate[id]) && !arriving[id],
      busy: busy[id] ?? null,
      problem: problems[id] ?? null,
      canAdd: plan.canAdd,
      canRemove: plan.canRemove,
      add: (file: Blob) => void add(id, file),
      remove: () => remove(id),
    }),
  };
}

export type DatePhoto = ReturnType<ReturnType<typeof useDatePhotos>["of"]>;
