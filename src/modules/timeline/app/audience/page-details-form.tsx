"use client";

import { useId, useRef, useState } from "react";
import { Switch } from "@/modules/timeline/components/m4/m4-date-card";
import cardStyles from "@/modules/timeline/components/m4/m4-date-card.module.css";
import m4 from "@/modules/timeline/components/m4/m4.module.css";
import { PAGE_NOTE_MAX, type PageMoment, type PageNote } from "@/modules/timeline/lib/page-notes";
import { savePageDetailsAction, setShareLinkEndAction } from "@/modules/timeline/server/actions/audience-timeline";
import styles from "./artifact-studio.module.css";

export type PageNotes = Readonly<Record<PageNote, string>>;

const NOTES: readonly { key: PageNote; label: string; help: string; placeholder: string; moment: PageMoment }[] = [
  { key: "onDayNote", label: "A note for the day", help: "Shows the day before and on the day.", placeholder: "Wrap up warmly, the garden gets cold.", moment: "day" },
  { key: "venueNote", label: "Getting there", help: "Shows under the place, the day before and on the day.", placeholder: "Parking is behind the house.", moment: "day" },
  { key: "afterNote", label: "A thank you", help: "Shows once the day has passed.", placeholder: "Thank you for coming.", moment: "after" },
];

type Said = Readonly<{ busy?: boolean; text?: string; error?: string }>;

const FAILED = "That was not saved. Check your connection and try again.";

/** Every save says what it did, beside the thing it saved. */
function useSave() {
  const [said, setSaid] = useState<Readonly<Record<string, Said>>>({});
  const newest = useRef<Record<string, number>>({});
  async function save(key: string, run: () => Promise<{ error?: string }>, text = "Saved"): Promise<boolean> {
    const turn = (newest.current[key] = (newest.current[key] ?? 0) + 1);
    setSaid((all) => ({ ...all, [key]: { busy: true, text: "Saving" } }));
    let error: string | undefined;
    try { error = (await run()).error; } catch { error = FAILED; }
    if (newest.current[key] === turn) setSaid((all) => ({ ...all, [key]: error ? { error } : { text } }));
    return !error;
  }
  const quiet = (key: string) => setSaid((all) => (all[key] ? { ...all, [key]: {} } : all));
  return { said, save, quiet };
}

function State({ said, id }: { said?: Said; id: string }) {
  return <span id={id} role="status" className={styles.saved} data-error={said?.error ? "" : undefined}>{said?.error ?? said?.text ?? ""}</span>;
}

/** The few things that belong to the page and not to one date. Each keeps itself when you leave it. */
export function PageDetailsForm({ workspaceSlug, publicationId, notes, saved, onNotes, onWrite, hint, socialDetails, link }: {
  workspaceSlug: string;
  publicationId: string;
  /** As typed, which the preview beside it shows. */
  notes: PageNotes;
  /** As the server last had them. */
  saved: PageNotes;
  onNotes: (notes: PageNotes) => void;
  /** A note has the keyboard, and shows at this moment. */
  onWrite: (note: PageNote, moment: PageMoment) => void;
  /** Why a note would not show yet, when there is a reason. */
  hint: Readonly<Partial<Record<PageNote, string>>>;
  socialDetails: boolean;
  /** Null when no link works, so there is nothing to end. */
  link: Readonly<{ endsOn: string | null; timezone: string }> | null;
}) {
  const id = useId();
  const { said, save, quiet } = useSave();
  // What was last sent, saved yet or not, so a second thought during a save is never taken for no change. Null sends again.
  const sent = useRef<Record<PageNote, string | null>>({ ...saved });
  const [social, setSocial] = useState(socialDetails);
  const [endsOn, setEndsOn] = useState(link?.endsOn ?? "");
  const sentEnd = useRef<string | null>(link?.endsOn ?? "");

  async function keepNote(key: PageNote) {
    const value = notes[key].trim();
    if (value === sent.current[key]?.trim()) return;
    sent.current[key] = value;
    if (!await save(key, async () => {
      const result = await savePageDetailsAction(workspaceSlug, publicationId, { [key]: value || null });
      return "error" in result ? result : {};
    }, value ? "Saved" : "Removed") && sent.current[key] === value) sent.current[key] = null;
  }

  async function keepSocial(on: boolean) {
    setSocial(on);
    const ok = await save("social", async () => {
      const result = await savePageDetailsAction(workspaceSlug, publicationId, { socialDetails: on });
      return "error" in result ? result : {};
    });
    if (!ok) setSocial(!on);
  }

  async function keepEnd(day: string) {
    if (day === sentEnd.current) return;
    sentEnd.current = day;
    const form = new FormData();
    form.set("workspaceSlug", workspaceSlug);
    form.set("publicationId", publicationId);
    form.set("endsOn", day);
    if (!await save("end", async () => {
      const result = await setShareLinkEndAction({ status: "idle" }, form);
      return result.status === "error" ? { error: result.message ?? FAILED } : {};
    }, day ? "Saved" : "No end date") && sentEnd.current === day) sentEnd.current = null;
  }

  return (
    <div className={styles.form}>
      {NOTES.map(({ key, label, help, placeholder, moment }) => (
        <div key={key}>
          <div className={cardStyles.labelLine}>
            <label htmlFor={`${id}-${key}`}>{label}</label>
            <State id={`${id}-${key}-state`} said={said[key]} />
          </div>
          <textarea
            id={`${id}-${key}`}
            className={cardStyles.note}
            rows={2}
            maxLength={PAGE_NOTE_MAX}
            value={notes[key]}
            placeholder={placeholder}
            aria-describedby={`${id}-${key}-help`}
            aria-invalid={said[key]?.error ? true : undefined}
            onFocus={() => onWrite(key, moment)}
            onChange={(event) => { quiet(key); onNotes({ ...notes, [key]: event.target.value }); }}
            onBlur={() => void keepNote(key)}
          />
          <p id={`${id}-${key}-help`} className={styles.help}>{hint[key] ?? help}</p>
        </div>
      ))}

      <div className={styles.link}>
        <h2 className={styles.formHeading}>The link</h2>
        <Switch
          label="Show the date when the link is sent in a chat"
          help="WhatsApp and others show a small card. Without this it has only the name."
          on={social}
          onChange={(on) => void keepSocial(on)}
        />
        <State id={`${id}-social-state`} said={said.social} />
        {link ? (
          <div className={styles.end}>
            <div className={cardStyles.labelLine}>
              <label htmlFor={`${id}-end`}>Last day the link works</label>
              <State id={`${id}-end-state`} said={said.end} />
            </div>
            <div className={styles.endRow}>
              <div className={`${m4.field} ${cardStyles.field}`}>
                <input id={`${id}-end`} type="date" value={endsOn} aria-describedby={`${id}-end-help`} aria-invalid={said.end?.error ? true : undefined}
                  onChange={(event) => { quiet("end"); setEndsOn(event.target.value); }} onBlur={(event) => { if (event.target.validity.valid) void keepEnd(event.target.value); }} />
              </div>
              {endsOn ? <button type="button" className={cardStyles.quiet} onClick={() => { setEndsOn(""); void keepEnd(""); }}>No end date</button> : null}
            </div>
            <p id={`${id}-end-help`} className={styles.help}>{endsOn ? `It stops at the end of that day (${link.timezone.replace("_", " ")} time).` : "Empty means it works until you stop sharing."}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
