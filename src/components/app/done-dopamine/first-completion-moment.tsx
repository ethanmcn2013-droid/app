"use client";

import { useEffect } from "react";
import { useToast } from "@/components/primitives/toast";

/**
 * FirstCompletionMoment, the once-ever line the first time a task is ever
 * finished: "First one done." It used to be its own pill at the bottom centre
 * of the screen, where it sat on the "In development" pill and showed beside
 * the toast stack as a second system. It now speaks through the one toast
 * system (primitives/toast.tsx) as a done toast, so it stacks, holds, pauses
 * and clears the pill like every other confirmation.
 *
 * Decoupled by a window event so any completion path can trigger it while the
 * listener mounts once at the app-layout level.
 *
 * Operator switch: NEXT_PUBLIC_TASKS_FIRST_COMPLETION=off.
 * Reviewable on a seeded demo via any /app route + ?firstcompletion=preview.
 */

const STORAGE_KEY = "signal-tasks.first-completion-seen";
const STORAGE_KEY_OLD = "tasks-first-completion-seen";
const EVENT = "tasks:first-completion";

export const FIRST_COMPLETION_ENABLED =
  process.env.NEXT_PUBLIC_TASKS_FIRST_COMPLETION !== "off";

/**
 * Fire the moment if it has never fired. Once-ever via localStorage; safe to
 * call on every completion. No-op when disabled or storage is unavailable.
 */
export function maybeFireFirstCompletion(): void {
  if (!FIRST_COMPLETION_ENABLED || typeof window === "undefined") return;
  try {
    // Migration: old key present → treat as seen, write new key, remove old.
    if (window.localStorage.getItem(STORAGE_KEY_OLD) === "1") {
      window.localStorage.setItem(STORAGE_KEY, "1");
      window.localStorage.removeItem(STORAGE_KEY_OLD);
      return;
    }
    if (window.localStorage.getItem(STORAGE_KEY) === "1") return;
    window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    return;
  }
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function FirstCompletionMoment() {
  const { toast } = useToast();

  useEffect(() => {
    const onFire = () => toast("First one done.", { kind: "done", key: "first-completion" });
    window.addEventListener(EVENT, onFire);
    const params = new URLSearchParams(window.location.search);
    const previewTimer =
      params.get("firstcompletion") === "preview"
        ? window.setTimeout(onFire, 0)
        : undefined;
    return () => {
      window.removeEventListener(EVENT, onFire);
      if (previewTimer) window.clearTimeout(previewTimer);
    };
  }, [toast]);

  return null;
}
