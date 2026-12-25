"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { APP_THEME_CONFIGURATION, applyAppThemeChoice, installAppTheme } from "@/lib/app-theme-bootstrap";
import { resolveThemeChoice, type ThemeChoice } from "@/lib/theme-mode";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/**
 * Without a script it keeps the runtime the document's head installed, or
 * installs it where the app was reached by a client navigation: that never
 * inserts a raw script, its layout effect does the same directly. The script
 * is the account's choice, which the parser executes when it streams in.
 */
export function ThemeBootstrap({ script, mode }: { script?: string; mode?: ThemeChoice }) {
  const client = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  useLayoutEffect(() => {
    const release = installAppTheme(window, APP_THEME_CONFIGURATION, resolveThemeChoice).retain();
    if (mode !== undefined) applyAppThemeChoice(window, mode, APP_THEME_CONFIGURATION);
    return release;
  }, [mode]);
  return client || !script ? null : <script dangerouslySetInnerHTML={{ __html: script }} />;
}
