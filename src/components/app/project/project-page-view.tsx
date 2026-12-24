"use client";

/**
 * One Project's own page (11 Dec 2026): a wedding's `/overview`.
 *
 * The overview (`project-overview.tsx`) in its page mode, with every link
 * naming this Project: Tasks, its own plan on Timeline (never All projects),
 * Files, and its members in Settings. The list of every Project is one link
 * back.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { projectColor } from "@/components/shell/app-sidebar";
import { useToast } from "@/components/primitives/toast";
import type { ProjectOverviewData } from "@/server/actions/project-overview";
import type { ChooserRow } from "@/lib/projects/project-chooser";
import { monogramOf } from "@/lib/projects/project-chooser";
import { projectColorToken, type ProjectColorIndex } from "@/lib/projects/project-appearance";
import { CREATE_TASK_PAGE } from "@/lib/shell-create";
import { projectPlan, projectRoleLabel } from "@/lib/projects/project-page";
import type { ConsoleFacts } from "@/lib/projects/project-console";
import { FILES_APP_PATH, PRODUCT_APP_PATHS, PROJECT_APP_PATH, SETTINGS_APP_PATH, taskFocusPath } from "@/lib/product-urls";
import { useWeddingUrl } from "@/components/app/use-wedding-url";
import { ProjectOverview, type ProjectOverviewLinks } from "./project-overview";
import styles from "./projects-hub.module.css";

export function ProjectPageView({
  data,
  row,
  colorIndex,
  facts,
  today,
  archived,
}: {
  data: ProjectOverviewData;
  row: ChooserRow | null;
  colorIndex: ProjectColorIndex | null;
  facts: ConsoleFacts | null;
  today: string;
  archived: boolean;
}) {
  const router = useRouter();
  const openTargetDate = useSearchParams()?.get("set") === "target";
  const { toast } = useToast();
  const to = useWeddingUrl();
  const links: ProjectOverviewLinks = {
    tasks: to(PRODUCT_APP_PATHS.tasks),
    timeline: to(PRODUCT_APP_PATHS.timeline),
    addTask: to(CREATE_TASK_PAGE),
    task: (taskId) => to(taskFocusPath(taskId)),
    files: to(FILES_APP_PATH),
    invite: to(SETTINGS_APP_PATH),
  };
  const owner = data.members.find((member) => member.userId === data.ownerUserId) ?? null;
  const ownerName = !data.isOwner && owner ? owner.name?.trim() || owner.email?.split("@")[0] || null : null;
  const role = row?.role ?? (data.isOwner ? "primary-owner" : "member");

  return (
    <div className={`${styles.page} thin-scroll`}>
      <div className={`${styles.inner} mx-auto w-full max-w-[var(--v3-page-w)] px-4 md:px-8`}>
        <div className={styles.overview}>
          <ProjectOverview
            data={data}
            titleLevel={1}
            identityColor={colorIndex !== null ? projectColorToken(colorIndex) : projectColor(data.workspaceId)}
            monogram={row?.monogram ?? monogramOf(data.displayName)}
            links={links}
            page={{
              listHref: to(PROJECT_APP_PATH),
              roleLabel: projectRoleLabel(role),
              ownerName,
              plan: facts ? projectPlan(facts.timeline, today, facts.timelineTruncated ?? false) : null,
              today,
              archived,
              openTargetDate,
              onWrapChange: (wrapped) => {
                toast(wrapped ? `${data.displayName} is wrapped` : `${data.displayName} is open again`, {
                  body: wrapped ? "It rests under Wrapped on Projects." : "It’s back with your active projects.",
                });
                router.refresh();
              },
            }}
          />
        </div>
      </div>
    </div>
  );
}
