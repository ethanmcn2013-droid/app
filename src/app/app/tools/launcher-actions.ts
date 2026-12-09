"use server";


/**
 * Whether the Apps launcher may list Messages for this viewer.
 *
 * The same fail-closed rule the tools pages use: demo and review answer true
 * without reading the conversation service; otherwise the viewer is
 * authenticated and the internal switch and read availability both pass.
 * Returns a boolean only, never who the viewer is.
 */
export async function launcherMessagesEnabled(): Promise<boolean> {
  // Chat was removed on 9 December 2026.
  return false;
}
