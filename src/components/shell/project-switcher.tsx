"use client";

/**
 * The open project's name at the top of the sidebar, and the list behind it
 * (23 Dec 2026). A plain disclosure: a button that says which project every
 * row below opens on, and the rows the sidebar used to list under Projects.
 *
 * The rows are the sidebar's own and stay mounted while the list is closed,
 * because each one owns its menu and its rename, colour and delete dialogs.
 */

import { useEffect, useId, useRef } from "react";
import { useShell } from "./app-shell";
import { ShellIcon } from "./shell-icons";
import styles from "./project-switcher.module.css";

/** A row's own menu and dialogs open outside the list. */
const ROW_LAYER = '[data-radix-menu-content], [role="dialog"][aria-modal="true"]';
const rowLayerOpen = () => document.querySelector(ROW_LAYER) !== null;

export function ProjectSwitcher({
  label,
  color,
  opening,
  open,
  onOpenChange,
  children,
}: {
  /** What the button reads. Null holds its place while the page has not said. */
  label: string | null;
  /** The named project's own colour. */
  color: string | null;
  /** "Opening X…" while a switch is on its way, for screen readers. */
  opening: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { collapsed } = useShell();

  // One layer at a time: while a row's menu or dialog is open, a press outside
  // it and Escape belong to that. Escape stops here, so it closes this list
  // and not the phone drawer around it.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node) && !rowLayerOpen()) onOpenChange(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || rowLayerOpen()) return;
      event.stopPropagation();
      onOpenChange(false);
      triggerRef.current?.focus();
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open, onOpenChange]);

  return (
    <div
      ref={wrapRef}
      className={styles.switcher}
      data-sidebar-switcher=""
      onBlur={(event) => {
        // The list covers the rows under it, so it closes when focus moves on.
        const next = event.relatedTarget as Element | null;
        if (open && next && !wrapRef.current?.contains(next) && !next.closest(ROW_LAYER)) onOpenChange(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label ? `${label}, switch project` : "Switch project"}
        title={collapsed ? label ?? "Switch project" : undefined}
        data-opening={opening ? "" : undefined}
        onClick={() => onOpenChange(!open)}
      >
        <span className={styles.mark} aria-hidden="true">
          <span className={styles.markCore} style={color ? { backgroundColor: color } : undefined} />
        </span>
        {label ? <span className={styles.name}>{label}</span> : <span className={styles.bone} aria-hidden="true" />}
        <ShellIcon.chevronDown size={12} className={styles.chevron} />
      </button>
      <span className="sr-only" role="status">{opening}</span>
      <div id={panelId} className={styles.panel} role="group" aria-label="Projects" hidden={!open}>
        {children}
      </div>
    </div>
  );
}
