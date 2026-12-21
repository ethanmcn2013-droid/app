/**
 * Personality preference shape and defaults, stored per user in the meta KV
 * table under `personality:<userId>`.
 *
 * Inbox was retired on 21 December 2026, and with it the greeting, the tips
 * and the settings that switched them. The stored values are kept: they are
 * the user's own data, and `src/server/milestones.ts` still reads
 * `celebrations` before it records a milestone notification.
 */

export type PersonalityPrefs = {
  /** Retired with Inbox. Kept so stored values still parse. */
  greeting: boolean;
  /** Retired with Inbox. Kept so stored values still parse. */
  tips: boolean;
  /** Show a milestone notification at 100 / 250 / 500 / 1000 completions. */
  celebrations: boolean;
};

export const PERSONALITY_DEFAULTS: PersonalityPrefs = {
  greeting: true,
  tips: true,
  celebrations: true,
};

export const PERSONALITY_KEYS: Array<keyof PersonalityPrefs> = [
  "greeting",
  "tips",
  "celebrations",
];
