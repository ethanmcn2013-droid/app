"use client";

import { useId, useRef, useState, useEffect, useSyncExternalStore, useTransition } from "react";
import { useToast } from "@/components/primitives/toast";
import { Dialog } from "@/components/primitives/dialog";
import {
  publishWorkspaceAction,
  unpublishWorkspaceAction,
  updateWorkspaceAction,
} from "@/server/actions/settings";
import {
  SEGMENTS,
  SEGMENT_ORDER,
  isPrimaryUseCase,
  type PrimaryUseCase,
} from "@/lib/onboarding/segments";
import { createRetainedSubmission } from "@/lib/onboarding/retained-submission";
import type { UpdateSegmentInput } from "@/server/actions/onboarding";
import { updateSegmentAction } from "@/server/actions/onboarding";
import { SETTINGS_CURRENCY_ANCHOR, TASKS_PUBLIC_DOMAIN, WEDDING_DATE_PAGE, WEDDING_MONEY_APP_PATH } from "@/lib/product-urls";
import { formatLongDay } from "@/lib/home/home-words";
import { isWeddingWorkspace } from "@/lib/wedding/is-wedding";
import { WeddingLink } from "@/components/app/wedding-link";
import { SectionHeader } from "../settings-app";
import {
  COUPLE_CURRENCIES,
  DEFAULT_CURRENCY,
  currencyLabel,
  currencySign,
  formatCents,
  isCoupleCurrency,
  type ProjectCurrency,
} from "@/lib/money";
import {
  setProjectBudgetAction,
  setProjectCurrencyAction,
} from "@/server/actions/settings";
import type { SettingsWorkspace } from "../settings-app";
import { LeavesWedding } from "./leaves-wedding";
import {
  Badge,
  Callout,
  OptionCard,
  DialogBody,
  Hint,
  Select,
  SettingsGroup,
  SettingsRow,
  cx,
  ui,
} from "../settings-ui";
import { APP_LOCALE } from "@/lib/locale";


const subscribeNever = () => () => {};

function fmtDate(iso: string | null, serverSnapshot = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString(APP_LOCALE, {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(serverSnapshot ? { timeZone: "UTC" } : {}),
  });
}

/** Who sets the wedding's date: the person reading this, only the owner, or nobody while the wedding is archived. */
export type WeddingDaySetBy = "you" | "owner" | "nobody";

export function WorkspaceSection({
  workspace,
  myRole,
  isWeddingProject = false,
  weddingDay = null,
  weddingDaySetBy = "owner",
}: {
  workspace: SettingsWorkspace | null;
  myRole: "owner" | "member" | "none";
  /** A wedding keeps its budget in Money, so there is none to set here. */
  isWeddingProject?: boolean;
  /** Shown here and set in one place, where every page leads. */
  weddingDay?: string | null;
  /** The way there is shown to nobody who finds nothing to press. */
  weddingDaySetBy?: WeddingDaySetBy;
}) {
  // Both server rendering and the first hydration pass use the same locale
  // and timezone. Afterwards the client snapshot honours the viewer's locale.
  const createdDate = useSyncExternalStore(
    subscribeNever,
    () => fmtDate(workspace?.createdAt ?? null),
    () => fmtDate(workspace?.createdAt ?? null, true),
  );
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(workspace?.name ?? "");
  const [previousName, setPreviousName] = useState(workspace?.name);
  const [segmentConfirm, setSegmentConfirm] = useState<PrimaryUseCase | null>(
    null,
  );
  const [reseedingSegment, setReseedingSegment] = useState<PrimaryUseCase | null>(
    null,
  );
  const [failedSegment, setFailedSegment] = useState<Omit<UpdateSegmentInput, "requestId"> | null>(null);
  const segmentSubmissions = useRef<ReturnType<typeof createRetainedSubmission<Omit<UpdateSegmentInput, "requestId">>> | null>(null);
  useEffect(() => {
    if (!workspace?.id) return;
    const controller = createRetainedSubmission<Omit<UpdateSegmentInput, "requestId">>(workspace.id);
    segmentSubmissions.current = controller;
    return () => controller.dispose();
  }, [workspace?.id]);
  const inputRef = useRef<HTMLInputElement>(null);
  const canEdit = myRole === "owner";
  const [currencyValue, setCurrencyValue] = useState<ProjectCurrency>(workspace?.currency ?? DEFAULT_CURRENCY);
  const [budgetValue, setBudgetValue] = useState<number | null>(workspace?.budgetCents ?? null);
  const [budgetDraft, setBudgetDraft] = useState(
    workspace?.budgetCents != null ? String(Math.round(workspace.budgetCents / 100)) : "",
  );
  const [moneyPending, startMoneyTransition] = useTransition();
  const ids = useId();
  const nameId = `${ids}-name`;
  const budgetId = `${ids}-budget`;

  // Money links to this field. The section can arrive after the browser has
  // looked for the anchor, so it finds its own way there.
  useEffect(() => {
    if (window.location.hash !== `#${SETTINGS_CURRENCY_ANCHOR}`) return;
    const field = document.getElementById(SETTINGS_CURRENCY_ANCHOR);
    field?.scrollIntoView({ block: "center" });
    field?.focus({ preventScroll: true });
  }, []);

  function commitCurrency(next: string) {
    if (!isCoupleCurrency(next) || next === currencyValue) return;
    const previous = currencyValue;
    setCurrencyValue(next);
    startMoneyTransition(async () => {
      try {
        await setProjectCurrencyAction(next, workspace?.id);
      } catch {
        setCurrencyValue(previous);
        toast("Couldn’t save the currency", { tone: "error", body: "Nothing has changed. Try again in a moment." });
      }
    });
  }

  function commitBudget() {
    const trimmed = budgetDraft.trim();
    const cents = trimmed === "" ? null : Number(trimmed) * 100;
    if (cents !== null && (!Number.isInteger(cents) || cents < 0)) {
      setBudgetDraft(budgetValue != null ? String(Math.round(budgetValue / 100)) : "");
      return;
    }
    if (cents === budgetValue) return;
    const previous = budgetValue;
    setBudgetValue(cents);
    startMoneyTransition(async () => {
      try {
        await setProjectBudgetAction(cents, workspace?.id);
      } catch {
        setBudgetValue(previous);
        setBudgetDraft(previous != null ? String(Math.round(previous / 100)) : "");
      }
    });
  }
  const currentSegment =
    workspace?.primaryUseCase && isPrimaryUseCase(workspace.primaryUseCase)
      ? workspace.primaryUseCase
      : null;

  // Keep local input in sync if a server revalidation changes the workspace.
  if (previousName !== workspace?.name) {
    setPreviousName(workspace?.name);
    setName(workspace?.name ?? "");
  }

  function commitName() {
    if (!workspace) return;
    const trimmed = name.trim();
    if (!trimmed || trimmed === workspace.name) return;
    startTransition(async () => {
      try {
        await updateWorkspaceAction({ name: trimmed, projectId: workspace?.id });
        toast("Project renamed", { tone: "success" });
      } catch (e) {
        toast("Couldn’t save", { tone: "error", body: (e as Error).message });
        setName(workspace.name);
      }
    });
  }

  function submitSegment(input: Omit<UpdateSegmentInput, "requestId">) {
    const controller = segmentSubmissions.current;
    if (!controller) return;
    setSegmentConfirm(null);
    if (input.reseed) setReseedingSegment(input.primaryUseCase);
    startTransition(async () => {
      try {
        if (await controller.run(input, updateSegmentAction)) {
          setFailedSegment(null);
          toast(`Now coordinating as ${SEGMENTS[input.primaryUseCase].label}`, {
            tone: "success",
            body: input.reseed
              ? SEGMENTS[input.primaryUseCase].templateId ? "Starter tasks added. Your existing tasks are kept." : "Board repopulated with new examples."
              : "Copy and examples will reflect your choice.",
          });
        }
      } catch {
        setFailedSegment(controller.retained() ?? input);
      } finally { setReseedingSegment(null); }
    });
  }
  function applySegment(next: PrimaryUseCase, reseed: boolean) {
    if (!workspace) return;
    submitSegment({ workspaceId: workspace.id, primaryUseCase: next, secondaryContext: workspace.secondaryContext ?? null, reseed });
  }

  const about = `Name, ${isWeddingProject ? "date, currency" : "money"} and what this project is for.`;

  if (!workspace) {
    return (
      <div>
        <SectionHeader
          title="General"
          description={about}
        />
        <Callout>This project could not be loaded. Refresh the page to try again.</Callout>
      </div>
    );
  }

  const segmentLocked = failedSegment?.workspaceId === workspace.id;
  const nameStatus = pending
    ? "Saving…"
    : canEdit
      ? "Saves when you press Enter or click away."
      : "Only the owner can rename it.";
  const currencyStatus = moneyPending
    ? "Saving…"
    : canEdit
      ? "This changes the sign, never the amounts."
      : "Only the owner can change this.";
  const budgetStatus = moneyPending
    ? "Saving…"
    : budgetValue != null
      ? `Budget ${formatCents(budgetValue, currencyValue)}`
      : canEdit
        ? "Blank means no budget line."
        : "Only the owner can change this.";

  // Chosen here and nowhere else, for Tasks and the Wedding hub alike.
  const currencyRow = (
    <SettingsRow
      label="Currency"
      htmlFor={SETTINGS_CURRENCY_ANCHOR}
      description={isWeddingProject
        ? <>For every amount in Tasks and Money. Your budget is in <WeddingLink page={WEDDING_MONEY_APP_PATH} className={ui.link}>Money</WeddingLink>.</>
        : "For every amount in Tasks."}
    >
      <div className="flex w-full flex-col gap-1.5 sm:w-[300px]">
        <Select
          id={SETTINGS_CURRENCY_ANCHOR}
          aria-describedby={`${SETTINGS_CURRENCY_ANCHOR}-status`}
          data-saves-itself=""
          wrapperClassName="w-full"
          disabled={!canEdit || moneyPending}
          onChange={(event) => commitCurrency(event.target.value)}
          value={currencyValue}
        >
          {COUPLE_CURRENCIES.map((code) => (
            <option key={code} value={code}>{currencyLabel(code)}</option>
          ))}
          {/* An older choice keeps its place until someone changes it. */}
          {isCoupleCurrency(currencyValue) ? null : (
            <option value={currencyValue}>{currencyLabel(currencyValue)}</option>
          )}
        </Select>
        <Hint id={`${SETTINGS_CURRENCY_ANCHOR}-status`}>{currencyStatus}</Hint>
      </div>
    </SettingsRow>
  );

  // What a change of type takes from a wedding: it is one by its type, and
  // without that Guests, Money, Seating and the guests' own links are gone.
  const segment = segmentConfirm ? SEGMENTS[segmentConfirm] : null;
  const leavesWedding = (templateId: string | null) => Boolean(isWeddingProject && segment
    && !isWeddingWorkspace({ contextType: workspace.contextType, activeDomain: segment.domainId, templateId }));
  const leaving = leavesWedding(workspace.templateId) ? "Either way" : segment && leavesWedding(segment.templateId) ? "If you re-seed" : null;

  return (
    <div>
      <SectionHeader
        title="General"
        description={about}
      />

      <SettingsGroup>
        <SettingsRow
          label="Name"
          htmlFor={nameId}
          description="Shown to your guests, in the sidebar, on share links and in the daily digest."
        >
          <div className="flex w-full flex-col gap-1.5 sm:w-[300px] sm:min-w-[300px]">
            <input
              id={nameId}
              ref={inputRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  inputRef.current?.blur();
                }
              }}
              onBlur={commitName}
              data-saves-on-leave=""
              disabled={!canEdit || pending}
              aria-describedby={`${nameId}-status`}
              className={ui.input}
            />
            <Hint id={`${nameId}-status`}>{nameStatus}</Hint>
          </div>
        </SettingsRow>
        {isWeddingProject ? (
          <SettingsRow label="Wedding day" description="Home, Calendar, Timeline and the Wedding hub all go by this date.">
            <div className={weddingDaySetBy === "you" ? "sm:text-right" : "flex w-full flex-col gap-1.5 sm:w-[300px] sm:min-w-[300px]"}>
              <p className="text-[13.5px] text-[color:var(--v3-text)]">
                {weddingDay ? `${formatLongDay(weddingDay)} ${weddingDay.slice(0, 4)}` : "No date yet"}
                {weddingDaySetBy === "you" ? (
                  <WeddingLink page={WEDDING_DATE_PAGE} className={`${ui.link} ml-3`} aria-label={weddingDay ? "Change the wedding day" : "Set the wedding day"}>{weddingDay ? "Change" : "Set it"}</WeddingLink>
                ) : null}
              </p>
              {weddingDaySetBy === "owner" ? <Hint>Only the owner can change this.</Hint> : null}
            </div>
          </SettingsRow>
        ) : null}
        {isWeddingProject ? currencyRow : null}
      </SettingsGroup>

      {/* Money, narrowly (T·124): one currency and one operator budget.
          Neither is ever on share, print, embed or the public page. A wedding
          has one budget, the one in Money, so it is never asked for a second. */}
      {isWeddingProject ? null : <SettingsGroup title="Money">
        {currencyRow}
        <SettingsRow
          label="Budget"
          htmlFor={budgetId}
          description="The amount you are working to, in whole units."
        >
          <div className="flex w-full flex-col gap-1.5 sm:w-[300px]">
            <div className="relative">
              <span
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-[color:var(--v3-text-3)]"
              >
                {currencySign(currencyValue)}
              </span>
              <input
                id={budgetId}
                className={cx(ui.input, "tabular-nums", currencySign(currencyValue).length > 1 ? "pl-[46px]" : "pl-[28px]")}
                disabled={!canEdit || moneyPending}
                inputMode="numeric"
                onBlur={commitBudget}
                data-saves-on-leave=""
                onChange={(event) => setBudgetDraft(event.target.value.replace(/[^0-9]/g, ""))}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    (event.target as HTMLInputElement).blur();
                  }
                }}
                placeholder="No budget"
                aria-describedby={`${budgetId}-status`}
                value={budgetDraft}
              />
            </div>
            <Hint id={`${budgetId}-status`}>{budgetStatus}</Hint>
          </div>
        </SettingsRow>
      </SettingsGroup>}

      {segmentLocked && failedSegment ? (
        <div className="mt-[32px]">
          <Callout tone="warning" role="alert">
            <p className="font-medium text-[color:var(--v3-text)]">We couldn’t confirm this change.</p>
            {failedSegment.reseed && !SEGMENTS[failedSegment.primaryUseCase].templateId ? (
              <>
                <p className="mt-1.5">Check your project before starting this pack again. Retrying a reset could replace your work.</p>
                <details className="mt-3 text-[12px] text-[color:var(--v3-text-2)]"><summary className="cursor-pointer">Setup details for recovery</summary><pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11.5px]">{JSON.stringify({ version: 1, ...failedSegment }, null, 2)}</pre></details>
              </>
            ) : (
              <>
                <p className="mt-1.5">Try the same change again. Any starter tasks already added will be kept.</p>
                <button type="button" disabled={pending} onClick={() => submitSegment(failedSegment)} className={cx(ui.primary, "mt-3")}>{pending ? "Checking change…" : "Try again"}</button>
              </>
            )}
          </Callout>
        </div>
      ) : null}

      {/* Coordination type */}
      <SettingsGroup
        bare
        title="What you’re coordinating"
        description="Changes the copy and suggested examples. You choose whether your tasks stay when you switch."
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {SEGMENT_ORDER.map((id) => {
            const seg = SEGMENTS[id];
            return (
              <OptionCard
                key={id}
                label={seg.label}
                description={seg.description}
                active={currentSegment === id}
                working={reseedingSegment === id ? "Updating…" : null}
                canEdit={canEdit}
                disabled={!canEdit || pending || currentSegment === id || segmentLocked}
                onClick={() => setSegmentConfirm(id)}
              />
            );
          })}
        </div>
      </SettingsGroup>

      {/* The Starter pack switch deletes every task, so it lives in Danger
          zone now (live QA S6), with the other changes that remove work. */}

      {/* Publish */}
      <PublishBlock
        workspace={workspace}
        canEdit={canEdit}
      />

      {/* Metadata */}
      <SettingsGroup
        title="Details"
        description="For the record. None of this can be edited."
      >
        <dl className="divide-y divide-[color:var(--v3-border)]">
          <Meta label="Project ID" value={workspace.id} mono />
          <Meta label="URL slug" value={workspace.slug} mono />
          <Meta label="Created" value={createdDate} />
        </dl>
      </SettingsGroup>

      <Dialog
        open={segmentConfirm !== null}
        onClose={() => setSegmentConfirm(null)}
        labelledBy="segment-confirm-title"
        width={440}
      >
        <DialogBody
          titleId="segment-confirm-title"
          title={<>Switch to {segmentConfirm ? SEGMENTS[segmentConfirm].label : ""}?</>}
          actions={
            <>
              <button
                type="button"
                onClick={() => setSegmentConfirm(null)}
                className={ui.ghost}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  segmentConfirm && applySegment(segmentConfirm, false)
                }
                className={ui.button}
              >
                Update only
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  segmentConfirm && applySegment(segmentConfirm, true)
                }
                className={ui.primary}
              >
                Re-seed project
              </button>
            </>
          }
        >
          Update only changes copy and examples. {segment?.templateId
            ? "Re-seed adds another set of starter tasks and keeps your existing tasks."
            : "Re-seed replaces tasks with new starters for this coordination type."}
          {leaving ? <LeavesWedding when={leaving} /> : null}
        </DialogBody>
      </Dialog>

    </div>
  );
}

function PublishBlock({
  workspace,
  canEdit,
}: {
  workspace: SettingsWorkspace;
  canEdit: boolean;
}) {
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);
  const isPublished = workspace.publishedAt !== null;

  function publish() {
    startTransition(async () => {
      try {
        await publishWorkspaceAction(workspace.id);
        toast("Project published", {
          tone: "success",
          body: "Anyone with the link can read it. Search engines are asked not to list it.",
        });
      } catch (e) {
        toast("Couldn’t publish", {
          tone: "error",
          body: (e as Error).message,
        });
      }
    });
  }

  function unpublish() {
    startTransition(async () => {
      try {
        await unpublishWorkspaceAction(workspace.id);
        toast("Project unpublished", {
          tone: "info",
          body: "The public link returns 404 again.",
        });
      } catch (e) {
        toast("Couldn’t unpublish", {
          tone: "error",
          body: (e as Error).message,
        });
      }
    });
  }

  async function copyLink() {
    const url = `${window.location.origin}/p/${workspace.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Couldn’t copy", { tone: "error" });
    }
  }

  return (
    <SettingsGroup
      title="Publish to the web"
      description={
        <>
          A read-only copy of this project at{" "}
          <code className={ui.code}>{TASKS_PUBLIC_DOMAIN}/p/{workspace.slug}</code>.
          Anyone with the link can see your tasks and lanes, with no sign-in.
          It looks like a website, not the app.
        </>
      }
    >
      {isPublished ? (
        <>
          <SettingsRow
            label="Published"
            meta={<Badge tone="success">Live</Badge>}
            description={`Public since ${fmtDate(workspace.publishedAt)}.`}
          >
            <button
              type="button"
              onClick={unpublish}
              disabled={!canEdit || pending}
              className={ui.danger}
            >
              {pending ? "Unpublishing…" : "Unpublish"}
            </button>
          </SettingsRow>
          <SettingsRow
            label="Public link"
            description={<code className={cx(ui.code, "break-all")}>/p/{workspace.slug}</code>}
          >
            <button
              type="button"
              onClick={copyLink}
              disabled={pending}
              className={ui.button}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
            <a
              href={`/p/${workspace.slug}`}
              target="_blank"
              rel="noreferrer"
              className={ui.button}
            >
              Open
            </a>
          </SettingsRow>
        </>
      ) : (
        <>
          {/* D-033 (R-031 option B) requires the publish confirmation to state
              plainly what publishing does. Until 2026-08-03 this was one button
              whose caption never mentioned search engines or what ends up on
              the page. Every line below is a fact about the shipped behaviour;
              none of it sells the feature. */}
          <div className="px-4 py-4 md:px-5">
            <p className="text-[13px] font-medium text-[color:var(--v3-text)]">Before you publish</p>
            <ul className="mt-2 space-y-1.5 text-[12.5px] leading-[1.5] text-[color:var(--v3-text-2)]">
              {[
                "Anyone who has the link can open the page. There is no sign-in and no account.",
                "Your task titles and tags are on the page. Any names you wrote into them are on the page too.",
                "Search engines are asked not to list this page. That is a request they usually honour, not a lock.",
                "You can unpublish whenever you want. The link then returns a not-found page. Copies other people already saved stay with them.",
              ].map((line) => (
                <li key={line} className="flex gap-2.5">
                  <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[var(--v3-text-3)]" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <SettingsRow
            label="Private"
            meta={<Badge>Members only</Badge>}
            description="This project is private. Only members can see it."
          >
            <button
              type="button"
              onClick={publish}
              disabled={!canEdit || pending}
              className={ui.button}
            >
              {pending ? "Publishing…" : "Publish project"}
            </button>
          </SettingsRow>
        </>
      )}

      {!canEdit ? (
        <div className="px-4 py-3 md:px-5">
          <Hint>Only the owner can publish or unpublish.</Hint>
        </div>
      ) : null}
    </SettingsGroup>
  );
}

function Meta({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6 md:px-5">
      <dt className="text-[13px] text-[color:var(--v3-text-2)]">
        {label}
      </dt>
      <dd
        className={
          "min-w-0 text-[13px] text-[color:var(--v3-text)] sm:text-right " +
          (mono ? "break-all font-mono text-[12.5px]" : "tabular-nums")
        }
      >
        {value}
      </dd>
    </div>
  );
}
