"use client";

import Link from "next/link";
import { startTransition, useActionState, type FormEvent } from "react";
import {
  connectSuiteWorkspaceAction,
  createAudiencePublicationAction,
  publishAudiencePublicationAction,
  refreshAudienceDivergenceAction,
  revokeAudienceShareAction,
  rotateAudienceShareAction,
  unpublishAudiencePublicationAction,
  updateAudiencePrimaryDateAction,
  updateAudiencePublicationItemAction,
  type AudienceActionState,
} from "@/modules/timeline/server/actions/audience-timeline";
import type { AudienceOwnerPublication } from "@/modules/timeline/server/audience-timeline";
import type {
  AudienceItemState,
  AudienceKind,
} from "@/modules/timeline/lib/audience-timeline";
import {
  audienceKindLabel,
  calendarDateLabel,
  effectivePublicationState,
  publicationStateLabel,
} from "@/modules/timeline/lib/format";
import { viewerCountSummary } from "@/modules/timeline/lib/viewer-count";
import {
  MILESTONE_STATE_LABELS,
  MILESTONE_STATE_OPTIONS,
} from "@/modules/timeline/lib/vocabulary";
import {
  ActionNotice,
  ArmedSubmitButton,
  ShareReceipt,
  fieldClass,
  primaryButton,
  quietButton,
} from "./share-controls";

const INITIAL: AudienceActionState = { status: "idle" };

type SourceNode = Readonly<{
  id: string;
  title: string;
  targetDate: string | null;
  lane: string;
  audienceState: AudienceItemState;
}>;

export function AudienceManager({
  workspaceSlug,
  suiteWorkspaceId,
  workspaceName,
  enabled,
  sourceNodes,
  publications,
  defaultLabel,
  defaultAudienceKind = "module",
  projectName,
  projectSlug,
  contextQuery = "",
}: {
  workspaceSlug: string;
  suiteWorkspaceId: string | null;
  workspaceName: string;
  enabled: boolean;
  sourceNodes: readonly SourceNode[];
  publications: readonly AudienceOwnerPublication[];
  defaultLabel?: string;
  /** Derived from the Project's current type: a wedding offers Couple first. */
  defaultAudienceKind?: AudienceKind;
  projectName?: string;
  projectSlug?: string;
  /**
   * The resolved `?workspaceId=…` query of the page that rendered this
   * manager. The publication route resolves its Timeline from the same query;
   * without it an owner of several Timelines lands on the primary one, which
   * does not hold this publication, and the link 404s.
   */
  contextQuery?: string;
}) {
  const [connectState, connectAction, connectPending] = useActionState(
    connectSuiteWorkspaceAction,
    INITIAL,
  );
  const [createState, createAction, createPending] = useActionState(
    createAudiencePublicationAction,
    INITIAL,
  );
  const [publishState, publishAction, publishPending] = useActionState(
    publishAudiencePublicationAction,
    INITIAL,
  );
  const [rotateState, rotateAction, rotatePending] = useActionState(
    rotateAudienceShareAction,
    INITIAL,
  );
  const [revokeState, revokeAction, revokePending] = useActionState(
    revokeAudienceShareAction,
    INITIAL,
  );
  const [unpublishState, unpublishAction, unpublishPending] = useActionState(
    unpublishAudiencePublicationAction,
    INITIAL,
  );
  const [updateState, updateAction, updatePending] = useActionState(
    updateAudiencePublicationItemAction,
    INITIAL,
  );
  const [divergenceState, divergenceAction, divergencePending] = useActionState(
    refreshAudienceDivergenceAction,
    INITIAL,
  );
  const [primaryDateState, primaryDateAction, primaryDatePending] =
    useActionState(updateAudiencePrimaryDateAction, INITIAL);

  // React empties a form once its `action` settles, which ticked milestones
  // back on and cleared typed fields. Calling the action from onSubmit leaves
  // the form as the owner left it, whether it saved or not.
  const createKeepingForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => createAction(formData));
  };

  return (
    <div className="space-y-10">
      {!suiteWorkspaceId ? (
        <section className="rounded-xl border border-line-soft bg-bg-elevated p-5" aria-labelledby="connect-heading">
          <h2 id="connect-heading" className="text-lg font-semibold tracking-tight text-ink">
            Connect this timeline to a project
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-soft">
            Paste the project’s ID from Tasks. Names can change, so only the ID links the two.
          </p>
          <form action={connectAction} className="mt-4 flex max-w-xl flex-col gap-3 sm:flex-row">
            <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
            <label className="flex-1">
              <span className="sr-only">Signal Tasks project ID</span>
              <input
                name="suiteWorkspaceId"
                required
                maxLength={120}
                autoComplete="off"
                className={fieldClass}
                placeholder="Signal Tasks project ID"
              />
            </label>
            <button disabled={connectPending} className={primaryButton}>
              Connect
            </button>
          </form>
          <ActionNotice state={connectState} />
        </section>
      ) : (
        <p className="text-sm text-ink-soft">
          Source plan · <span className="font-medium text-ink">{workspaceName}</span>
        </p>
      )}

      {!enabled ? (
        <div className="rounded-xl border border-line-soft bg-bg-deep p-5">
          <p className="text-sm font-medium text-ink">New Audience Timelines are paused.</p>
          <p className="mt-1 text-sm leading-6 text-ink-soft">
            Existing links and their revoke, rotate, and unpublish controls remain available.
          </p>
        </div>
      ) : suiteWorkspaceId ? (
        <section aria-labelledby="new-audience-heading">
          <div className="max-w-2xl">
            <p className="text-[13px] font-medium text-[color:var(--v3-accent-text)]">Private preview</p>
            <h2 id="new-audience-heading" className="mt-2 text-2xl font-semibold tracking-tight text-ink">
              {projectName ? `Review the page for ${projectName}` : "Review a shared timeline"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft">
              Choose the exact milestone labels, dates, and completion states
              to copy. Nothing is public until you review the private preview
              and publish its link. Notes, people, attachments, and source IDs
              never appear to viewers.
            </p>
          </div>
          <form action={createAction} onSubmit={createKeepingForm} className="mt-5 rounded-xl border border-line-soft bg-bg-elevated p-5">
            <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
            {projectSlug ? (
              <input type="hidden" name="projectSlug" value={projectSlug} />
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-ink-soft">
                Timeline title
                <input
                  className={`${fieldClass} mt-1.5`}
                  name="label"
                  required
                  maxLength={120}
                  placeholder="Project timeline"
                  defaultValue={defaultLabel}
                />
              </label>
              <label className="text-sm font-medium text-ink-soft">
                Page language
                <select className={`${fieldClass} mt-1.5`} name="audienceKind" defaultValue={defaultAudienceKind}>
                  <option value="couple">Couple</option>
                  <option value="class">Class</option>
                  <option value="module">Project</option>
                </select>
                <span className="mt-1 block text-xs font-normal leading-5 text-ink-quiet">
                  Changes the wording only. It does not restrict who can open a published link.
                </span>
              </label>
              <label className="text-sm font-medium text-ink-soft">
                Owner display label <span className="font-normal text-ink-quiet">(optional)</span>
                <input className={`${fieldClass} mt-1.5`} name="ownerDisplayLabel" maxLength={80} placeholder="Mara & Finn" />
              </label>
              <div className="grid grid-cols-[1fr_9rem] gap-2">
                <label className="text-sm font-medium text-ink-soft">
                  Primary date label
                  <input className={`${fieldClass} mt-1.5`} name="primaryDateLabel" maxLength={40} placeholder="The wedding day" />
                </label>
                <label className="text-sm font-medium text-ink-soft">
                  Date
                  <input className={`${fieldClass} mt-1.5`} type="date" name="primaryDate" />
                </label>
              </div>
              <label className="text-sm font-medium text-ink-soft">
                Calendar timezone
                <select className={`${fieldClass} mt-1.5`} name="timezone" defaultValue="Europe/Dublin">
                  <option value="Europe/Dublin">Europe/Dublin</option>
                  <option value="Europe/London">Europe/London</option>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="Asia/Tokyo">Asia/Tokyo</option>
                </select>
              </label>
            </div>

            <fieldset className="mt-5">
              <legend className="text-sm font-semibold text-ink">Fields to copy</legend>
              <div className="mt-2 divide-y divide-line-soft rounded-lg border border-line-soft">
                {sourceNodes.length === 0 ? (
                  <p className="p-4 text-sm text-ink-quiet">Add visible milestones to the plan first.</p>
                ) : (
                  sourceNodes.map((node) => (
                    <label key={node.id} className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-bg-deep">
                      <input
                        type="checkbox"
                        name="sourceId"
                        value={node.id}
                        defaultChecked={Boolean(projectName)}
                        className="h-4 w-4 rounded border-line-soft accent-accent"
                      />
                      <span className="min-w-0 flex-1 text-sm text-ink">{node.title}</span>
                      <span className="text-xs tabular-nums text-ink-quiet">
                        {node.targetDate ?? MILESTONE_STATE_LABELS[node.audienceState]}
                      </span>
                    </label>
                  ))
                )}
              </div>
            </fieldset>
            <button disabled={createPending || sourceNodes.length === 0} className={`${primaryButton} mt-4`}>
              Create private preview
            </button>
            <ActionNotice state={createState} />
          </form>
        </section>
      ) : null}

      <section aria-labelledby="audience-publications-heading">
        <h2 id="audience-publications-heading" className="text-2xl font-semibold tracking-tight text-ink">
          Previews and links
        </h2>
        {publications.length === 0 ? (
          <p className="mt-3 text-sm text-ink-quiet">No Audience Timeline drafts yet.</p>
        ) : (
          <div className="mt-4 space-y-6">
            {publications.map((publication) => {
              // "Link live" must mean a viewer can open one. A published
              // record whose links were all revoked says so, and the dot
              // only earns its indigo while a link actually works.
              const linkLive =
                publication.state === "published" && publication.activeShareCount > 0;
              const effectiveState = effectivePublicationState(publication);
              const setAsideCount = publication.items.filter(
                (item) => item.state === "cancelled",
              ).length;
              const milestoneCount = publication.items.length - setAsideCount;
              const selectionSummary = `${milestoneCount} timeline milestone${milestoneCount === 1 ? "" : "s"}${
                setAsideCount > 0
                  ? ` · ${setAsideCount} set-aside decision${setAsideCount === 1 ? "" : "s"}`
                  : ""
              }`;
              return (
              <article key={publication.id} className="overflow-hidden rounded-xl border border-line-soft bg-bg-elevated">
                <header className="border-b border-line-soft p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <p className="flex items-center gap-2 text-xs font-medium text-ink-quiet">
                        <span
                          aria-hidden
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            background: linkLive ? "var(--accent)" : "var(--ink-ghost)",
                          }}
                        />
                        {audienceKindLabel(publication.audienceKind)} · {publicationStateLabel(effectiveState)}
                      </p>
                      <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-ink">{publication.label}</h3>
                      <p className="mt-1 text-xs text-ink-quiet">
                        {selectionSummary} · {publication.activeShareCount} active link{publication.activeShareCount === 1 ? "" : "s"}
                        {viewerCountSummary({ count: publication.qualifiedViewCount })
                          ? ` · ${viewerCountSummary({ count: publication.qualifiedViewCount })}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/app/timeline/audience/${encodeURIComponent(publication.id)}${contextQuery}`}
                        className={primaryButton}
                      >
                        Open shared page
                      </Link>
                      <form action={divergenceAction}>
                        <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
                        <input type="hidden" name="publicationId" value={publication.id} />
                        <button disabled={divergencePending} className={quietButton}>Review changes from your plan</button>
                      </form>
                    </div>
                  </div>
                  {divergenceState.publicationId === publication.id ? <ActionNotice state={divergenceState} /> : null}
                </header>

                <div className="p-5">
                  <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
                    {publication.ownerDisplayLabel ? <span>{publication.ownerDisplayLabel}</span> : null}
                    {publication.primaryDate && publication.primaryDateLabel ? (
                      <span>{publication.primaryDateLabel}: <time dateTime={publication.primaryDate}>{calendarDateLabel(publication.primaryDate)}</time></span>
                    ) : (
                      <span>No main date on the shared page</span>
                    )}
                  </div>

                  {/* E06.06. The main date is the one field a couple most often
                      wants off a page other people can see. Until now it was
                      fixed at creation, so hiding it meant unpublishing. */}
                  <div className="mb-5 rounded-lg border border-line-soft bg-bg-deep p-4">
                    <p className="text-sm font-medium text-ink">The main date</p>
                    <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-soft">
                      Shown at the top of the shared timeline and used for the
                      countdown. Hide it and the date is removed from the page
                      itself, not just from view. Your own plan keeps it.
                    </p>
                    <div className="mt-3 flex flex-wrap items-end gap-2">
                      {/* These two labels sit on a sunken card, where
                          --ink-quiet measures 4.40:1 and misses AA for normal
                          text at any size. --ink-soft clears it; the rest of
                          this surface's labels are on white and already do. */}
                      <form action={primaryDateAction} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
                        <input type="hidden" name="publicationId" value={publication.id} />
                        <label className="text-xs font-medium text-ink-soft">
                          What to call it
                          <input
                            className={`${fieldClass} mt-1 w-44`}
                            name="primaryDateLabel"
                            maxLength={40}
                            defaultValue={publication.primaryDateLabel ?? ""}
                            placeholder="The day"
                          />
                        </label>
                        <label className="text-xs font-medium text-ink-soft">
                          Date
                          <input
                            className={`${fieldClass} mt-1 w-44`}
                            type="date"
                            name="primaryDate"
                            defaultValue={publication.primaryDate ?? ""}
                          />
                        </label>
                        <button disabled={primaryDatePending} className={quietButton}>
                          Save
                        </button>
                      </form>
                      {publication.primaryDate && publication.primaryDateLabel ? (
                        <form action={primaryDateAction}>
                          <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
                          <input type="hidden" name="publicationId" value={publication.id} />
                          <input type="hidden" name="intent" value="conceal" />
                          <button disabled={primaryDatePending} className={quietButton}>
                            Hide the date
                          </button>
                        </form>
                      ) : null}
                    </div>
                    {primaryDateState.publicationId === publication.id ? (
                      <ActionNotice state={primaryDateState} />
                    ) : null}
                  </div>
                  {/* One visible header row; per-row labels stay for screen
                      readers. Ten stacked label grids read as a form farm —
                      a single ruled list reads as the plan it is. */}
                  <details className="group rounded-lg border border-line-soft bg-bg-elevated">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                      <span>Review copied milestones</span>
                      <span className="font-normal text-ink-quiet">{selectionSummary} · changes stay private until you review them</span>
                    </summary>
                    <div className="border-t border-line-soft px-4 pb-3 pt-3">
                  <div aria-hidden className="hidden border-b border-line-soft pb-1.5 text-[12px] font-medium text-[color:var(--v3-text-3)] sm:grid sm:grid-cols-[1fr_10rem_8rem_8.5rem] sm:gap-3">
                    <span>Shared title</span>
                    <span>Date</span>
                    <span>State</span>
                    <span />
                  </div>
                  <div className="divide-y divide-line-soft">
                    {publication.items.map((item) => (
                      <form key={item.publicId} action={updateAction} className="grid gap-2 py-2.5 sm:grid-cols-[1fr_10rem_8rem_8.5rem] sm:items-center sm:gap-3">
                        <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
                        <input type="hidden" name="publicationId" value={publication.id} />
                        <input type="hidden" name="publicId" value={item.publicId} />
                        <label className="text-xs font-medium text-ink-quiet sm:contents">
                          <span className="sm:sr-only">Shared title</span>
                          <input className={`${fieldClass} mt-1 sm:mt-0`} name="title" required maxLength={180} defaultValue={item.title} />
                        </label>
                        <label className="text-xs font-medium text-ink-quiet sm:contents">
                          <span className="sm:sr-only">Calendar date</span>
                          <input className={`${fieldClass} mt-1 sm:mt-0`} type="date" name="calendarDate" defaultValue={item.calendarDate ?? ""} />
                        </label>
                        <label className="text-xs font-medium text-ink-quiet sm:contents">
                          <span className="sm:sr-only">Shared state</span>
                          {/* The five state words come from the module's one
                              vocabulary, so the publish step cannot offer a
                              different set from the Milestones editor that
                              set them. */}
                          <select className={`${fieldClass} mt-1 sm:mt-0`} name="state" defaultValue={item.state}>
                            {MILESTONE_STATE_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button disabled={updatePending} className={quietButton}>Save copy</button>
                        {item.divergedAt ? (
                          <p className="text-xs text-ink-quiet sm:col-span-4">
                            The source changed after copying. This shared milestone stayed frozen.
                          </p>
                        ) : null}
                      </form>
                    ))}
                  </div>
                  {updateState.publicationId === publication.id ? <ActionNotice state={updateState} /> : null}
                    </div>
                  </details>

                  <div className="mt-5 flex flex-wrap items-end gap-2 border-t border-line-soft pt-5">
                    {publication.state !== "published" ? (
                      <form action={publishAction} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
                        <input type="hidden" name="publicationId" value={publication.id} />
                        <label className="text-xs font-medium text-ink-quiet">
                          Link expiry <span className="font-normal">(optional)</span>
                          <input className={`${fieldClass} mt-1 w-40`} type="date" name="expiresOn" />
                        </label>
                        <button disabled={publishPending} className={primaryButton}>Publish link for anyone to view</button>
                      </form>
                    ) : (
                      <>
                        <form action={rotateAction} className="flex flex-wrap items-end gap-2">
                          <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
                          <input type="hidden" name="publicationId" value={publication.id} />
                          <label className="text-xs font-medium text-ink-quiet">
                            New expiry <span className="font-normal">(optional)</span>
                            <input className={`${fieldClass} mt-1 w-40`} type="date" name="expiresOn" />
                          </label>
                          <button disabled={rotatePending} className={quietButton}>Replace link</button>
                        </form>
                        <form action={revokeAction}>
                          <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
                          <input type="hidden" name="publicationId" value={publication.id} />
                          <ArmedSubmitButton
                            label="Turn off links"
                            armedLabel="Confirm: stop every link"
                            disabled={revokePending}
                          />
                        </form>
                        <form action={unpublishAction}>
                          <input type="hidden" name="workspaceSlug" value={workspaceSlug} />
                          <input type="hidden" name="publicationId" value={publication.id} />
                          <ArmedSubmitButton
                            label="Remove shared page"
                            armedLabel="Confirm: remove page and links"
                            disabled={unpublishPending}
                          />
                        </form>
                      </>
                    )}
                  </div>
                  <p className="mt-2 max-w-3xl text-xs leading-5 text-ink-quiet">
                    Published links can be forwarded. Replace link stops the old address and makes a new one. Turn off links keeps this reviewed copy ready for later. Remove shared page takes the copy offline and stops every link.
                  </p>
                  {publishState.publicationId === publication.id ? (
                    <><ActionNotice state={publishState} /><ShareReceipt state={publishState} /></>
                  ) : null}
                  {rotateState.publicationId === publication.id ? (
                    <><ActionNotice state={rotateState} /><ShareReceipt state={rotateState} /></>
                  ) : null}
                  {revokeState.publicationId === publication.id ? <ActionNotice state={revokeState} /> : null}
                  {unpublishState.publicationId === publication.id ? <ActionNotice state={unpublishState} /> : null}
                </div>
              </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
