"use client";

import type { AudienceActionState } from "@/modules/timeline/server/actions/audience-timeline";
import styles from "./share-controls.module.css";

/** The field, button and message the Page details forms share. */
export const fieldClass =
  `${styles.focusable} ${styles.field} min-h-[40px] w-full`;
export const quietButton =
  `${styles.focusable} ${styles.quiet} min-h-[40px] disabled:cursor-wait disabled:opacity-60`;

export function ActionNotice({ state }: { state: AudienceActionState }) {
  if (state.status === "idle") return null;
  return (
    <p
      role="status"
      className="mt-3 text-sm leading-6"
      style={{ color: state.status === "error" ? "var(--v3-danger-text)" : "var(--v3-text-2)" }}
    >
      {state.message}
    </p>
  );
}
