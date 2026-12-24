"use client";

/**
 * What the page holds, whichever way it is drawn: owner or guest, the preview
 * and the way back, what may be opened, and what is open over it.
 */

import { useMemo, useRef, useState } from "react";
import { buildM4Model } from "./m4-model";
import type { M4TimelineProps } from "./m4-parts";
import { viewerPhotos } from "./m4-photo-viewer";
import type { OpenDate } from "./m4-rail";

const NO_IDS: ReadonlySet<string> = new Set();

export function useM4Page({ dto, options, startInPreview, privatePreview, firstDate, heroAction, suggestions, arrival, saidHere, fresh, onOpenDate, openDateId = null, privateIds = NO_IDS, onAddDate, offTheLine, guestDto }: M4TimelineProps) {
  const ownerProp = options.viewer === "owner";
  const [preview, setPreview] = useState(Boolean(startInPreview));
  const [allOpen, setAllOpen] = useState(false);
  const [live, setLive] = useState("");
  const previewButtonRef = useRef<HTMLButtonElement>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const viewer = ownerProp && !preview ? "owner" : "guest";
  const shown = ownerProp && viewer === "guest" ? (guestDto ?? dto) : dto;
  const model = useMemo(() => {
    const built = buildM4Model(shown, { ...options, viewer });
    // A private preview adds nothing to anyone's calendar: it is not published.
    return privatePreview ? { ...built, calendar: null } : built;
  }, [shown, options, viewer, privatePreview]);
  const announce = (msg: string) => setLive((prev) => (prev === msg ? `${msg} ` : msg));
  const isOwner = viewer === "owner";
  // Owner only. Preview as a guest shows none of it, and nothing arrives for guests.
  const first = isOwner && model.empty ? firstDate : undefined;
  const action = isOwner && model.empty ? heroAction : undefined;
  const more = isOwner ? suggestions : undefined;
  const arrive = isOwner && Boolean(arrival);
  // Keys are not motion, so they hold through the guest preview and nothing remounts on the way back.
  const keyed = Boolean(saidHere);
  const freshKeys = isOwner ? fresh : undefined;
  // A guest opens a photo where the owner opens the date.
  const [photoId, setPhotoId] = useState<string | null>(null);
  const photos = useMemo(() => (isOwner ? [] : viewerPhotos(model.marks)), [isOwner, model.marks]);
  const hasPhotos = photos.length > 0;
  const dates = useMemo<OpenDate | undefined>(
    () => (isOwner
      ? onOpenDate ? { open: onOpenDate, openId: openDateId, privateIds } : undefined
      : hasPhotos ? { open: setPhotoId, openId: photoId, privateIds: NO_IDS, photosOnly: true } : undefined),
    [hasPhotos, isOwner, onOpenDate, openDateId, photoId, privateIds],
  );
  // While the question leads, it is the one thing to do.
  const addDate = isOwner && !first ? onAddDate : null;
  const off = isOwner ? offTheLine : undefined;
  const seeAll = () => setAllOpen(true);

  const startPreview = () => {
    setPreview(true);
    announce("Previewing the page as a guest sees it.");
    requestAnimationFrame(() => backButtonRef.current?.focus());
  };
  const endPreview = () => {
    setPreview(false);
    announce("Back to your view.");
    requestAnimationFrame(() => previewButtonRef.current?.focus());
  };

  return { ownerProp, preview, allOpen, setAllOpen, live, previewButtonRef, backButtonRef, viewer, shown, model, announce, isOwner, first, action, more, arrive, keyed, freshKeys, photoId, setPhotoId, photos, dates, addDate, off, seeAll, startPreview, endPreview };
}
