"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ShellIcon } from "@/components/shell/shell-icons";
import {
  MEAL_LABEL, MEAL_VALUES, catererCsv, defaultHouseholdName, groupImport, parseGuestImport,
  type Guest, type Household, type Meal, type NewHouseholdInput, type Rsvp,
} from "@/lib/wedding/guests";
import {
  COUPLE_SIZE, HOUSEHOLD_EXTRAS, daysBetween, dinnerCount, longDate, personFirstName, personName, shortDate,
  type HouseholdExtra, type PartnerId,
} from "@/lib/wedding/suite-demo";
import { diffGuestLists, newGuestId, newHouseholdId, type SyncHousehold } from "@/lib/wedding/guest-sync";
import type { WeddingSettingsPatch } from "@/lib/wedding/settings";
import { makeReplyLinkAction, saveWeddingSettingsAction, syncGuestListAction, turnOffReplyLinkAction } from "@/server/actions/wedding-guests";
import { linkLabel } from "@/lib/link-label";
import { replyDataFromHousehold } from "@/lib/wedding/reply";
import { ReplyPage } from "./reply-page";
import replyStyles from "./reply.module.css";
import m4Styles from "./m4-frame.module.css";

const m4Sheet = m4Styles.m4Sheet;
import { useWedding } from "./wedding-context";
import { clearConfirmation, showProblem, PaperSprig, PartnerAvatar, Pill, SidePanel, SuiteDialog, SuiteHead, SuitePage, SuiteTabs, TabPanel, useCopy, useUndo, type ReplyTone } from "./suite-ui";
import ui from "./suite.module.css";
import styles from "./guests.module.css";

/**
 * Guests (design pass, 14 Dec 2026): one list that answers "who is coming?".
 * Three tabs follow the order the work happens in: List, Replies, Numbers.
 * Guests can reply on their own link and the couple can record any reply by
 * hand; both land in the same place. Sample only: changes stay on screen.
 */

export type GuestsSuiteProps = Readonly<{
  projectName: string; weddingDate: string | null; today: string; households: readonly Household[];
  /** Told the list as it stands after every change, so whoever mounts Guests beside Money and Seating can hand them the same people. */
  onHouseholdsChange?: (households: readonly Household[]) => void;
}>;

type TabId = "list" | "replies" | "numbers";
type Extras = Readonly<Record<string, HouseholdExtra>>;
type Scope = "everyone" | "day" | "evening";
type ReplyFilter = "all" | Rsvp | "not_invited";
type Saved = { label: string; undo: () => void } | null;

const MEAL_WORD: Record<Meal, string> = { ...MEAL_LABEL, not_provided: "Still to choose" };

// ── One calculation behind every figure on the page ─────────────────────

type Tally = Readonly<{
  coming: number; waiting: number; notComing: number; people: number;
  /** People in households that have had no link and given no answer. Not part of "no reply yet". */
  notInvited: number;
  dinner: { coming: number; waiting: number };
  evening: { coming: number; waiting: number };
}>;

function tally(households: readonly Household[]): Tally {
  const t = { coming: 0, waiting: 0, notComing: 0, people: 0, notInvited: 0, dinner: { coming: 0, waiting: 0 }, evening: { coming: 0, waiting: 0 } };
  for (const household of households) {
    const part = household.invitedTo === "day" ? t.dinner : t.evening;
    const unasked = household.invitation === "not_sent" && household.guests.every((g) => g.rsvp === "awaiting");
    for (const guest of household.guests) {
      t.people++;
      if (unasked) t.notInvited++;
      if (guest.rsvp === "attending") { t.coming++; part.coming++; }
      else if (guest.rsvp === "awaiting") { t.waiting++; part.waiting++; }
      else t.notComing++;
    }
  }
  return t;
}

/** No link sent and no answer recorded. An answer taken by hand counts as invited. */
const notInvited = (household: Household): boolean =>
  household.invitation === "not_sent" && household.guests.every((g) => g.rsvp === "awaiting");

type Standing = Readonly<{ tone: ReplyTone; text: string }>;

/** Where one household stands, as a single word and shape. */
function standing(household: Household): Standing {
  if (notInvited(household)) return { tone: "new", text: "Not invited yet" };
  const coming = household.guests.filter((g) => g.rsvp === "attending").length;
  const waiting = household.guests.filter((g) => g.rsvp === "awaiting").length;
  const not = household.guests.length - coming - waiting;
  if (waiting === household.guests.length) return { tone: "wait", text: "No reply yet" };
  if (waiting > 0) return { tone: "wait", text: [coming ? `${coming} coming` : null, not ? `${not} not coming` : null, `${waiting} no reply yet`].filter(Boolean).join(", ") };
  if (not === 0) return { tone: "yes", text: "Coming" };
  if (coming === 0) return { tone: "no", text: "Not coming" };
  return { tone: "yes", text: `${coming} coming, ${not} not coming` };
}

/** The one next thing to do for a household, or nothing. */
function nextStep(household: Household, mealsOn: boolean): string | null {
  if (notInvited(household)) return "Send the link";
  if (household.guests.some((g) => !g.firstName && g.rsvp !== "not_attending")) return "Name the plus-one";
  if (mealsOn && household.invitedTo === "day") {
    const missing = household.guests.filter((g) => g.rsvp === "attending" && g.meal === "not_provided").length;
    if (missing) return missing === 1 ? "Choose 1 meal" : `Choose ${missing} meals`;
  }
  return null;
}

const people = (n: number, one = "person", many = "people") => `${n} ${n === 1 ? one : many}`;
const whenWord = (household: Household) => household.invitedTo === "day" ? "All day" : "Evening";

function makeup(household: Household): string {
  const children = household.guests.filter((g) => g.isChild).length;
  const adults = household.guests.length - children;
  return [people(adults, "adult", "adults"), children ? people(children, "child", "children") : null].filter(Boolean).join(" and ");
}

/** "Gráinne, Tadhg, Rían and Saoirse Lynch" becomes four Lynches in one household. */
function parseQuickAdd(line: string): NewHouseholdInput | null {
  // "The Murphy family" names a household, not a person called "The".
  if (/^the\s+\S/i.test(line.trim())) {
    return { name: line.trim().replace(/\s+household$/i, ""), guests: [{ firstName: "Guest", lastName: null }] };
  }
  const parts = line.split(/\s*(?:,|&|\band\b)\s*/i).map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return null;
  const lastWords = parts.at(-1)!.split(/\s+/);
  const sharedSurname = lastWords.length > 1 ? lastWords.slice(1).join(" ") : null;
  const guests = parts.map((part) => {
    const words = part.split(/\s+/);
    return { firstName: words[0]!, lastName: words.length > 1 ? words.slice(1).join(" ") : sharedSurname };
  });
  return { guests };
}

/** Households added on this visit, so the first-visit screen can list them back. */
const addedHere = new Set<string>();
function toHousehold(input: NewHouseholdInput): Household {
  const id = newHouseholdId();
  addedHere.add(id);
  return {
    id, name: input.name ?? defaultHouseholdName(input.guests), email: input.email ?? null, phone: null, address: null,
    groupLabel: null, invitedTo: input.invitedTo ?? "day", invitation: "not_sent", notes: null,
    guests: input.guests.map((g) => ({
      id: newGuestId(), householdId: id, firstName: g.firstName, lastName: g.lastName ?? null,
      rsvp: "awaiting", meal: "not_provided", dietary: null, isChild: g.isChild === true, plusOneOf: null,
    })),
  };
}

const reminderFor = (household: Household, link: string, replyBy: string | null) => {
  const first = household.guests.find((g) => g.firstName)?.firstName ?? "there";
  return `Hi ${first}, could you let us know${replyBy ? ` by ${longDate(replyBy)}` : ""} if you can make it? It takes a minute: ${link}`;
};

/** The real list's extras come from each household's saved details. */
function extrasFrom(households: readonly Household[], fallbackPartner: string): Extras {
  const out: Record<string, HouseholdExtra> = {};
  for (const h of households) {
    if (!h.meta) continue;
    out[h.id] = {
      lookingAfter: h.meta.lookingAfter ?? fallbackPartner,
      lastReminder: h.meta.lastReminder,
      via: h.meta.replyVia,
      linkCode: "",
    };
  }
  return out;
}

const withSync = (households: readonly Household[], extras: Extras): SyncHousehold[] =>
  households.map((h) => {
    const extra = extras[h.id];
    return extra ? { ...h, sync: { lookingAfter: extra.lookingAfter, lastReminder: extra.lastReminder, replyVia: extra.via } } : h;
  });

export function GuestsSuite({ projectName, weddingDate, today, households: initial, onHouseholdsChange, initialTab = "list" }: GuestsSuiteProps & { initialTab?: TabId }) {
  const wedding = useWedding();
  const { PARTNERS, OTHER, SAMPLE_VIEWER, GUESTS_SAMPLE, PARTNER_IDS, sample, projectId } = wedding;
  const router = useRouter();
  const [households, setHouseholds] = useState<readonly Household[]>(initial);
  useEffect(() => { onHouseholdsChange?.(households); }, [households, onHouseholdsChange]);
  const [extras, setExtras] = useState<Extras>(() => sample ? HOUSEHOLD_EXTRAS : extrasFrom(initial, PARTNER_IDS[0] ?? SAMPLE_VIEWER));
  const FALLBACK_EXTRA: HouseholdExtra = { lookingAfter: PARTNER_IDS[0] ?? SAMPLE_VIEWER, lastReminder: null, via: null, linkCode: "" };
  const [tab, setTab] = useState<TabId>(initialTab);
  const [openId, setOpenId] = useState<string | null>(null);
  // A real wedding with nobody on the list yet starts on the first visit; the sample starts on its list.
  const [firstVisit, setFirstVisit] = useState(!sample && initial.length === 0);
  const [mealsOn, setMealsOnState] = useState(wedding.settings.mealsOn);
  const [dinnerPlaces, setDinnerPlacesState] = useState<number | null>(GUESTS_SAMPLE.dinnerPlaces);
  /** Saves one change, or its Undo. A refusal says so and reloads the list as it is saved. */
  const persist = useCallback((before: readonly Household[], beforeExtras: Extras, after: readonly Household[], afterExtras: Extras) => {
    if (sample || !projectId) return;
    const ops = diffGuestLists(withSync(before, beforeExtras), withSync(after, afterExtras));
    if (!ops.length) return;
    void syncGuestListAction(projectId, ops).then((result) => {
      if (!result.ok) { showProblem(result.message); router.refresh(); }
    }, () => { showProblem("That didn’t save. Check your connection and try again."); router.refresh(); });
  }, [sample, projectId, router]);
  const saveSetting = useCallback((patch: WeddingSettingsPatch) => {
    if (sample || !projectId) return;
    void saveWeddingSettingsAction(projectId, patch).then((result) => { if (!result.ok) showProblem(result.message); }, () => showProblem("That didn’t save. Check your connection and try again."));
  }, [sample, projectId]);
  const setMealsOn = (value: boolean) => { setMealsOnState(value); saveSetting({ mealsOn: value }); };
  const setDinnerPlaces = (value: number | null) => { setDinnerPlacesState(value); saveSetting({ dinnerPlaces: value }); };
  const [day, setDayState] = useState<Day>(() => ({ replyBy: GUESTS_SAMPLE.replyBy, venue: wedding.DAY_SAMPLE.venue, place: wedding.DAY_SAMPLE.place, ceremony: wedding.DAY_SAMPLE.ceremony, evening: wedding.DAY_SAMPLE.evening }));
  const setDay = (key: keyof Day, value: string | null) => {
    if ((day[key] ?? null) === value) return;
    setDayState((d) => ({ ...d, [key]: value }));
    saveSetting(key === "replyBy" ? { replyBy: value } : key === "ceremony" ? { ceremonyTime: value } : key === "evening" ? { eveningTime: value } : { [key]: value });
  };
  const [replyPreview, setReplyPreview] = useState<string | null>(null);
  const [listPreview, setListPreview] = useState(false);
  // Each household keeps its own last confirmation, so a panel never offers another household's Undo.
  const [savedBy, setSavedBy] = useState<Record<string, Saved>>({});
  const replyOpener = useRef<HTMLElement | null>(null);
  const done = useUndo();
  // A link's secret is handed back once, so it lives here for this visit only.
  const [freshLinks, setFreshLinks] = useState<Readonly<Record<string, string>>>({});
  const [linkMade, setLinkMade] = useState<Readonly<Record<string, number | null>>>(() => Object.fromEntries(initial.map((h) => [h.id, h.meta?.linkMadeAt ?? null])));
  /** The household's link: the one made on this visit, or a new one (which turns the old one off). */
  const linkFor = async (h: Household): Promise<Readonly<{ url: string; replaced: boolean }> | null> => {
    if (sample || !projectId) return { url: `${GUESTS_SAMPLE.linkBase}${extraOf(h.id).linkCode}`, replaced: false };
    const kept = freshLinks[h.id];
    if (kept) return { url: kept, replaced: false };
    const result = await makeReplyLinkAction(projectId, h.id).catch(() => null);
    if (!result?.ok) { showProblem(result?.message ?? "That link wasn’t made. Check your connection and try again."); return null; }
    const url = `${window.location.origin}/reply/${result.value.secret}`;
    const replaced = Boolean(linkMade[h.id]);
    setFreshLinks((m) => ({ ...m, [h.id]: url }));
    setLinkMade((m) => ({ ...m, [h.id]: Math.floor(Date.now() / 1000) }));
    return { url, replaced };
  };
  const copyText = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  };
  /** Whose link is shown whole, because the browser wouldn't copy it. */
  const [copyBlockedFor, setCopyBlockedFor] = useState<string | null>(null);
  const copyLink = async (h: Household) => {
    const link = await linkFor(h);
    if (!link) return;
    const copied = await copyText(link.url);
    setCopyBlockedFor(copied ? null : h.id);
    if (!copied) {
      // Open that household with the whole link selected, wherever Copy link was pressed.
      setOpenId(h.id);
      window.setTimeout(() => document.querySelector<HTMLElement>("[data-reply-link]")?.focus(), 60);
      done("That didn’t copy. The link is selected, so you can copy it from here.");
      return;
    }
    done(link.replaced ? `New link for ${h.name} copied. The old one no longer works.` : `Link for ${h.name} copied. Send it however you like.`);
  };
  const turnOffLink = async (h: Household) => {
    if (sample || !projectId) return;
    const result = await turnOffReplyLinkAction(projectId, h.id).catch(() => null);
    if (!result?.ok) { showProblem(result?.message ?? "That didn’t save. Try again."); return; }
    setFreshLinks((m) => { const next = { ...m }; delete next[h.id]; return next; });
    setLinkMade((m) => ({ ...m, [h.id]: null }));
    done(`The link for ${h.name} is off. Make a new one when you need it.`);
  };

  const totals = useMemo(() => tally(households), [households]);
  const open = households.find((h) => h.id === openId) ?? null;
  const previewed = households.find((h) => h.id === replyPreview) ?? null;
  const extraOf = (id: string) => extras[id] ?? FALLBACK_EXTRA;
  const dinner = useMemo(() => dinnerCount(households), [households]);
  const placesFree = dinnerPlaces === null ? null : dinnerPlaces - dinner.places;
  /** Closing the panel hands focus back to the row that opened it. */
  const closePanel = () => {
    const id = openId;
    setOpenId(null);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-household="${id}"]`)?.focus());
  };
  const toChase = households.filter((h) => !notInvited(h) && h.guests.some((g) => g.rsvp === "awaiting"));
  const toInvite = households.filter(notInvited);

  /** Copies the reminder and notes that it went, in one step. Undo takes the note back. */
  const remind = async (h: Household) => {
    const link = await linkFor(h);
    if (!link) return;
    void copyText(reminderFor(h, link.url, GUESTS_SAMPLE.replyBy));
    change(`Reminder for ${h.name} copied${link.replaced ? " with a new link" : ""}. Paste it into a text or WhatsApp.`, households, { ...extras, [h.id]: { ...extraOf(h.id), lastReminder: today } }, true);
  };

  /** Applies a change at once and keeps the way back. */
  const change = (label: string, next: readonly Household[], nextExtras: Extras = extras, loud = false) => {
    // Undo puts back only what this change touched, so a later change survives an earlier Undo.
    const before = households, beforeExtras = extras;
    const touched = next.find((h) => !before.includes(h))?.id
      ?? Object.keys(nextExtras).find((key) => nextExtras[key] !== beforeExtras[key])
      ?? "";
    const undo = () => {
      persist(next, nextExtras, before, beforeExtras);
      setHouseholds((current) => {
        const was = new Map(before.map((h) => [h.id, h]));
        const became = new Map(next.map((h) => [h.id, h]));
        const kept = current.filter((h) => was.has(h.id) || !became.has(h.id)).map((h) => (became.get(h.id) !== was.get(h.id) && was.has(h.id) ? was.get(h.id)! : h));
        const removed = before.filter((h) => !became.has(h.id) && !current.some((c) => c.id === h.id));
        return [...removed, ...kept];
      });
      setExtras((current) => {
        const out: Record<string, HouseholdExtra> = { ...current };
        for (const key of new Set([...Object.keys(beforeExtras), ...Object.keys(nextExtras)])) {
          if (beforeExtras[key] === nextExtras[key]) continue;
          if (beforeExtras[key]) out[key] = beforeExtras[key]!; else delete out[key];
        }
        return out;
      });
      setSavedBy((map) => ({ ...map, [touched]: null }));
      // Focus goes back to something real: the open panel's heading, or the household's row.
      requestAnimationFrame(() => (document.querySelector<HTMLElement>("#app-main-content aside h2[tabindex]") ?? document.querySelector<HTMLElement>(`[data-household="${touched}"]`) ?? document.querySelector<HTMLElement>("#app-main-content"))?.focus());
    };
    setHouseholds(next);
    setExtras(nextExtras);
    persist(before, beforeExtras, next, nextExtras);
    setSavedBy((map) => ({ ...map, [touched]: { label, undo } }));
    // One way back at a time on the foot line: a quieter change after it clears it, so its Undo never reverts two things.
    if (loud) done(label, undo); else clearConfirmation();
  };

  const patchGuest = (hid: string, gid: string, patch: Partial<Guest>) => {
    const next = households.map((h) => h.id !== hid ? h : { ...h, guests: h.guests.map((g) => g.id === gid ? { ...g, ...patch } : g) });
    const nextExtras = patch.rsvp ? { ...extras, [hid]: { ...extraOf(hid), via: SAMPLE_VIEWER } } : extras;
    const other = OTHER[SAMPLE_VIEWER];
    change(other && other !== SAMPLE_VIEWER ? `Saved. ${PARTNERS[other]!.name} will see it.` : "Saved.", next, nextExtras);
  };

  const addHouseholds = (inputs: readonly NewHouseholdInput[]) => {
    if (!inputs.length) return;
    const added = inputs.map(toHousehold);
    const count = added.reduce((n, h) => n + h.guests.length, 0);
    change(added.length === 1 ? `${added[0]!.name} added` : `${people(count)} added in ${added.length} households`, [...added, ...households], extras, true);
  };

  if (firstVisit) {
    return (
      <SuitePage>
        <FirstVisit
          onAdd={addHouseholds}
          added={households.filter((h) => addedHere.has(h.id))}
          dinnerPlaces={dinnerPlaces}
          onDinnerPlaces={setDinnerPlaces}
          onLeave={() => setFirstVisit(false)}
        />
      </SuitePage>
    );
  }

  const noReply = totals.waiting - totals.notInvited;
  const basis: ReactNode[] = [
    `${totals.dinner.coming} coming to dinner, ${totals.evening.coming} in the evening`,
    `${noReply} no reply yet`,
    totals.notInvited ? `${totals.notInvited} not invited yet` : null,
    <button key="venue" type="button" className={ui.linkBtn} onClick={() => { setTab("numbers"); setOpenId(null); }}>
      Tell the venue up to {dinner.places} for dinner{dinnerPlaces === null ? "" : placesFree !== null && placesFree < 0 ? `, ${-placesFree} more than it seats` : `, it seats ${dinnerPlaces}`}
    </button>,
  ].filter((part) => part !== null);

  return (
    <SuitePage>
      <SuiteHead
        title="Guests"
        projectName={projectName}
        weddingDate={weddingDate}
        today={today}
        sample={sample}
        headline={<>{totals.coming} coming <em>of {totals.people} on your list</em></>}
        basis={basis}
        actions={<>
          <button type="button" className={`${ui.btn} ${styles.headPreview}`} onClick={() => { replyOpener.current = document.activeElement as HTMLElement | null; const pick = households.find((h) => h.guests.some((g) => g.rsvp === "awaiting") && h.invitation !== "not_sent") ?? households[0]; if (pick) setReplyPreview(pick.id); }} disabled={!households.length}>What guests see</button>
          <QuickAddButton onAdd={addHouseholds} />
        </>}
      />
      <SuiteTabs<TabId>
        label="Guests"
        idBase="guests"
        value={tab}
        onChange={(next) => { setTab(next); setOpenId(null); }}
        tabs={[
          { id: "list", label: "List" },
          { id: "replies", label: "Replies", count: toChase.length },
          { id: "numbers", label: "Numbers" },
        ]}
      />
      <TabPanel idBase="guests" tab={tab}>
        <div className={ui.split} data-open={open !== null}>
          <div>
            {tab === "list" ? (
              <ListTab households={households} extras={extras} mealsOn={mealsOn} openId={openId} onOpen={setOpenId} />
            ) : tab === "replies" ? (
              <RepliesTab
                toInvite={toInvite}
                toChase={toChase}
                extraOf={extraOf}
                today={today}
                onOpen={setOpenId}
                openId={openId}
                onPreview={(id) => { replyOpener.current = document.activeElement as HTMLElement | null; setReplyPreview(id); }}
                onInvited={(h) => change(`${h.name} marked as invited`, households.map((x) => x.id === h.id ? { ...x, invitation: "sent" as const } : x), extras, true)}
                onReminded={(h) => void remind(h)}
                onCopyLink={(h) => void copyLink(h)}
              />
            ) : (
              <NumbersTab
                households={households}
                totals={totals}
                mealsOn={mealsOn}
                onMealsOn={setMealsOn}
                dinnerPlaces={dinnerPlaces}
                onDinnerPlaces={setDinnerPlaces}
                onOpen={(id) => { setTab("list"); setOpenId(id); }}
                onPreview={() => setListPreview(true)}
                day={day}
                onDay={setDay}
              />
            )}
          </div>
          {open ? (
            <HouseholdPanel
              key={open.id}
              household={open}
              extra={extraOf(open.id)}
              mealsOn={mealsOn}
              comingTotal={totals.coming}
              saved={savedBy[open.id] ?? null}
              onClose={closePanel}
              onGuest={(gid, patch) => patchGuest(open.id, gid, patch)}
              onAllComing={() => { requestAnimationFrame(() => document.querySelector<HTMLElement>("aside h2[tabindex]")?.focus()); change(
                `Everyone in ${open.name} is coming.`,
                households.map((h) => h.id !== open.id ? h : { ...h, guests: h.guests.map((g) => ({ ...g, rsvp: "attending" as const })) }),
                { ...extras, [open.id]: { ...extraOf(open.id), via: SAMPLE_VIEWER } },
                true,
              ); }}
              onLookingAfter={(partner) => change(partner === SAMPLE_VIEWER ? "You are looking after them." : `${PARTNERS[partner]?.name ?? "They"} is looking after them.`, households, { ...extras, [open.id]: { ...extraOf(open.id), lookingAfter: partner } })}
              onPreview={() => { replyOpener.current = document.activeElement as HTMLElement | null; setReplyPreview(open.id); }}
              onRemind={() => void remind(open)}
              link={sample ? `${GUESTS_SAMPLE.linkBase}${extraOf(open.id).linkCode}` : freshLinks[open.id] ?? null}
              linkMadeAt={linkMade[open.id] ?? null}
              copyBlocked={copyBlockedFor === open.id}
              onCopyLink={() => void copyLink(open)}
              onTurnOff={sample ? null : () => void turnOffLink(open)}
            />
          ) : null}
        </div>
      </TabPanel>
      {sample ? <p className={ui.stateSwitch} data-state-switch="">
        <button type="button" className={ui.linkBtn} onClick={() => { setOpenId(null); setFirstVisit(true); }}>See the first visit</button>
      </p> : null}

      {previewed ? (
        <GuestReplyDialog
          key={previewed.id}
          household={previewed}
          weddingDate={weddingDate}
          mealsOn={mealsOn}
          day={day}
          onClose={() => { setReplyPreview(null); const opener = replyOpener.current; requestAnimationFrame(() => opener?.focus()); }}
          onSend={(guests) => sample && change(
            `${previewed.name} replied on their link`,
            households.map((h) => h.id !== previewed.id ? h : { ...h, invitation: "sent" as const, guests }),
            { ...extras, [previewed.id]: { ...extraOf(previewed.id), via: "link" } },
            true,
          )}
        />
      ) : null}
      <VenueList open={listPreview} households={households} mealsOn={mealsOn} projectName={projectName} weddingDate={weddingDate} onClose={() => setListPreview(false)} />
    </SuitePage>
  );
}

// ── Adding people ───────────────────────────────────────────────────────

function QuickAdd({ onAdd, autoFocus = false }: { onAdd: (inputs: readonly NewHouseholdInput[]) => void; autoFocus?: boolean }) {
  const [line, setLine] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseQuickAdd(line);
    if (!parsed) return;
    onAdd([parsed]);
    setLine("");
  };
  return (
    <form className={styles.quickAdd} onSubmit={submit}>
      <label className={ui.field} htmlFor="guests-quick-add">
        Names in one household
        <input
          id="guests-quick-add"
          className={ui.input}
          value={line}
          onChange={(event) => setLine(event.target.value)}
          placeholder="Gráinne and Tadhg Lynch"
          autoComplete="off"
          autoFocus={autoFocus}
        />
      </label>
      <button type="submit" className={ui.btnPrimary} disabled={!line.trim()}>Add</button>
    </form>
  );
}

function QuickAddButton({ onAdd }: { onAdd: (inputs: readonly NewHouseholdInput[]) => void }) {
  const [openForm, setOpenForm] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!openForm) return;
    const onPress = (event: PointerEvent) => { if (!wrapRef.current?.contains(event.target as Node)) setOpenForm(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpenForm(false); buttonRef.current?.focus(); } };
    document.addEventListener("pointerdown", onPress);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPress); document.removeEventListener("keydown", onKey); };
  }, [openForm]);
  return (
    <div className={styles.addWrap} ref={wrapRef}>
      <button ref={buttonRef} type="button" className={ui.btnPrimary} aria-expanded={openForm} onClick={() => setOpenForm((v) => !v)}>
        <ShellIcon.plus /> Add a household
      </button>
      {openForm ? (
        <div className={styles.addPop}>
          <QuickAdd onAdd={onAdd} autoFocus />
          <p className={styles.hint}>Press Enter and the next line is ready. They start as not invited yet.</p>
        </div>
      ) : null}
    </div>
  );
}

function FirstVisit({
  onAdd, added, onDinnerPlaces, onLeave,
}: {
  onAdd: (inputs: readonly NewHouseholdInput[]) => void;
  added: readonly Household[];
  dinnerPlaces: number | null;
  onDinnerPlaces: (value: number | null) => void;
  onLeave: () => void;
}) {
  const { COUPLE, sample } = useWedding();
  const [mode, setMode] = useState<"type" | "paste">("type");
  const [pasted, setPasted] = useState("");
  const found = useMemo(() => groupImport(parseGuestImport(pasted).rows), [pasted]);
  const foundPeople = found.reduce((n, h) => n + h.guests.length, 0);
  return (
    <div className={ui.first}>
      <p className={ui.firstEyebrow}>For {COUPLE}’s wedding</p>
      <h1 className={ui.firstTitle}>Who are you inviting?</h1>
      <p className={ui.firstBody}>Start with the people you’re sure of. One line is one household: the people who’d share an invitation.</p>
      <div className={ui.segmented} role="group" aria-label="How to add people">
        <button type="button" aria-pressed={mode === "type"} onClick={() => setMode("type")}>Type them in</button>
        <button type="button" aria-pressed={mode === "paste"} onClick={() => setMode("paste")}>Paste from a spreadsheet</button>
      </div>
      {mode === "type" ? (
        <div className={styles.firstWide}><QuickAdd onAdd={onAdd} autoFocus /></div>
      ) : (
        <div className={styles.firstWide}>
          <label className={ui.field} htmlFor="guests-paste">
            Paste your rows here
            <textarea
              id="guests-paste"
              className={`${ui.input} ${styles.paste}`}
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              placeholder={"Name, Household\nGráinne Lynch, Lynch\nTadhg Lynch, Lynch"}
            />
          </label>
          <div className={styles.pasteFoot}>
            <span>{foundPeople ? `${people(foundPeople)} in ${people(found.length, "household", "households")}` : "Names, with a household column if you have one."}</span>
            <button type="button" className={ui.btnPrimary} disabled={!foundPeople} onClick={() => { onAdd(found); setPasted(""); }}>Add them</button>
          </div>
        </div>
      )}
      <div className={`${ui.list} ${styles.firstWide}`}>
        {added.length === 0 ? (
          <div className={styles.exampleRow} aria-hidden="true">
            <div><div className={ui.rowTitle}>Lynch household</div><div className={ui.rowSub}>Gráinne, Tadhg, Rían, Saoirse</div></div>
            <span className={ui.tag}>An example</span>
          </div>
        ) : added.map((household) => (
          <div key={household.id} className={styles.addedRow}>
            <div><div className={ui.rowTitle}>{household.name}</div><div className={ui.rowSub}>{household.guests.map((g) => personFirstName(g, household.guests)).join(", ")}</div></div>
            <Pill tone="new">Not invited yet</Pill>
          </div>
        ))}
      </div>
      <label className={styles.placesLine} htmlFor="guests-first-places">
        Know how many your venue seats for dinner?
        <input
          id="guests-first-places"
          className={`${ui.input} ${styles.placesInput}`}
          inputMode="numeric"
          defaultValue=""
          onChange={(event) => { const n = Number.parseInt(event.target.value, 10); onDinnerPlaces(Number.isFinite(n) ? n : null); }}
          placeholder="e.g. 32"
        />
      </label>
      <p className={ui.stateSwitch} data-state-switch="">
        <button type="button" className={ui.linkBtn} onClick={onLeave} disabled={!sample && !added.length}>{added.length ? "See your list" : sample ? "Back to the sample" : "Add someone to see your list"}</button>
      </p>
    </div>
  );
}

// ── List ────────────────────────────────────────────────────────────────

function ListTab({
  households, extras, mealsOn, openId, onOpen,
}: { households: readonly Household[]; extras: Extras; mealsOn: boolean; openId: string | null; onOpen: (id: string | null) => void }) {
  const { PARTNERS } = useWedding();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("everyone");
  const [reply, setReply] = useState<ReplyFilter>("all");
  const [group, setGroup] = useState("all");
  const groups = useMemo(() => [...new Set(households.map((h) => h.groupLabel).filter((g): g is string => Boolean(g)))], [households]);
  const q = query.trim().toLocaleLowerCase("en-IE");
  const shown = households.filter((household) => {
    if (scope !== "everyone" && household.invitedTo !== scope) return false;
    if (group !== "all" && household.groupLabel !== group) return false;
    if (reply === "not_invited" && !notInvited(household)) return false;
    if (reply !== "all" && reply !== "not_invited" && !household.guests.some((g) => g.rsvp === reply)) return false;
    if (!q) return true;
    return `${household.name} ${household.groupLabel ?? ""} ${household.guests.map((g) => personName(g, household.guests)).join(" ")}`.toLocaleLowerCase("en-IE").includes(q);
  });
  return (
    <>
      <div className={ui.toolbar}>
        <label className={ui.search}>
          <ShellIcon.search />
          <span className={ui.srOnly}>Find a guest or household</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a guest or household" />
        </label>
        <div className={styles.filterRow}>
        <div className={ui.segmented} role="group" aria-label="Invited to">
          {(["everyone", "day", "evening"] as const).map((value) => (
            <button key={value} type="button" aria-pressed={scope === value} onClick={() => setScope(value)}>
              {value === "everyone" ? "Everyone" : value === "day" ? "All day" : "Evening"}
            </button>
          ))}
        </div>
        <select className={ui.select} aria-label="Reply" value={reply} onChange={(event) => setReply(event.target.value as ReplyFilter)}>
          <option value="all">Any reply</option>
          <option value="attending">Coming</option>
          <option value="awaiting">No reply yet</option>
          <option value="not_attending">Not coming</option>
          <option value="not_invited">Not invited yet</option>
        </select>
        <select className={`${ui.select} ${openId ? styles.hideWhenOpen : ""}`} aria-label="Group" value={group} onChange={(event) => setGroup(event.target.value)}>
          <option value="all">Every group</option>
          {groups.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        </div>
      </div>
      {shown.length === 0 ? (
        <p className={styles.noMatch}>
          No one matches that.{" "}
          <button type="button" className={ui.linkBtn} onClick={() => { setQuery(""); setScope("everyone"); setReply("all"); setGroup("all"); }}>Show everyone</button>
        </p>
      ) : (
        <div className={ui.list}>
          {shown.map((household) => {
            const state = standing(household);
            const step = nextStep(household, mealsOn);
            const via = extras[household.id]?.via;
            return (
              <button
                key={household.id}
                type="button"
                className={`${ui.row} ${styles.houseRow}`}
                aria-expanded={openId === household.id}
                data-household={household.id}
                onClick={() => onOpen(openId === household.id ? null : household.id)}
              >
                <span className={styles.houseName}>
                  <span className={ui.rowTitle}>{household.name}</span>
                  <span className={ui.rowSub}>{[household.groupLabel, household.invitedTo === "evening" ? "Evening" : null].filter(Boolean).join(" · ") || "No group yet"}</span>
                </span>
                <span className={styles.names}>
                  {household.guests.map((guest) => (
                    <span key={guest.id} className={styles.name} data-rsvp={guest.rsvp}>{personFirstName(guest, household.guests)}</span>
                  ))}
                </span>
                <span className={styles.state}><Pill tone={state.tone}>{state.text}</Pill></span>
                <span className={styles.step}>
                  {step ? <span className={styles.stepDo}>{step}</span> : via === "link" ? "Replied themselves" : via ? `Recorded by ${PARTNERS[via].name}` : null}
                </span>
                <ShellIcon.chevronRight className={styles.chev} />
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

// ── Household panel: a whole household's reply in a few taps ────────────

function HouseholdPanel({
  household, extra, mealsOn, comingTotal, saved, onClose, onGuest, onAllComing, onLookingAfter, onPreview, onRemind, link, linkMadeAt, copyBlocked, onCopyLink, onTurnOff,
}: {
  household: Household;
  extra: HouseholdExtra;
  mealsOn: boolean;
  comingTotal: number;
  saved: Saved;
  onClose: () => void;
  onGuest: (guestId: string, patch: Partial<Guest>) => void;
  onAllComing: () => void;
  onLookingAfter: (partner: PartnerId) => void;
  onPreview: () => void;
  onRemind: () => void;
  link: string | null;
  linkMadeAt: number | null;
  copyBlocked: boolean;
  onCopyLink: () => void;
  onTurnOff: (() => void) | null;
}) {
  const { PARTNERS, PARTNER_IDS } = useWedding();
  const coming = household.guests.filter((g) => g.rsvp === "attending").length;
  const not = household.guests.filter((g) => g.rsvp === "not_attending").length;
  const waiting = household.guests.length - coming - not;
  const summary = [coming ? `${coming} coming` : null, not ? `${not} not coming` : null, waiting ? `${waiting} no reply yet` : null].filter(Boolean).join(", ");
  return (
    <SidePanel
      title={`Who’s coming from ${/ household$/.test(household.name) ? `the ${household.name}` : household.name.replace(/^The /, "the ")}?`}
      sub={`${whenWord(household)} · ${makeup(household)}`}
      onClose={onClose}
    >
      <div className={styles.panelTop}>
        <p className={styles.summary} aria-live="polite">
          <strong>{summary}.</strong> {comingTotal} coming in all.
        </p>
        {waiting > 0 || not > 0 ? <button type="button" className={`${ui.btn} ${ui.btnSmall}`} onClick={onAllComing}>All coming</button> : null}
      </div>
      <p className={styles.saved} aria-live="polite">
        {saved
          ? <>{saved.label} <button type="button" className={ui.linkBtn} data-panel-undo onClick={() => { clearConfirmation(); saved.undo(); }}>Undo</button></>
          : extra.via === "link" ? "They replied on their link." : extra.via ? `Recorded by ${PARTNERS[extra.via].name}.` : "Every tap saves."}
      </p>
      <ul className={styles.people}>
        {household.guests.map((guest) => {
          const name = personName(guest, household.guests);
          return (
            <li key={guest.id} className={styles.person}>
              <div className={styles.personTop}>
                <span className={styles.personName}>
                  {guest.firstName ? name : (
                    <input
                      className={`${ui.input} ${styles.plusOne}`}
                      aria-label={`Name for ${name}`}
                      placeholder={`${name}: add their name`}
                      onBlur={(event) => {
                        const [firstName, ...rest] = event.target.value.trim().split(/\s+/);
                        if (firstName) onGuest(guest.id, { firstName, lastName: rest.join(" ") || null });
                      }}
                    />
                  )}
                  {guest.isChild ? <span className={ui.tag}>Child</span> : null}
                </span>
                <span className={ui.choice} role="group" aria-label={`Reply for ${name}`}>
                  <button type="button" data-tone="yes" aria-pressed={guest.rsvp === "attending"} onClick={() => onGuest(guest.id, { rsvp: "attending" })}>Coming</button>
                  <button type="button" aria-pressed={guest.rsvp === "not_attending"} onClick={() => onGuest(guest.id, { rsvp: "not_attending" })}>Not coming</button>
                </span>
              </div>
              {guest.rsvp === "attending" ? (
                <div className={styles.personMore}>
                  {mealsOn && household.invitedTo === "day" ? (
                    <select className={ui.select} aria-label={`Meal for ${name}`} value={guest.meal} onChange={(event) => onGuest(guest.id, { meal: event.target.value as Meal })}>
                      {MEAL_VALUES.map((meal) => <option key={meal} value={meal}>{MEAL_WORD[meal]}</option>)}
                    </select>
                  ) : null}
                  <input
                    className={`${ui.input} ${styles.dietary}`}
                    aria-label={`Dietary needs for ${name}`}
                    placeholder="Any dietary needs"
                    defaultValue={guest.dietary ?? ""}
                    onBlur={(event) => { const value = event.target.value.trim() || null; if (value !== guest.dietary) onGuest(guest.id, { dietary: value }); }}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <section className={ui.panelSection}>
        <h3 className={ui.panelLabel}>Their reply link</h3>
        {link ? (
          <div className={ui.copyRow}>
            {copyBlocked
              ? <input className={ui.input} readOnly data-reply-link aria-label="Their reply link" value={link} onFocus={(event) => event.currentTarget.select()} />
              : <span>{linkLabel(link)}</span>}
            <button type="button" className={`${ui.btn} ${ui.btnSmall}`} onClick={onCopyLink}>Copy link</button>
          </div>
        ) : (
          <div className={styles.linkState}>
            <p>
              {linkMadeAt
                ? `Made ${shortDate(new Date(linkMadeAt * 1000).toISOString().slice(0, 10))}. For their privacy only a scrambled copy is kept, so it can’t be shown again.`
                : "No link yet. Make one to send by text, WhatsApp or email."}
            </p>
            <span className={styles.linkStateActions}>
              <button type="button" className={`${ui.btn} ${ui.btnSmall}`} onClick={onCopyLink}>{linkMadeAt ? "Make a new link" : "Make their link"}</button>
              {linkMadeAt && onTurnOff ? <button type="button" className={ui.ghostBtn} onClick={onTurnOff}>Turn the link off</button> : null}
            </span>
            {linkMadeAt ? <p className={styles.linkFine}>A new link turns the old one off.</p> : null}
          </div>
        )}
        <div className={styles.linkActions}>
          <button type="button" className={ui.ghostBtn} onClick={onRemind}>Copy a reminder</button>
          <button type="button" className={ui.ghostBtn} onClick={onPreview}>See what they see</button>
        </div>
      </section>

      <section className={ui.panelSection}>
        <h3 className={ui.panelLabel}>Who’s handling this</h3>
        <div className={ui.segmented} role="group" aria-label="Who’s handling this">
          {PARTNER_IDS.map((partner) => (
            <button key={partner} type="button" aria-pressed={extra.lookingAfter === partner} onClick={() => onLookingAfter(partner)}>
              <PartnerAvatar partner={partner} /> {PARTNERS[partner].name}
            </button>
          ))}
        </div>
      </section>

      {household.meta?.replyNote ? (
        <section className={ui.panelSection}>
          <h3 className={ui.panelLabel}>Their note</h3>
          <p className={styles.replyNoteRead}>{household.meta.replyNote}</p>
        </section>
      ) : null}

      {household.email || household.phone || household.address || household.notes ? (
        <section className={ui.panelSection}>
          <h3 className={ui.panelLabel}>Only the two of you see this</h3>
          <dl className={styles.facts}>
            {household.email ? <><dt>Email</dt><dd>{household.email}</dd></> : null}
            {household.phone ? <><dt>Phone</dt><dd>{household.phone}</dd></> : null}
            {household.address ? <><dt>Address</dt><dd>{household.address}</dd></> : null}
            {household.notes ? <><dt>Note</dt><dd>{household.notes}</dd></> : null}
          </dl>
        </section>
      ) : null}
    </SidePanel>
  );
}

// ── Replies: from "not invited yet" to "replied" ────────────────────────

function RepliesTab({
  toInvite, toChase, extraOf, today, openId, onOpen, onPreview, onInvited, onReminded, onCopyLink,
}: {
  toInvite: readonly Household[];
  toChase: readonly Household[];
  extraOf: (id: string) => HouseholdExtra;
  today: string;
  openId: string | null;
  onOpen: (id: string | null) => void;
  onPreview: (id: string) => void;
  onInvited: (household: Household) => void;
  onReminded: (household: Household) => void;
  onCopyLink: (household: Household) => void;
}) {
  const { PARTNERS, PARTNER_IDS, GUESTS_SAMPLE } = useWedding();
  const [who, setWho] = useState<"both" | PartnerId>("both");
  const mine = (list: readonly Household[]) => who === "both" ? list : list.filter((h) => extraOf(h.id).lookingAfter === who);
  const count = (partner: PartnerId) => [...toInvite, ...toChase].filter((h) => extraOf(h.id).lookingAfter === partner).length;
  const waitingPeople = toChase.reduce((n, h) => n + h.guests.filter((g) => g.rsvp === "awaiting").length, 0);
  const daysLeft = GUESTS_SAMPLE.replyBy ? daysBetween(today, GUESTS_SAMPLE.replyBy) : null;
  const chase = mine(toChase), invite = mine(toInvite);
  const example = toChase[0] ?? toInvite[0];

  if (!example) return <p className={styles.allIn}>Everyone has replied. Nothing left to chase.</p>;
  return (
    <>
      <div className={styles.repliesHead}>
        <div>
          <h2 className={styles.sectionTitle}>
            {daysLeft !== null && daysLeft < 0 ? `${people(toChase.length, "household is", "households are")} past the reply-by date` : "Who still needs to reply?"}
          </h2>
          <p className={styles.sectionSub}>
            {people(waitingPeople)} in {people(toChase.length, "household", "households")} {waitingPeople === 1 ? "has" : "have"} been invited and {waitingPeople === 1 ? "hasn’t" : "haven’t"} replied.
            {GUESTS_SAMPLE.replyBy && daysLeft !== null ? <>{" "}Reply by {longDate(GUESTS_SAMPLE.replyBy)}{daysLeft >= 0 ? `, ${people(daysLeft, "day", "days").replace(" ", "\u00a0")}\u00a0away.` : "."}</> : null}
          </p>
        </div>
        <div className={ui.segmented} role="group" aria-label="Whose to chase">
          <button type="button" aria-pressed={who === "both"} onClick={() => setWho("both")}>Both of us</button>
          {PARTNER_IDS.map((partner) => (
            <button key={partner} type="button" aria-pressed={who === partner} onClick={() => setWho(partner)}>
              <PartnerAvatar partner={partner} /> {PARTNERS[partner].name} · {count(partner)}
            </button>
          ))}
        </div>
      </div>

      {chase.length ? (
        <>
          <h3 className={ui.groupLabel}>No reply yet</h3>
          <div className={ui.list}>
            {chase.map((household) => {
              const extra = extraOf(household.id);
              const waiting = household.guests.filter((g) => g.rsvp === "awaiting").length;
              return (
                <div key={household.id} className={styles.chaseRow} data-current={openId === household.id}>
                  <button type="button" className={styles.chaseName} data-household={household.id} onClick={() => onOpen(openId === household.id ? null : household.id)}>
                    <span className={ui.rowTitle}>{household.name}</span>
                    <span className={ui.rowSub}>{people(waiting)} to hear from · {whenWord(household)}</span>
                  </button>
                  <span className={styles.who}><PartnerAvatar partner={extra.lookingAfter} /> {PARTNERS[extra.lookingAfter].name}</span>
                  <span className={styles.reminded}>{extra.lastReminder === today ? "Reminded today" : extra.lastReminder ? `Reminded ${shortDate(extra.lastReminder)}` : "No reminder yet"}</span>
                  <span className={styles.rowActions}>
                    <button type="button" className={`${ui.btn} ${ui.btnSmall}`} onClick={() => onReminded(household)}>Copy a reminder</button>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : null}

      {invite.length ? (
        <>
          <h3 className={ui.groupLabel}>Still to invite</h3>
          <div className={ui.list}>
            {invite.map((household) => {
              const extra = extraOf(household.id);
              return (
                <div key={household.id} className={styles.chaseRow} data-current={openId === household.id}>
                  <button type="button" className={styles.chaseName} data-household={household.id} onClick={() => onOpen(openId === household.id ? null : household.id)}>
                    <span className={ui.rowTitle}>{household.name}</span>
                    <span className={ui.rowSub}>{people(household.guests.length)} · {whenWord(household)}</span>
                  </button>
                  <span className={styles.who}><PartnerAvatar partner={extra.lookingAfter} /> {PARTNERS[extra.lookingAfter].name}</span>
                  <span className={styles.reminded}>Link not sent</span>
                  <span className={styles.rowActions}>
                    <button type="button" className={`${ui.btn} ${ui.btnSmall}`} onClick={() => onCopyLink(household)}>Copy link</button>
                    <button type="button" className={ui.ghostBtn} onClick={() => onInvited(household)}>Mark as invited</button>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : null}

      {chase.length === 0 && invite.length === 0 && who !== "both" ? <p className={styles.allIn}>Nothing here for {PARTNERS[who].name}.</p> : null}

      <div className={`${ui.note} ${styles.linkNote}`}>
        <div>
          <strong>Guests reply on their own link.</strong> Each household has one. Send it by text, WhatsApp or email, or print it on the invitation. You can always record a reply yourself.
        </div>
        <button type="button" className={`${ui.btn} ${ui.btnSmall}`} onClick={() => onPreview(example.id)}>See what guests see</button>
      </div>
    </>
  );
}

// ── Numbers: what the venue and caterer need ────────────────────────────

/** The day as guests read it on their link. */
type Day = Readonly<{ replyBy: string | null; venue: string | null; place: string | null; ceremony: string | null; evening: string | null }>;

function DayForm({ day, onDay }: Readonly<{ day: Day; onDay: (key: keyof Day, value: string | null) => void }>) {
  const field = (key: keyof Day, label: string, placeholder: string, type: "text" | "date" = "text") => (
    <label className={ui.field} key={key}>
      {label}
      <input
        className={ui.input}
        type={type}
        placeholder={placeholder}
        defaultValue={day[key] ?? ""}
        maxLength={80}
        onBlur={(event) => onDay(key, event.target.value.trim() || null)}
      />
    </label>
  );
  return (
    <section className={styles.dayForm} aria-labelledby="guests-day-title">
      <h3 id="guests-day-title" className={styles.blockTitle}>What their link says</h3>
      <p className={styles.quiet}>Guests see these on their reply page. Leave any blank.</p>
      {field("venue", "Venue", "The Orchard")}
      {field("place", "Where", "Co. Wicklow")}
      <div className={styles.dayPair}>
        {field("ceremony", "Ceremony", "2 o’clock")}
        {field("evening", "Evening", "8 o’clock")}
      </div>
      {field("replyBy", "Reply by", "", "date")}
    </section>
  );
}

function NumbersTab({
  households, totals, mealsOn, onMealsOn, dinnerPlaces, onDinnerPlaces, onOpen, onPreview, day, onDay,
}: {
  day: Day;
  onDay: (key: keyof Day, value: string | null) => void;
  households: readonly Household[];
  totals: Tally;
  mealsOn: boolean;
  onMealsOn: (value: boolean) => void;
  dinnerPlaces: number | null;
  onDinnerPlaces: (value: number | null) => void;
  onOpen: (householdId: string) => void;
  onPreview: () => void;
}) {
  const dinnerAtMost = totals.dinner.coming + totals.dinner.waiting;
  const notAsked = { day: 0, evening: 0 };
  for (const h of households) {
    if (h.invitation === "not_sent" && h.guests.every((g) => g.rsvp === "awaiting")) notAsked[h.invitedTo === "day" ? "day" : "evening"] += h.guests.length;
  }
  const venueNumber = dinnerAtMost + COUPLE_SIZE;
  const eveningAtMost = totals.evening.coming + totals.evening.waiting;
  const dinnerComing = households.filter((h) => h.invitedTo === "day").flatMap((h) => h.guests.filter((g) => g.rsvp === "attending").map((g) => ({ guest: g, household: h })));
  const meals = MEAL_VALUES.map((meal) => ({ meal, count: dinnerComing.filter((x) => x.guest.meal === meal).length })).filter((m) => m.count > 0 && m.meal !== "not_provided");
  const missing = dinnerComing.filter((x) => x.guest.meal === "not_provided");
  const dietary = households.flatMap((h) => h.guests.filter((g) => g.rsvp === "attending" && g.dietary?.trim()).map((g) => ({ guest: g, household: h })));
  const free = dinnerPlaces === null ? null : dinnerPlaces - venueNumber;
  return (
    <div className={styles.numbers}>
      <div>
        <p className={styles.venueLine}>
          <strong>Tell the venue {venueNumber} for dinner.</strong>{" "}
          That’s {dinnerAtMost} guests at most, plus the two of you.{dinnerPlaces !== null ? ` The venue seats ${dinnerPlaces}.` : ""}
        </p>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th scope="col">When</th><th scope="col">Coming</th><th scope="col">No reply</th><th scope="col">Not invited</th><th scope="col">At most</th></tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Dinner</th><td>{totals.dinner.coming}</td><td>{totals.dinner.waiting - notAsked.day}</td><td>{notAsked.day}</td>
                <td>{dinnerAtMost}</td>
              </tr>
              <tr><th scope="row">Evening only, after dinner</th><td>{totals.evening.coming}</td><td>{totals.evening.waiting - notAsked.evening}</td><td>{notAsked.evening}</td><td>{eveningAtMost}</td></tr>
              <tr className={styles.totalRow}><th scope="row">Everyone, day and evening</th><td>{totals.coming}</td><td>{totals.waiting - totals.notInvited}</td><td>{totals.notInvited}</td><td>{dinnerAtMost + eveningAtMost}</td></tr>
            </tbody>
          </table>
        </div>
        <p className={styles.tableNote}>
          “At most” is everyone coming, everyone yet to reply and everyone you have still to invite. With the {totals.notComing} not coming, that is all {totals.people} on your list.
          {free !== null && free < 0 ? <strong> With the two of you, that’s {people(-free, "place", "places")} more than the venue seats.</strong> : null}
        </p>
        <label className={styles.placesLine} htmlFor="guests-places">
          The venue seats
          <input
            id="guests-places"
            className={`${ui.input} ${styles.placesInput}`}
            inputMode="numeric"
            value={dinnerPlaces ?? ""}
            placeholder="?"
            onChange={(event) => { const n = Number.parseInt(event.target.value, 10); onDinnerPlaces(Number.isFinite(n) ? n : null); }}
          />
          for dinner
        </label>

        <div className={styles.twoUp}>
          <section>
            <div className={styles.blockHead}>
              <h3 className={styles.blockTitle}>Meals for dinner</h3>
              <label className={styles.switch}>
                <input type="checkbox" checked={mealsOn} onChange={(event) => onMealsOn(event.target.checked)} />
                <span>We’re offering a choice</span>
              </label>
            </div>
            {mealsOn ? (
              <>
                <ul className={styles.kv}>
                  {meals.map(({ meal, count }) => <li key={meal}><span>{MEAL_WORD[meal]}</span><b>{count}</b></li>)}
                  {missing.length ? <li className={styles.kvWarn}><span>Still to choose</span><b>{missing.length}</b></li> : null}
                </ul>
                {missing.length ? (
                  <button type="button" className={ui.linkBtn} onClick={() => onOpen(missing[0]!.household.id)}>
                    {missing.length === 1 ? `Choose a meal for ${personName(missing[0]!.guest, missing[0]!.household.guests)}` : `Choose meals for ${missing.length} guests`}
                  </button>
                ) : null}
              </>
            ) : <p className={styles.quiet}>Everyone gets the same meal. Dietary needs are still asked for.</p>}
          </section>
          <section>
            <div className={styles.blockHead}><h3 className={styles.blockTitle}>Dietary needs</h3></div>
            {dietary.length ? (
              <ul className={styles.dietList}>
                {dietary.map(({ guest, household }) => (
                  <li key={guest.id}>
                    <button type="button" className={ui.linkBtn} onClick={() => onOpen(household.id)}>{personName(guest, household.guests)}</button>
                    <span>{guest.dietary}</span>
                  </li>
                ))}
              </ul>
            ) : <p className={styles.quiet}>None recorded so far.</p>}
          </section>
        </div>
      </div>

      <aside className={styles.share}>
        <h3 className={styles.blockTitle}>Venue and caterer list</h3>
        <p className={styles.quiet}>Names of everyone coming, with meals and dietary needs. You see exactly what’s in it before it goes anywhere.</p>
        <ul className={styles.checks}>
          <li><ShellIcon.checkCircle /> Everyone who’s coming, by name</li>
          <li><ShellIcon.checkCircle /> {mealsOn ? "Meal choices and dietary needs" : "Dietary needs"}</li>
          <li data-off="true"><ShellIcon.close /> Never contact details or your notes</li>
        </ul>
        <button type="button" className={ui.btn} onClick={onPreview}>Preview the list</button>
        <DayForm day={day} onDay={onDay} />
      </aside>
    </div>
  );
}

function VenueList({ open, households, mealsOn, projectName, weddingDate, onClose }: { open: boolean; households: readonly Household[]; mealsOn: boolean; projectName: string; weddingDate: string | null; onClose: () => void }) {
  const { COUPLE, DAY_SAMPLE, sample } = useWedding();
  const rows = households
    .flatMap((h) => h.guests.filter((g) => g.rsvp === "attending").map((g) => ({ guest: g, household: h })))
    .sort((a, b) => (a.guest.lastName ?? a.household.name).localeCompare(b.guest.lastName ?? b.household.name, "en-IE"));
  const copy = useCopy();
  const dinner = dinnerCount(households);
  // Allergies first, so the kitchen cannot miss them.
  const needs = rows.filter(({ guest }) => guest.dietary).sort((a, b) => Number(/allerg|coeliac/i.test(b.guest.dietary ?? "")) - Number(/allerg|coeliac/i.test(a.guest.dietary ?? "")));
  return (
    <SuiteDialog
      open={open}
      onClose={onClose}
      width={680}
      title="Venue and caterer list"
      sub={`${projectName} · This is everything they will see.`}
      footer={<>
        {sample ? <>
          <span className={ui.dialogNote}>Downloads are switched off in this sample.</span>
          <button type="button" className={ui.btn} disabled>Download PDF</button>
          <button type="button" className={ui.btnPrimary} onClick={() => copy("https://signalstudio.ie/list/mara-finn-7f3k", "Link copied. Anyone with it sees the latest list.")}>Copy a link</button>
        </> : <>
          <span className={ui.dialogNote}>Only guests who are coming. No contact details.</span>
          <button type="button" className={ui.btnPrimary} onClick={() => downloadCaterer(households, mealsOn, projectName)}>Download spreadsheet</button>
        </>}
      </>}
    >
      <div className={styles.sheet}>
      <PaperSprig corner="top" />
      <PaperSprig corner="foot" />
      <header className={styles.sheetHead}>
        <p className={styles.sheetEyebrow}>The guest list for the wedding of</p>
        <p className={styles.sheetNames}><CoupleNames joiner={<span>&amp;</span>} /></p>
        <span className={styles.sheetRule} aria-hidden />
        {weddingDate ? <p className={styles.sheetWhen}>{new Intl.DateTimeFormat("en-IE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${weddingDate}T00:00:00Z`)).replace(",", "")}{where(DAY_SAMPLE) ? ` · ${where(DAY_SAMPLE)}` : ""}</p> : null}
      </header>
      <p className={styles.sheetBasis}>
        Up to {dinner.places} for dinner: {dinner.coming} guests confirmed, plus {COUPLE}, and {dinner.noReply} more who may yet say yes. {rows.length} guests confirmed in all, with the evening.
      </p>
      {needs.length ? (
        <section className={styles.sheetNeeds} aria-label="Dietary needs and allergies">
          <h3>Dietary needs and allergies</h3>
          <ul>{needs.map(({ guest, household }) => <li key={guest.id}><strong>{personName(guest, household.guests)}</strong> {guest.dietary}</li>)}</ul>
        </section>
      ) : null}
      <table className={`${styles.table} ${styles.venueTable}`}>
        <thead><tr><th scope="col">Guest</th><th scope="col">When</th>{mealsOn ? <th scope="col">Meal</th> : null}<th scope="col">Dietary needs</th></tr></thead>
        <tbody>
          {rows.map(({ guest, household }) => (
            <tr key={guest.id}>
              <th scope="row">{personName(guest, household.guests)}{guest.isChild ? " (child)" : ""}</th>
              <td>{whenWord(household)}</td>
              {mealsOn ? <td>{household.invitedTo === "day" ? MEAL_WORD[guest.meal] : ""}</td> : null}
              <td>{guest.dietary ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </SuiteDialog>
  );
}

// ── What a guest sees on their link ─────────────────────────────────────

/** "Seán and Holly", "Gráinne, Tadhg, Rían and Saoirse". */
/** "The Orchard, Co. Wicklow", or whichever half is known, or nothing. */
const where = (day: Readonly<{ venue: string | null; place: string | null }>): string => [day.venue, day.place].filter(Boolean).join(", ");

/** "Mara & Finn", or one name while a partner hasn't joined yet. */
function CoupleNames({ joiner = <i>&amp;</i> }: { joiner?: ReactNode }) {
  const { PARTNERS, PARTNER_IDS } = useWedding();
  const [one, two] = PARTNER_IDS;
  return <>{PARTNERS[one!]?.name}{two ? <> {joiner} {PARTNERS[two]?.name}</> : null}</>;
}

/** The caterer's spreadsheet: attending guests, meals when asked, dietary needs, never contact details. */
function downloadCaterer(households: readonly Household[], mealsOn: boolean, projectName: string) {
  const csv = catererCsv(households, { meal: mealsOn, dietary: true, household: true });
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${projectName.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "wedding"}-guest-list.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function GuestReplyDialog({
  household, weddingDate, mealsOn, day, onSend, onClose,
}: {
  household: Household;
  weddingDate: string | null;
  mealsOn: boolean;
  day: Day;
  onSend: (guests: readonly Guest[]) => void;
  onClose: () => void;
}) {
  const { PARTNERS, PARTNER_IDS } = useWedding();
  const data = replyDataFromHousehold(household, {
    couple: PARTNER_IDS.flatMap((id) => { const p = PARTNERS[id]; return p && !p.unnamed ? [p.name] : []; }), date: weddingDate,
    venue: day.venue, place: day.place, ceremonyTime: day.ceremony, eveningTime: day.evening,
    replyBy: day.replyBy, mealsOn,
  });
  return (
    <SuiteDialog
      open
      onClose={onClose}
      width={560}
      title="What guests see"
      sub={`${household.name}, on their own link. A preview: nothing is sent to them.`}
    >
      <div className={`${m4Sheet} ${replyStyles.preview}`}>
        <ReplyPage
          data={data}
          mode="preview"
          onClose={onClose}
          onSend={async (submission) => {
            const byId = new Map(submission.answers.map((a) => [a.guestId, a]));
            onSend(household.guests.map((g) => {
              const a = byId.get(g.id);
              if (!a) return g;
              const [first, ...rest] = (a.name ?? "").split(/\s+/);
              return { ...g, rsvp: a.rsvp, meal: a.meal ?? g.meal, dietary: a.dietary ?? null, ...(!g.firstName && first ? { firstName: first, lastName: rest.join(" ") || null } : {}) };
            }));
            return { ok: true, changed: true };
          }}
        />
      </div>
    </SuiteDialog>
  );
}
