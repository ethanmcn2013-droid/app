"use client";

/**
 * Add time, place or a note: the three optional details Master 4 shows for a
 * milestone, and the "For you" switch beside them. Collapsed until asked for,
 * open when one is already set. Each field saves on its own when it loses
 * focus (or on Enter), the switch when it is flipped, with the same
 * Saving / Saved / Couldn't save line as the rest of the panel.
 *
 * All three are guest-visible once the plan is published, and the copy says
 * so: Master 4 shows the note to guests under the milestone ("For you").
 */

import { useId, useState } from "react";
import { MASTER3_ITEM_NOTE_MAX, MASTER3_ITEM_PLACE_MAX } from "@/modules/timeline/lib/master3-presentation";
import { ChevronDown } from "@/components/app/portfolio/timeline-ui";
import type { FieldStatus } from "./use-milestone-edits";
import type { DetailField, MilestoneDetails } from "./use-milestone-details";
import styles from "./plan.module.css";

function Status({ status }: { status: FieldStatus | undefined }) {
  if (!status) return null;
  if (status.kind === "saving") return <span className={styles.fieldSaving}>Saving…</span>;
  if (status.kind === "saved")
    return (
      <span key={status.at} className={styles.fieldSaved}>
        <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Saved
      </span>
    );
  return null;
}

function FieldError({ status }: { status: FieldStatus | undefined }) {
  if (status?.kind !== "error") return null;
  return (
    <p className={styles.fieldError} role="alert">
      <span>Could not save. {status.message}</span>
      {status.retry ? (
        <button type="button" className={styles.textButton} onClick={status.retry}>
          Try again
        </button>
      ) : null}
    </p>
  );
}

/** "2pm · The Orchard" for the closed summary. */
function summaryOf(details: MilestoneDetails): string | null {
  const time = details.time
    ? (() => {
        const [h, m] = details.time.split(":").map(Number);
        return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h >= 12 ? "pm" : "am"}`;
      })()
    : null;
  return [details.forYou ? "For you" : null, time, details.place, details.note ? "Note for guests" : null].filter(Boolean).join(" · ") || null;
}

export function MilestoneDetailsFields({
  title,
  details,
  status,
  canEdit,
  isFinal,
  onSave,
}: {
  title: string;
  details: MilestoneDetails;
  status: Partial<Record<DetailField, FieldStatus>>;
  canEdit: boolean;
  /** The milestone the plan builds to: its time and place lead the day panel. */
  isFinal: boolean;
  onSave: (field: DetailField, value: string | boolean) => void;
}) {
  const id = useId();
  const any = Boolean(details.time || details.place || details.note || details.forYou);
  const [open, setOpen] = useState(any);
  const [draft, setDraft] = useState(details);
  // Follow the saved values when they change underneath (a rollback, a save
  // confirmed by the server) instead of showing a stale draft.
  const [seen, setSeen] = useState(details);
  if (seen !== details) {
    setSeen(details);
    setDraft(details);
  }

  if (!canEdit) {
    if (!any) return null;
    return (
      <div className={styles.fieldGroup}>
        <span className={styles.fieldLabel}>Time, place and note</span>
        <p className={styles.fieldValue}>{summaryOf(details)}</p>
        {details.note ? <p className={styles.fieldHelp}>{details.note}</p> : null}
      </div>
    );
  }

  type TextField = Exclude<DetailField, "forYou">;
  const commit = (field: TextField) => {
    const value = draft[field] ?? "";
    if ((details[field] ?? "") !== value.trim()) onSave(field, value);
  };
  const set = (field: TextField, value: string) => setDraft((d) => ({ ...d, [field]: value }));
  const enterSaves = (field: TextField) => (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit(field);
    }
    if (event.key === "Escape" && (draft[field] ?? "") !== (details[field] ?? "")) {
      event.preventDefault();
      event.stopPropagation();
      set(field, details[field] ?? "");
    }
  };

  return (
    <div className={styles.fieldGroup}>
      <button
        type="button"
        className={styles.detailsToggle}
        aria-expanded={open}
        aria-controls={`${id}-details`}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{any ? "Time, place and note" : "Add time, place or a note"}</span>
        {!open && any ? <span className={styles.detailsSummary}>{summaryOf(details)}</span> : null}
        <ChevronDown size={13} className={styles.detailsChevron} />
      </button>
      <div id={`${id}-details`} className={styles.detailsBody} hidden={!open}>
        <div className={styles.fieldGroup}>
          <label htmlFor={`${id}-time`} className={styles.fieldLabel}>
            Time
            <Status status={status.time} />
          </label>
          <input
            id={`${id}-time`}
            type="time"
            className={`${styles.field} ${styles.fieldTime}`}
            value={draft.time ?? ""}
            onChange={(event) => set("time", event.target.value)}
            onBlur={() => commit("time")}
            onKeyDown={enterSaves("time")}
          />
          <FieldError status={status.time} />
        </div>
        <div className={styles.fieldGroup}>
          <label htmlFor={`${id}-place`} className={styles.fieldLabel}>
            Place
            <Status status={status.place} />
          </label>
          <input
            id={`${id}-place`}
            className={styles.field}
            value={draft.place ?? ""}
            maxLength={MASTER3_ITEM_PLACE_MAX}
            autoComplete="off"
            placeholder="Venue and town"
            onChange={(event) => set("place", event.target.value)}
            onBlur={() => commit("place")}
            onKeyDown={enterSaves("place")}
          />
          <FieldError status={status.place} />
        </div>
        <div className={styles.fieldGroup}>
          <label htmlFor={`${id}-note`} className={styles.fieldLabel}>
            Note for guests
            <Status status={status.note} />
          </label>
          <textarea
            id={`${id}-note`}
            className={`${styles.field} ${styles.fieldArea}`}
            value={draft.note ?? ""}
            maxLength={MASTER3_ITEM_NOTE_MAX}
            rows={2}
            placeholder="What guests should do or know"
            aria-describedby={`${id}-note-help`}
            onChange={(event) => set("note", event.target.value)}
            onBlur={() => commit("note")}
          />
          <FieldError status={status.note} />
        </div>
        <div className={styles.fieldGroup}>
          <span id={`${id}-fy`} className={styles.fieldLabel}>
            For you
            <Status status={status.forYou} />
          </span>
          <div className={styles.switchRow}>
            <span id={`${id}-fy-help`}>{details.forYou ? "Guests see it tagged For you, with a reminder a week before." : "Off. Turn on for something guests need to do."}</span>
            <button
              type="button"
              role="switch"
              aria-checked={details.forYou}
              aria-labelledby={`${id}-fy`}
              aria-describedby={`${id}-fy-help`}
              className={styles.switch}
              onClick={() => onSave("forYou", !details.forYou)}
            />
          </div>
          <FieldError status={status.forYou} />
        </div>
        <p id={`${id}-note-help`} className={styles.fieldHelp}>
          Guests see these with {title} once you publish.
          {isFinal ? " As the final milestone, its time and place lead the day panel." : null}
        </p>
      </div>
    </div>
  );
}
