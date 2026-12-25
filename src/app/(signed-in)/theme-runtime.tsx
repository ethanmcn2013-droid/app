import "server-only";

import { Suspense } from "react";
import { isDemoMode } from "@/lib/access-mode";
import { resolveThemeChoice } from "@/lib/theme-mode";
import { appThemeChoiceScript } from "@/lib/app-theme-bootstrap";
import { ThemeBootstrap } from "./theme-bootstrap";
import { getCurrentUserOrNull } from "@/server/auth";
import { getUserPreferences } from "@/server/db/preferences";

/**
 * App-only theme bootstrap: Dark by default, Light only by explicit choice.
 * A script in the document's head resolves this browser's choice before the
 * body begins (src/app/layout.tsx); the account preference streams behind
 * Suspense and corrects a stale/shared browser.
 *
 * Both SSR strings and client entry use src/lib/app-theme-bootstrap.ts. The
 * client boundary preserves the parser's script in initial HTML but never
 * inserts raw scripts during navigation. Its layout effect installs the same
 * runtime before client paint, without evaluation or a relaxed content policy.
 *
 * The runtime owns one theme event listener and one leading browser-bar meta.
 * Repeated entry/hydration shares that runtime; the last app owner removes its
 * listener, pending transition and document attributes when leaving the app.
 */
async function ChosenMode() {
  if (isDemoMode()) return null;
  let stored: string | null = null;
  try {
    const userId = await getCurrentUserOrNull();
    if (!userId) return null;
    stored = (await getUserPreferences(userId)).themeMode;
  } catch {
    // A preference read never prevents the app from opening.
    return null;
  }
  const mode = resolveThemeChoice(stored);
  return <ThemeBootstrap script={appThemeChoiceScript(mode)} mode={mode} />;
}

export function ThemeRuntime() {
  return <><ThemeBootstrap /><Suspense fallback={null}><ChosenMode /></Suspense></>;
}
