/**
 * "What should we call your wedding?": what the answer starts as, and what one
 * press of the button does with it. Shared by the gift card and sign-up.
 */

/** "Aoife & ", so the other name is all that's left to type. */
export function startingName(firstName: string | null): string {
  return firstName ? `${firstName} & ` : "";
}

/** The name to save, or null when the field is blank or just as it started. */
export function answeredName(typed: string, firstName: string | null): string | null {
  const answer = typed.trim();
  return answer && answer !== startingName(firstName).trim() ? answer : null;
}

/**
 * Save what was typed, then open the wedding. With nothing to save it just
 * opens. A save that fails opens nothing, so what was typed stays where it is.
 */
export async function saveThenOpen({ typed, firstName, save, open, failed }: {
  typed: string;
  firstName: string | null;
  save: (name: string) => Promise<{ name: string }>;
  open: (name: string | null) => void;
  failed: () => void;
}): Promise<void> {
  const answer = answeredName(typed, firstName);
  let name: string | null = null;
  if (answer) {
    try {
      ({ name } = await save(answer));
    } catch {
      return failed();
    }
  }
  open(name);
}
