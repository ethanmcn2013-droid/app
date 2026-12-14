import type { Master3ProjectSettings } from './master3-presentation';
import {
  AUDIENCE_ITEM_STATES,
  AUDIENCE_TIMELINE_DTO_VERSION,
  calendarDateInTimeZone,
  validateAudienceTimelineDto,
  validateIanaTimezone,
  type AudienceKind,
  type AudienceTimelineDto,
} from "@/modules/timeline/lib/audience-timeline";
import { bigDayOn, redatedBigDay } from "@/modules/timeline/lib/big-day-rows";
import { defaultAudienceKind, projectTypeOf, type ProjectTypeFacts } from "@/modules/timeline/lib/default-audience-kind";
import { MILESTONE_STATE_LABELS } from "@/modules/timeline/lib/vocabulary";
import type { AudienceOwnerPublication } from "@/modules/timeline/server/audience-timeline";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";

/**
 * Builds the exact allowlisted DTO used by the bearer-link renderer. Keeping
 * the owner preview on this boundary prevents private source fields from
 * creeping into the phone mockup and guarantees visual parity with viewers.
 */
export function ownerPublicationToTimelineDto(
  publication: AudienceOwnerPublication,
  now = new Date(),
): AudienceTimelineDto {
  const timezone=validateIanaTimezone(publication.presentation?.timezone??publication.timezone);
  const hasPresentation=Boolean(publication.presentation)||publication.items.some(item=>Boolean(item.presentation?.time));
  return validateAudienceTimelineDto({
    version: AUDIENCE_TIMELINE_DTO_VERSION,
    audienceKind: publication.audienceKind,
    publicationId: publication.id,
    label: publication.label,
    ...(hasPresentation ? {presentation:{...publication.presentation,timezone}} : {}),
    ...(publication.ownerDisplayLabel
      ? { ownerDisplayLabel: publication.ownerDisplayLabel }
      : {}),
    ...(publication.primaryDate && publication.primaryDateLabel
      ? {
          primaryDate: {
            label: publication.primaryDateLabel,
            date: publication.primaryDate,
          },
        }
      : {}),
    lastUpdatedAt: publication.lastUpdatedAt.toISOString(),
    today: calendarDateInTimeZone(now, timezone),
    sections: AUDIENCE_ITEM_STATES.map((state) => ({
      state,
      label: MILESTONE_STATE_LABELS[state],
      items: publication.items
        .filter((item) => item.state === state)
        .sort((left, right) => left.sortOrder - right.sortOrder)
        .map((item) => ({
          publicId: item.publicId,
          ...(item.presentation ? {presentation:item.presentation} : {}),
          title: item.title,
          ...(item.calendarDate ? { date: item.calendarDate } : {}),
          state: item.state,
        })),
    })).filter((section) => section.items.length > 0),
  });
}

type OwnerPreviewProject = Readonly<{
  slug: string;
  name: string;
}>;

type OwnerPreviewWorkspace = Readonly<{
  ownerName: string | null;
  templateId: string | null;
  projectType?: ProjectTypeFacts;
}>;

type OwnerPreviewSettings = Readonly<{
  publicationId?: string;
  label?: string;
  audienceKind?: AudienceKind;
  ownerDisplayLabel?: string | null;
  primaryDateLabel?: string | null;
  primaryDate?: string | null;
  timezone?: string;
  /**
   * The reader's own time zone, for "today" only. The Project page and Home
   * take today from it, so the owner's screens agree on which dates have passed.
   */
  readerTimeZone?: string;
  /**
   * The plan's big-day row, when `primaryDate` is the Project's target date.
   * Until that row is saved the day is drawn anyway, by the rule the Project
   * page uses: not if the owner already has the row (hidden, moved or
   * cancelled are their calls), and not if a shown date sits on the day.
   */
  bigDay?: Readonly<{ nodeId: string; title: string }>;
}>;

/**
 * Projects render through the same strict, allowlisted DTO as a public share.
 * This is deliberately a presentation projection: source ids, workspace ids,
 * descriptions, comments, and private Tasks metadata never reach the artifact.
 */
export function ownerProjectToTimelineDto(input: {
  project: OwnerPreviewProject;
  workspace: OwnerPreviewWorkspace;
  nodes: readonly EffectiveNode[];
  settings?: OwnerPreviewSettings;
  now?: Date;
  presentationSettings?: Master3ProjectSettings;
  settingsUpdatedAt?: Date;
}): AudienceTimelineDto {
  const now = input.now ?? new Date();
  const timezone = validateIanaTimezone(input.presentationSettings?.presentation?.timezone ?? input.settings?.timezone ?? "Europe/Dublin");
  const bigDay = input.settings?.bigDay;
  const targetDate = input.settings?.primaryDate;
  // A target date changed since the big-day row was saved is drawn at once, as the next save will leave it.
  const nodes = bigDay && targetDate ? redatedBigDay(input.nodes, bigDay.nodeId, targetDate) : input.nodes;
  const visible = nodes
    .filter((node) => !node.hidden)
    .sort((left, right) => left.sortOrder - right.sortOrder);
  const audienceKind =
    input.settings?.audienceKind ??
    defaultAudienceKind(projectTypeOf(input.workspace));
  // An explicit null suppresses the credit. A wedding project must never infer
  // the couple's shared name from a single workspace actor's name.
  const ownerDisplayLabel =
    input.settings?.ownerDisplayLabel !== undefined
      ? input.settings.ownerDisplayLabel
      : audienceKind !== "couple" && input.workspace.ownerName
        ? `Shared by ${input.workspace.ownerName}`
        : null;
  const dated = visible
    .map((node) => node.targetDate)
    .filter((date): date is string => Boolean(date))
    .sort();
  const primaryDate =
    input.settings?.primaryDate === undefined
      ? dated.at(-1) ?? null
      : bigDay && targetDate
        ? bigDayOn(nodes, bigDay.nodeId, targetDate)
        : input.settings.primaryDate;
  const primaryDateLabel =
    input.settings?.primaryDateLabel === undefined
      ? audienceKind === "couple"
        ? "Wedding day"
        : "Final date"
      : input.settings.primaryDateLabel;
  const drawnBigDay =
    bigDay && input.settings?.primaryDate &&
    !nodes.some((node) => node.id === bigDay.nodeId) &&
    !visible.some((node) => node.audienceState !== "cancelled" && node.targetDate === input.settings?.primaryDate)
      ? { publicId: "owner-preview-big-day", title: bigDay.title, date: input.settings.primaryDate, state: "later" as const }
      : null;
  const latestUpdate = visible.reduce(
    (latest, node) =>
      node.updatedAt.getTime() > latest.getTime() ? node.updatedAt : latest,
    visible[0]?.updatedAt ?? now,
  );

  return validateAudienceTimelineDto({
    version: AUDIENCE_TIMELINE_DTO_VERSION,
    audienceKind,
    publicationId:
      input.settings?.publicationId ?? `owner-preview-${input.project.slug}`,
    label: input.settings?.label ?? input.project.name,
    ...((input.presentationSettings?.presentation || Object.values(input.presentationSettings?.items??{}).some(item=>Boolean(item.time))) ? {presentation:{...input.presentationSettings?.presentation,timezone}} : {}),
    ...(ownerDisplayLabel ? { ownerDisplayLabel } : {}),
    ...(primaryDate && primaryDateLabel
      ? {
          primaryDate: {
            label: primaryDateLabel,
            date: primaryDate,
          },
        }
      : {}),
    lastUpdatedAt: (input.settingsUpdatedAt && input.settingsUpdatedAt > latestUpdate ? input.settingsUpdatedAt : latestUpdate).toISOString(),
    today: calendarDateInTimeZone(now, input.settings?.readerTimeZone ? validateIanaTimezone(input.settings.readerTimeZone) : timezone),
    sections: AUDIENCE_ITEM_STATES.map((state) => ({
      state,
      label: MILESTONE_STATE_LABELS[state],
      items: [
        ...visible.map((node, index) => ({
          publicId: `owner-preview-${index + 1}`,
          ...(input.presentationSettings?.items?.[node.id] ? {presentation:input.presentationSettings.items[node.id]} : {}),
          title: node.title,
          ...(node.targetDate ? { date: node.targetDate } : {}),
          state: node.audienceState,
        })),
        ...(drawnBigDay ? [drawnBigDay] : []),
      ].filter((item) => item.state === state),
    })).filter((section) => section.items.length > 0),
  });
}
