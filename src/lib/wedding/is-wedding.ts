/** A Project is a wedding when it was made as one, by context, domain or template. */
export function isWeddingWorkspace(row: { contextType: string | null; activeDomain: string | null; templateId: string | null }): boolean {
  return row.contextType === "wedding" || row.activeDomain === "wedding" || Boolean(row.templateId?.toLowerCase().includes("wedding"));
}
