"use client";

import { useToolKeys } from "./shown-page";
import styles from "./tools.module.css";

const DIGITS: Readonly<Record<string, 1 | 2 | 3 | 4>> = { "wedding-guests": 1, "wedding-money": 2, "wedding-seating": 3, "wedding-run": 4 };

/**
 * What a row of the sidebar has to know about the key that leads to its tool,
 * or null while there is none: on every other row, and while the tools aren't
 * up. `mark` is drawn beside the name once somebody uses the keyboard.
 */
export function useToolKey(): (row: string) => { shortcut: string; mark: React.ReactNode } | null {
  const keys = useToolKeys();
  return (row) => {
    const digit = DIGITS[row];
    if (!digit || keys === "off") return null;
    const shown = keys === "shown" && `${/^(Mac|iP)/.test(navigator.platform) ? "⌥" : "Alt "}${digit}`;
    return { shortcut: `Alt+${digit}`, mark: shown ? <span className={styles.key} aria-hidden="true">{shown}</span> : null };
  };
}
