"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { useRouter } from "next/navigation";
import { SETTINGS_APP_PATH } from "@/lib/product-urls";
import { splitWeddingPath } from "@/lib/projects/wedding-address";
import styles from "./settings-overlay.module.css";
import { SettingsOverlayDrafts, type SettingsFieldValue } from "./settings-overlay-drafts";

const UNSAVED_MESSAGE =
  "You have a draft in Settings. Leave and discard your unsaved changes?";

type SettingsField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isSettingsField(target: EventTarget | null): target is SettingsField {
  // A control that saves as it changes never holds a draft to lose.
  if (target instanceof HTMLElement && target.hasAttribute("data-saves-itself")) return false;
  if (target instanceof HTMLInputElement) {
    return !["button", "submit", "reset", "file", "hidden"].includes(target.type);
  }
  return target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement;
}

function readFieldValue(field: SettingsField): SettingsFieldValue {
  if (field instanceof HTMLInputElement && ["checkbox", "radio"].includes(field.type)) {
    return field.checked;
  }
  return field.value;
}

/** A link to a wedding's Settings. A bare `/settings` is the person's own account. */
function opensSettings(link: HTMLAnchorElement): boolean {
  // One within the page has the page's own address, and by now that is Settings.
  if (link.getAttribute("href")?.startsWith("#")) return false;
  const { wedding, page } = splitWeddingPath(link.pathname);
  return wedding !== null && page === SETTINGS_APP_PATH;
}

export function SettingsOverlay({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const draftTrackerRef = useRef(new SettingsOverlayDrafts());
  const anonymousFieldKeysRef = useRef(new WeakMap<SettingsField, string>());
  const nextAnonymousFieldIdRef = useRef(0);
  const [hasDraft, setHasDraft] = useState(false);

  const fieldKey = useCallback((field: SettingsField) => {
    const tag = field.tagName.toLowerCase();
    if (field.id) return `${tag}:id:${field.id}`;
    if (field.name) {
      const form = field.form;
      const owner = form?.id || form?.getAttribute("name") || "settings";
      const groupValue = field instanceof HTMLInputElement && ["checkbox", "radio"].includes(field.type)
        ? `:${field.value}`
        : "";
      return `${tag}:name:${owner}:${field.name}${groupValue}`;
    }
    let key = anonymousFieldKeysRef.current.get(field);
    if (!key) {
      key = `anonymous:${nextAnonymousFieldIdRef.current++}`;
      anonymousFieldKeysRef.current.set(field, key);
    }
    return key;
  }, []);

  const captureBaseline = useCallback((field: SettingsField) => {
    draftTrackerRef.current.captureBaseline(fieldKey(field), readFieldValue(field));
  }, [fieldKey]);

  const setFieldDirty = useCallback((field: SettingsField) => {
    const dirty = draftTrackerRef.current.update(fieldKey(field), readFieldValue(field));
    setHasDraft(dirty);
  }, [fieldKey]);

  const dismiss = useCallback(() => {
    if (draftTrackerRef.current.hasDraft && !window.confirm(UNSAVED_MESSAGE)) return;
    router.back();
  }, [router]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const activeElement = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const activeLink = activeElement?.closest<HTMLAnchorElement>("a[href]");
    const settingsLink = activeLink && opensSettings(activeLink)
      ? activeLink
      // Not the other weddings in the closed switcher: by now they lead to their own Settings.
      : [...document.querySelectorAll<HTMLAnchorElement>("a[href]")].find((link) => opensSettings(link) && link.getClientRects().length > 0) ?? null;
    // The wedding tools and a wedding's Home have a page of their own inside, and
    // know what in it had the keyboard.
    const inTools = activeElement?.matches("[data-wedding-tools], [data-home-picture]");
    previousFocusRef.current = inTools ? activeElement : settingsLink ?? activeElement;

    // Capture the rendered controls before a mouse or keyboard action can
    // change them. Later tabs and async sections capture on focus instead.
    for (const field of dialog.querySelectorAll("input, select, textarea")) {
      if (isSettingsField(field)) captureBaseline(field);
    }
    dialog.showModal();

    return () => {
      if (dialog.open) dialog.close();
      const previousFocus = previousFocusRef.current;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [captureBaseline]);

  function onCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    dismiss();
  }

  function onBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) dismiss();
  }

  function onInput(event: FormEvent<HTMLDialogElement>) {
    if (isSettingsField(event.target)) setFieldDirty(event.target);
  }

  function onBeforeInput(event: FormEvent<HTMLDialogElement>) {
    if (isSettingsField(event.target)) captureBaseline(event.target);
  }

  function onChange(event: FormEvent<HTMLDialogElement>) {
    if (isSettingsField(event.target)) setFieldDirty(event.target);
  }

  function onFocusCapture(event: FocusEvent<HTMLDialogElement>) {
    if (isSettingsField(event.target)) captureBaseline(event.target);
  }

  // A field that saves when you leave it holds a draft only while you are in it.
  function onBlurCapture(event: FocusEvent<HTMLDialogElement>) {
    if (!isSettingsField(event.target) || !event.target.hasAttribute("data-saves-on-leave")) return;
    setHasDraft(draftTrackerRef.current.settle(fieldKey(event.target), readFieldValue(event.target)));
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label="Settings"
      className={styles.dialog}
      onCancel={onCancel}
      onClick={onBackdropClick}
      onInput={onInput}
      onBeforeInput={onBeforeInput}
      onChange={onChange}
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
      data-has-draft={hasDraft ? "true" : undefined}
    >
      <section className={styles.surface}>
        <button
          type="button"
          className={styles.close}
          aria-label="Close Settings"
          onClick={dismiss}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <path d="m5 5 10 10M15 5 5 15" />
          </svg>
        </button>
        <div className={styles.content}>{children}</div>
      </section>
    </dialog>
  );
}
