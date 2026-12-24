"use client";

import { useEffect, useId, useRef } from "react";
import { startingName } from "@/lib/wedding/name-answer";

/** What the field is called in its form. */
export const WEDDING_NAME = "wedding-name";

/**
 * The one question nothing used to ask, on the gift card and at the end of
 * sign-up. The form around it reads what was typed when a button is pressed,
 * and nothing here ever changes that text.
 */
export function WeddingNameField({ firstName, failed, focus = false }: {
  /** The person's own first name, when it is known. */
  firstName: string | null;
  /** The last save didn't work. */
  failed: boolean;
  /** Put the cursor after "Aoife & " as the page opens. */
  focus?: boolean;
}) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = field.current;
    if (!focus || !input || document.activeElement === input) return;
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  }, [focus]);

  return (
    <div className="text-left">
      <label htmlFor={id} className="block text-[15px] font-semibold leading-snug text-ink">
        What should we call your wedding?
      </label>
      <input
        ref={field}
        id={id}
        name={WEDDING_NAME}
        type="text"
        defaultValue={startingName(firstName)}
        placeholder="Aoife & Conor"
        maxLength={80}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="go"
        aria-describedby={`${id}-help`}
        aria-invalid={failed || undefined}
        onFocus={(event) => {
          // Tabbing in selects it all, and one letter would then wipe "Aoife & ".
          const input = event.currentTarget;
          requestAnimationFrame(() => {
            const { value, selectionStart, selectionEnd } = input;
            if (value !== startingName(firstName) || selectionStart !== 0 || selectionEnd !== value.length) return;
            input.setSelectionRange(value.length, value.length);
          });
        }}
        className="mt-2 block h-[48px] w-full rounded-xl border border-line bg-white px-[14px] text-[16px] text-ink placeholder:text-ink-quiet"
      />
      <p id={`${id}-help`} className="mt-2 text-[13px] leading-[1.5] text-ink-soft">
        You&rsquo;ll both see this name, and it goes in your links. You can change it any time.
      </p>
      {failed ? (
        <p role="alert" className="mt-2 text-[13px] font-medium leading-[1.5] text-[color:var(--v3-danger-text)]">
          That didn&rsquo;t save. Try again, or open your wedding and name it later.
        </p>
      ) : null}
    </div>
  );
}
