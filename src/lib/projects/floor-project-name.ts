/**
 * One name per Project. The workspace name is the one Settings renames and
 * the sidebar, Projects and Settings show; a stored board-name override is
 * an older label and only stands in when the workspace has no name. The
 * override is left in place, never migrated or deleted.
 */
export function projectDisplayName(input: { workspaceName: string | null | undefined; boardName: string | null | undefined }): string | null {
  return input.workspaceName?.trim() || input.boardName?.trim() || null;
}

/** Name the real Floor from persisted Project data before domain examples. */
export function floorProjectName(input: {
  boardName: string | null;
  workspaceName: string | null;
  domainExample: string | null;
}): string {
  return projectDisplayName(input) || input.domainExample?.trim() || "This project";
}
