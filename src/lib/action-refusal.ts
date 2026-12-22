/** A "no" with a sentence written for the person who asked. Safe to show as it is. */
export class ActionRefusal extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ActionRefusal";
  }
}

export type Answered<T extends { ok: true }> = T | Readonly<{ ok: false; message: string }>;

/** For a fault rather than a refusal: its own text is never shown. */
export const ACTION_FAULT = "Something went wrong on our side. Try again.";
