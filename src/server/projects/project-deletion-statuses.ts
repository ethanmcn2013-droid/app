/** A `project_delete` operation in any of these is still under way. No server-only import: the share-link check reads it. */
export const NONTERMINAL_DELETE_STATUSES = [
  "pending",
  "running",
  "retry_wait",
  "manual_attention",
] as const;
