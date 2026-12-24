"use client";

import { useActiveProject } from "@/components/app/active-project-provider";
import { useSuiteContext } from "@/components/app/use-suite-context";
import { buildProjectUrl, withActiveProject, type ProjectDestination } from "@/lib/projects/project-url";
import { withSuiteContext } from "@/lib/suite-context";
import type { ShellDestination } from "./shell-nav";

/** The places the shell names that a project switch can land on. */
const SURFACES: Readonly<Record<string, ProjectDestination>> = {
  home: { surface: "home" },
  overview: { surface: "home" },
  tasks: { surface: "tasks" },
  timeline: { surface: "timeline" },
  projects: { surface: "projects" },
};
/** The others that open one project when the address names it. */
const ALSO_BY_PROJECT: ReadonlySet<string> = new Set(["files", "analytics"]);
/** What carried the older context before the project was in the address. */
const BY_OLDER_CONTEXT: ReadonlySet<string> = new Set(["tasks", "timeline", "projects"]);

/**
 * Where a shell link goes: the same place, on the project that is open. The
 * sidebar and Home's tabs share this, so they always agree on which one it is.
 * Only a project the page has proved is ever named; until then links go to the
 * plain address, which opens the last one chosen.
 */
export function useProjectHref(): (destination: ShellDestination) => string {
  const activeProject = useActiveProject();
  const suiteContext = useSuiteContext();
  if (activeProject?.enabled) {
    const project = activeProject.chrome.kind === "verified" ? activeProject.chrome.project : null;
    return ({ id, href }) => {
      if (!project) return href;
      const surface = SURFACES[id];
      if (surface) return buildProjectUrl(surface, project.id, project.name);
      return ALSO_BY_PROJECT.has(id) ? withActiveProject(href, project.id) : href;
    };
  }
  return ({ id, href }) => (BY_OLDER_CONTEXT.has(id) ? withSuiteContext(href, suiteContext) : href);
}
