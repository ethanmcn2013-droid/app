import { useSyncExternalStore } from "react";

/** `gone` runs once, when the message leaves the screen for any reason. */
export type Toast = { id: number; text: string; undo?: () => void; gone?: () => void };
let toast: Toast | null = null;
let timer = 0;
let count = 0;
const subs = new Set<() => void>();
const hear = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
const now = () => toast;
export const useToast = () => useSyncExternalStore(hear, now);

function swap(next: Toast | null) {
  const gone = toast?.gone;
  toast = next;
  subs.forEach((f) => f());
  gone?.();
}
export function say(text: string, undo?: () => void, gone?: () => void) {
  clearTimeout(timer);
  timer = window.setTimeout(hush, 6500);
  swap({ id: ++count, text, undo, gone });
}
export function hush() {
  clearTimeout(timer);
  if (toast) swap(null);
}
/** What was done has been sent, so it can no longer be taken back from here. */
export function pastUndo() {
  if (!toast?.undo) return;
  toast = { id: toast.id, text: toast.text };
  subs.forEach((f) => f());
}
