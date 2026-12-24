"use client";

/**
 * The photos on the owner's dates: which there are and in what order, one
 * being added with how far it has got, one being deleted, and one set being
 * put in a new order. A new photo is on the page as soon as it is chosen, at
 * the end of its date's set; if it does not save, only that photo leaves. A
 * move shows at once and goes back if it does not save.
 *
 * Kept beside the plan, not in the card, so a photo carries on after the card
 * is closed. One thing happens to a date at a time.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PHOTO_COPY, reviewPhotoFor, type M4OwnerPhoto, type M4Photo } from "@/modules/timeline/components/m4/m4-photo-model";
import {
  MAX_PHOTOS_PER_DATE,
  OWNER_PHOTOS_ENDPOINT,
  PHOTO_BUSY,
  PHOTO_NOT_MOVED,
  PHOTO_NOT_SAVED,
  type PhotoOrderResponse,
  type PhotoRemoveResponse,
  type PhotoUploadResponse,
} from "@/modules/timeline/lib/date-photo";
import { shrinkPhoto } from "@/modules/timeline/lib/shrink-photo";

/** What the page hands over, read on the server. */
export type PhotoPlan = Readonly<{
  /** Each date's photos in order, cover first. */
  byDate: Readonly<Record<string, readonly M4OwnerPhoto[]>>;
  /** False before the photo tables exist, without storage, and where nothing may change: there is then no button. */
  canAdd: boolean;
  /** Taking a photo down stays possible on an archived plan. */
  canRemove: boolean;
  /** How many photos a date may hold: three, or one before the database knows sets. Left out, three. */
  perDate?: number;
}>;

export type PhotoBusy = Readonly<{ kind: "adding"; /** 0 to 100. */ percent: number } | { kind: "removing" } | { kind: "moving" }>;
export type PhotoProblem = Readonly<{ message: string; again: (() => void) | null }>;

/** One photo in a date's strip. */
export type StripPhoto = M4Photo & Readonly<{
  /** Stable React key; the row id once saved. */
  key: string;
  /** Null while it is still arriving. */
  id: string | null;
  state: "saved" | "arriving" | "removing";
}>;

/** What changed here, over what the page came with, in the order it happened. */
export type Change =
  | Readonly<{ kind: "added"; photo: M4OwnerPhoto }>
  | Readonly<{ kind: "replaced"; id: string; photo: M4OwnerPhoto }>
  | Readonly<{ kind: "removed"; id: string }>
  | Readonly<{ kind: "ordered"; ids: readonly string[] }>;

const NO_PHOTOS: PhotoPlan = { byDate: {}, canAdd: false, canRemove: false };
const NONE: readonly M4OwnerPhoto[] = [];
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** The list with one item moved one place earlier (-1) or later (1). Past either end, the same list. */
export function reorder<T>(list: readonly T[], index: number, by: -1 | 1): readonly T[] {
  const to = index + by;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** The page's photos for one date with what changed here laid over them. */
export function withChanges(server: readonly M4OwnerPhoto[], local: readonly Change[]): readonly M4OwnerPhoto[] {
  let now = server;
  for (const change of local) {
    if (change.kind === "added") {
      if (!now.some((photo) => photo.id === change.photo.id)) now = [...now, change.photo];
    } else if (change.kind === "replaced") {
      now = now.map((photo) => (photo.id === change.id ? change.photo : photo));
    } else if (change.kind === "removed") {
      now = now.filter((photo) => photo.id !== change.id);
    } else {
      // Any photo the order does not name keeps its place after the ones it does.
      const at = (photo: M4OwnerPhoto) => { const index = change.ids.indexOf(photo.id); return index < 0 ? change.ids.length : index; };
      now = now.map((photo, index) => ({ photo, index })).sort((a, b) => at(a.photo) - at(b.photo) || a.index - b.index).map(({ photo }) => photo);
    }
  }
  return now;
}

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

async function requestOrder(body: Readonly<{ workspaceSlug: string; projectSlug: string; nodeId: string; order: readonly string[] }>): Promise<PhotoOrderResponse> {
  try {
    const response = await fetch(OWNER_PHOTOS_ENDPOINT, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const answer = (await response.json()) as PhotoOrderResponse;
    return answer && typeof answer === "object" && "ok" in answer ? answer : { ok: false, code: "not_moved", message: PHOTO_NOT_MOVED };
  } catch {
    return { ok: false, code: "not_moved", message: PHOTO_NOT_MOVED };
  }
}

function without<T>(all: Readonly<Record<string, T>>, id: string): Readonly<Record<string, T>> {
  if (!(id in all)) return all;
  const next = { ...all };
  delete next[id];
  return next;
}

/** `over`: the photo whose place it takes; null at the end of the set. */
type Arriving = Readonly<{ key: string; photo: M4Photo; over: string | null }>;

export function useDatePhotos({ plan = NO_PHOTOS, workspaceSlug, planSlug, review, onProblem }: {
  plan?: PhotoPlan;
  workspaceSlug: string;
  planSlug: string;
  /** Review mode: everything stays on this screen. */
  review: boolean;
  /** It went wrong with no card open to say so. */
  onProblem: (dateId: string, problem: PhotoProblem) => void;
}) {
  const perDate = Math.max(1, Math.min(MAX_PHOTOS_PER_DATE, plan.perDate ?? MAX_PHOTOS_PER_DATE));
  const [changes, setChanges] = useState<Readonly<Record<string, readonly Change[]>>>({});
  const [arriving, setArriving] = useState<Readonly<Record<string, Arriving>>>({});
  const [leaving, setLeaving] = useState<Readonly<Record<string, string>>>({});
  const [busy, setBusy] = useState<Readonly<Record<string, PhotoBusy>>>({});
  const [problems, setProblems] = useState<Readonly<Record<string, PhotoProblem>>>({});

  const working = useRef(new Set<string>());
  const pictures = useRef(new Set<string>());
  const made = useRef(0);
  useEffect(() => {
    const urls = pictures.current;
    return () => { for (const url of urls) URL.revokeObjectURL(url); urls.clear(); };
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

  const change = (id: string, next: Change) => setChanges((all) => ({ ...all, [id]: [...(all[id] ?? []), next] }));
  /** Take back one thing done to a date, which did not save. */
  const takeBack = (id: string, undone: Change) => setChanges((all) => ({ ...all, [id]: (all[id] ?? []).filter((item) => item !== undone) }));

  const byDate = useMemo(() => {
    const now: Record<string, readonly M4OwnerPhoto[]> = { ...plan.byDate };
    for (const [id, list] of Object.entries(changes)) {
      const set = withChanges(plan.byDate[id] ?? NONE, list);
      if (set.length) now[id] = set;
      else delete now[id];
    }
    return now;
  }, [changes, plan.byDate]);
  // What a request started now must work from, whatever has rendered since.
  const latest = useRef(byDate);
  useEffect(() => { latest.current = byDate; }, [byDate]);

  /** Add a photo to the end of a date's set, or put it in the place of `over`. */
  const add = async (id: string, file: Blob, over: string | null = null): Promise<void> => {
    if (working.current.has(id)) return;
    const had = latest.current[id] ?? NONE;
    if (over === null ? had.length >= perDate : !had.some((photo) => photo.id === over)) return;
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
      made.current += 1;
      const key = `arriving-${made.current}`;
      setArriving((all) => ({ ...all, [id]: { key, photo: local, over } }));
      let answer: PhotoUploadResponse;
      if (review) {
        const asked = nextReview();
        for (let step = 1; step <= 8; step += 1) {
          await wait(asked.slow ? 750 : 70);
          percent(step * 12);
        }
        answer = asked.fails
          ? { ok: false, code: "review", message: asked.fails }
          : { ok: true, photo: { id: `review-${id}-${made.current}`, width: shrunk.width, height: shrunk.height, version: "" } };
      } else {
        const form = new FormData();
        form.set("workspaceSlug", workspaceSlug);
        form.set("projectSlug", planSlug);
        form.set("nodeId", id);
        if (over !== null) form.set("replaces", over);
        form.set("photo", shrunk.blob, "photo.jpg");
        answer = await send(form, percent);
      }
      if (!answer.ok) { fail(id, answer.message, answer.message === PHOTO_NOT_SAVED || answer.message === PHOTO_BUSY ? () => void add(id, file, over) : null); return; }
      // The picture already on screen stays, so nothing flashes as it lands.
      const photo: M4OwnerPhoto = { ...local, id: answer.photo.id };
      const saved: Change = over === null ? { kind: "added", photo } : { kind: "replaced", id: over, photo };
      latest.current = { ...latest.current, [id]: withChanges(latest.current[id] ?? NONE, [saved]) };
      change(id, saved);
    } finally {
      working.current.delete(id);
      setArriving((all) => without(all, id));
      setBusy((all) => without(all, id));
    }
  };

  const remove = async (id: string, key?: string): Promise<boolean> => {
    const set = latest.current[id] ?? NONE;
    const photo = key === undefined ? set[0] : set.find((candidate) => candidate.id === key);
    if (!photo || working.current.has(id)) return false;
    working.current.add(id);
    setProblems((all) => without(all, id));
    setBusy((all) => ({ ...all, [id]: { kind: "removing" } }));
    setLeaving((all) => ({ ...all, [id]: photo.id }));
    try {
      let answer: PhotoRemoveResponse;
      if (review) {
        const asked = nextReview();
        await wait(asked.slow ? 4_000 : 250);
        answer = asked.fails ? { ok: false, code: "review", message: PHOTO_COPY.notRemoved } : { ok: true };
      } else answer = await requestRemoval(photo.id);
      if (!answer.ok) { fail(id, answer.message, null); return false; }
      const gone: Change = { kind: "removed", id: photo.id };
      latest.current = { ...latest.current, [id]: withChanges(latest.current[id] ?? NONE, [gone]) };
      change(id, gone);
      return true;
    } finally {
      working.current.delete(id);
      setLeaving((all) => without(all, id));
      setBusy((all) => without(all, id));
    }
  };

  const move = async (id: string, key: string, by: -1 | 1): Promise<boolean> => {
    const set = latest.current[id] ?? NONE;
    const next = reorder(set, set.findIndex((photo) => photo.id === key), by);
    if (next === set || working.current.has(id)) return false;
    working.current.add(id);
    setProblems((all) => without(all, id));
    setBusy((all) => ({ ...all, [id]: { kind: "moving" } }));
    const ordered: Change = { kind: "ordered", ids: next.map((photo) => photo.id) };
    // On screen at once; it goes back if the server says no.
    latest.current = { ...latest.current, [id]: next };
    change(id, ordered);
    try {
      let answer: PhotoOrderResponse;
      if (review) {
        const asked = nextReview();
        await wait(asked.slow ? 2_000 : 150);
        answer = asked.fails ? { ok: false, code: "review", message: PHOTO_NOT_MOVED } : { ok: true, photos: [] };
      } else {
        answer = await requestOrder({ workspaceSlug, projectSlug: planSlug, nodeId: id, order: ordered.ids });
      }
      if (!answer.ok) {
        latest.current = { ...latest.current, [id]: set };
        takeBack(id, ordered);
        fail(id, PHOTO_NOT_MOVED, () => void move(id, key, by));
        return false;
      }
      return true;
    } finally {
      working.current.delete(id);
      setBusy((all) => without(all, id));
    }
  };

  /** Every date's photos to draw, in order, the one on its way included where it will be. */
  const sets = useMemo<Readonly<Record<string, readonly M4Photo[]>>>(() => {
    const all: Record<string, readonly M4Photo[]> = { ...byDate };
    for (const [id, coming] of Object.entries(arriving)) {
      const saved = byDate[id] ?? NONE;
      all[id] = coming.over === null ? [...saved, coming.photo] : saved.map((photo) => (photo.id === coming.over ? coming.photo : photo));
    }
    return all;
  }, [arriving, byDate]);

  /** Each date's first picture alone, for screens that still draw one per date. */
  const shown = useMemo<Readonly<Record<string, M4Photo>>>(
    () => Object.fromEntries(Object.entries(sets).flatMap(([id, set]) => (set[0] ? [[id, set[0]]] : []))),
    [sets],
  );

  const of = (id: string) => {
    const saved = byDate[id] ?? NONE;
    const coming = arriving[id];
    const going = leaving[id];
    const photos: readonly StripPhoto[] = [
      ...saved.map((photo): StripPhoto => coming && coming.over === photo.id
        ? { ...coming.photo, key: coming.key, id: null, state: "arriving" }
        : { ...photo, key: photo.id, id: photo.id, state: photo.id === going ? "removing" : "saved" }),
      ...(coming && coming.over === null ? [{ ...coming.photo, key: coming.key, id: null, state: "arriving" as const }] : []),
    ];
    const cover: M4Photo | null = photos[0] ?? null;
    const doing = busy[id] ?? null;
    return {
      /** In order, cover first, the one arriving last. */
      photos,
      cover,
      /** How many this date may hold. */
      most: perDate,
      canAdd: plan.canAdd && photos.length < perDate && !doing,
      canReplace: plan.canAdd && saved.length > 0 && !doing,
      canRemove: plan.canRemove,
      canMove: plan.canAdd && saved.length > 1 && !doing,
      busy: doing,
      problem: problems[id] ?? null,
      add: (file: Blob) => void add(id, file),
      /** Put a new picture in the place of one. Left out, the cover's. The old one stays until the new one is saved. */
      replace: (file: Blob, key?: string) => { const over = key ?? saved[0]?.id; if (over) void add(id, file, over); },
      /** Left out, the cover: what a card that shows one photo removes. */
      remove: (key?: string) => remove(id, key),
      move: (key: string, by: -1 | 1) => move(id, key, by),
      /** The first picture, the one on its way included. For screens that draw one photo per date. */
      value: cover,
      /** Whether that picture is one the server has. */
      saved: saved.length > 0 && !coming,
    };
  };

  return { shown, sets, of };
}

export type DatePhoto = ReturnType<ReturnType<typeof useDatePhotos>["of"]>;
