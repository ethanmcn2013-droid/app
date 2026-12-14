"use client";

/**
 * "Add a date": the same card, empty. A name, a day, who sees it, one button.
 * A new date starts just for the owner; showing it to guests is their choice.
 */

import { useEffect, useId, useRef } from "react";
import type { DateCard } from "@/modules/timeline/app/plan/[projectSlug]/_components/use-date-card";
import { CARD_COPY, NEW_DATE_NAME_MAX } from "./m4-date-card-model";
import { CardShell, DateField, DaysAway, WhoSeesIt } from "./m4-date-card";
import { exampleDate, readTypedDate } from "./m4-first-date-model";
import { fDMY, parseDay } from "./m4-model";
import m4 from "./m4.module.css";
import styles from "./m4-date-card.module.css";

export function M4AddDate({ card }: { card: DateCard }) {
  const { add, today, shared } = card;
  const { value, saving, problem } = add;
  const id = useId();
  const formId = `${id}-form`;
  const date = readTypedDate(value.date, today);
  const nameless = problem?.field === "name";
  // Pressed too soon: the keyboard goes to the field that needs something.
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (problem?.field) formRef.current?.querySelector<HTMLElement>("[aria-invalid]")?.focus();
  }, [problem]);
  return (
    <CardShell
      name={CARD_COPY.add}
      head={<span className={styles.title}><span>{CARD_COPY.add}</span>{date ? <DaysAway date={date} today={today} /> : null}</span>}
      mark="add"
      onClose={card.close}
      said={card.said}
      focusField
      foot={
        <button type="submit" form={formId} className={`${m4.btnSolid} ${styles.wide}`} aria-busy={saving || undefined} aria-disabled={saving || undefined}>
          {saving ? CARD_COPY.adding : CARD_COPY.add}
        </button>
      }
    >
      <form ref={formRef} id={formId} noValidate className={styles.form} onSubmit={(event) => { event.preventDefault(); add.submit(); }}>
        <div className={styles.row}>
          <div className={styles.labelLine}><label htmlFor={`${id}-name`}>{CARD_COPY.name}</label></div>
          <div className={`${m4.field} ${styles.field} ${nameless ? styles.fieldBad : ""}`}>
            <input
              id={`${id}-name`}
              data-card-first=""
              type="text"
              autoComplete="off"
              enterKeyHint="go"
              maxLength={NEW_DATE_NAME_MAX}
              placeholder="Cake tasting"
              value={value.name}
              aria-invalid={nameless || undefined}
              aria-describedby={nameless ? `${id}-name-error` : undefined}
              onChange={(event) => add.set({ name: event.target.value })}
            />
          </div>
          {nameless ? <p id={`${id}-name-error`} role="alert" className={styles.error}>{problem.message}</p> : null}
        </div>
        <DateField
          value={value.date}
          date={date}
          placeholder={exampleDate(today)}
          error={problem?.field === "date" ? problem.message : null}
          onText={(text) => add.set({ date: text })}
          onPick={(iso) => add.set({ date: fDMY(parseDay(iso)) })}
        />
        <WhoSeesIt visible={value.visible} shared={shared} onChange={(visible) => add.set({ visible })} />
        {problem && !problem.field ? <p role="alert" className={styles.problem}>{problem.message}{problem.retry && !/try again/i.test(problem.message) ? ` ${CARD_COPY.tryAgain}.` : ""}</p> : null}
      </form>
    </CardShell>
  );
}
