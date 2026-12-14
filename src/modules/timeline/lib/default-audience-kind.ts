import type { AudienceKind } from "@/modules/timeline/lib/audience-timeline";

/**
 * What a Project is, as its owner last set it. `primaryUseCase` and
 * `activeDomain` change with the Project's type; `templateId` is only what it
 * was first made from, so it is asked last.
 */
export type ProjectTypeFacts = Readonly<{
  primaryUseCase?: string | null;
  activeDomain?: string | null;
  templateId?: string | null;
}>;

/** The Project's current type when it was read, else what its Timeline was first made from. */
export function projectTypeOf(
  workspace: Readonly<{ templateId: string | null; projectType?: ProjectTypeFacts }>,
): ProjectTypeFacts {
  return workspace.projectType ?? { templateId: workspace.templateId };
}

/** Types that share the wedding domain but run events for other people. */
const EVENT_TRADE = new Set(["venue", "event-management"]);

/** The wording a shared page starts with. Anything unknown is "module" (Project), never "class". */
export function defaultAudienceKind({ primaryUseCase, activeDomain, templateId }: ProjectTypeFacts): AudienceKind {
  if (primaryUseCase === "wedding") return "couple";
  if (primaryUseCase === "student" || primaryUseCase === "teacher") return "class";
  if (primaryUseCase && EVENT_TRADE.has(primaryUseCase)) return "module";
  if (activeDomain === "wedding") return "couple";
  if (activeDomain === "student") return "class";
  if (!primaryUseCase && !activeDomain && templateId?.toLowerCase().includes("wedding")) return "couple";
  return "module";
}
