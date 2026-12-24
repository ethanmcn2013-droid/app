"use client";

/**
 * Which Project the Project half of Settings is changing, said at the top of
 * every Project section, with a compact switcher (live QA S3, 11 Dec 2026).
 *
 * Settings opens on the Project its address names, or the one made active
 * last. Before this, the only sign of which was "Project · X" under the page
 * title, so it was easy to rename or clear the wrong one. Picking another here
 * runs the same guarded Active Project switch as everywhere else, landing
 * back on Settings for the Project picked (`{ surface: "settings" }`).
 *
 * With Active Project V3 off there is no switch to run; the scope still says
 * which Project it is.
 */

import { useEffect, useState } from "react";
import { Popover } from "@/components/app/detail-panel/popover";
import { useActiveProject } from "@/components/app/active-project-provider";
import { projectColor } from "@/components/shell/app-sidebar";
import { ShellIcon } from "@/components/shell/shell-icons";
import { loadSidebarProjectsAction } from "@/server/actions/sidebar-projects";
import type { ChooserRow } from "@/lib/projects/project-chooser";
import { projectColorToken, type ProjectColorIndex } from "@/lib/projects/project-appearance";

type Rows = Readonly<{ rows: readonly ChooserRow[]; colors: Readonly<Record<string, ProjectColorIndex>> }>;

function dotColor(id: string, colors: Rows["colors"] | undefined): string {
  const index = colors?.[id];
  return index !== undefined ? projectColorToken(index) : projectColor(id);
}

export function SettingsProjectScope({
  projectId,
  projectName,
}: {
  projectId: string | null;
  projectName: string;
}) {
  const active = useActiveProject();
  const [list, setList] = useState<Rows | null>(null);
  const [failed, setFailed] = useState(false);
  const canSwitch = active !== null && projectId !== null;

  // One read, the sidebar's own, so the colours and the order match it.
  useEffect(() => {
    if (!canSwitch) return;
    let cancelled = false;
    loadSidebarProjectsAction()
      .then((result) => {
        if (cancelled) return;
        if (result.ok) setList({ rows: result.rows, colors: result.colors ?? {} });
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [canSwitch]);

  const pending = active?.pending ?? null;
  const others = list?.rows.filter((row) => row.id !== projectId) ?? [];

  return (
    <div
      className="mb-7 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--v3-radius-lg)] border border-[color:var(--v3-border)] bg-[var(--v3-surface)] px-3.5 py-2.5 [box-shadow:var(--v3-shadow-1)]"
      data-settings-scope=""
    >
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full"
        style={{ background: projectId ? dotColor(projectId, list?.colors) : "var(--v3-border-strong)" }}
      />
      <p className="min-w-0 flex-1 text-[13px] leading-snug text-[color:var(--v3-text-2)]">
        <span className="sr-only">These settings change </span>
        <span className="block truncate font-semibold text-[color:var(--v3-text)]" data-settings-scope-name="">
          {projectName}
        </span>
        <span className="block text-[12px] text-[color:var(--v3-text-3)]">
          {pending ? pending.label : "Changes here apply to this project only."}
        </span>
      </p>
      {canSwitch ? (
        <Popover
          aria-label="Switch the project these settings change"
          width={280}
          align="end"
          trigger={({ onClick, "aria-expanded": expanded, ref }) => (
            <button
              ref={ref}
              type="button"
              onClick={onClick}
              aria-expanded={expanded}
              aria-haspopup="dialog"
              disabled={pending !== null}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-[var(--v3-radius)] px-2.5 text-[12.5px] font-medium text-[color:var(--v3-text-2)] ring-1 ring-inset ring-[color:var(--v3-border)] transition-colors hover:bg-[var(--v3-hover)] hover:text-[color:var(--v3-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--v3-accent)] disabled:opacity-60"
            >
              Switch project
              <ShellIcon.chevronDown size={12} className="opacity-70" />
            </button>
          )}
        >
          {(close) => (
            <div className="p-1">
              <p className="px-2 pb-1 pt-1.5 text-[11.5px] font-medium text-[color:var(--v3-text-3)]">Change settings for</p>
              {list === null && !failed ? (
                <p className="px-2 py-2 text-[12.5px] text-[color:var(--v3-text-3)]">Loading your projects…</p>
              ) : failed ? (
                <p className="px-2 py-2 text-[12.5px] text-[color:var(--v3-text-3)]">Your projects couldn’t load. Try again in a moment.</p>
              ) : others.length === 0 ? (
                <p className="px-2 py-2 text-[12.5px] text-[color:var(--v3-text-3)]">This is your only project.</p>
              ) : (
                <ul className="max-h-[280px] overflow-auto thin-scroll">
                  {others.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        disabled={!row.selectable}
                        title={row.selectable ? undefined : row.blockedReason ?? undefined}
                        onClick={() => {
                          const result = active!.selectProject({ id: row.id, name: row.name }, { surface: "settings" });
                          if (result.kind === "started") close();
                        }}
                        className="flex min-h-[36px] w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] text-[color:var(--v3-text)] transition-colors hover:bg-[var(--v3-hover)] disabled:opacity-50"
                      >
                        <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: dotColor(row.id, list?.colors) }} />
                        <span className="min-w-0 flex-1 truncate">{row.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Popover>
      ) : null}
    </div>
  );
}
