/**
 * A wedding's rows, as its owner takes them home.
 *
 * Whoever holds a family's reply link can answer for them, so nothing of one
 * is ever in the file: not its code, not the sealed copy, not the code of the
 * one before. That goes by the name, wherever it stands: in a column of its
 * own, or put away inside `more` with a family that is off the list. The same
 * holds for a link to the run sheet, which opens it. The marks of the last
 * saves are the server's own and say nothing about the wedding.
 */
const isSecret = (name: string): boolean => name.startsWith("replyToken") || name === "tokenHash" || name === "tokenSealed";
const ownToTheServer = (name: string): boolean => name === "recentSaves";

/** These are JSON in a column of text. In a file that is JSON itself they stand as what they are. */
const isJson = (name: string): boolean => name === "more" || name === "live";
function readable(more: unknown): unknown {
  if (typeof more !== "string") return null;
  try {
    return JSON.parse(more, (name, value: unknown) => (isSecret(name) ? undefined : value));
  } catch {
    // The table takes nothing else. If it ever did, it could not be looked through, so it stays here.
    return null;
  }
}

export function exportedRow(row: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(row)
    .filter(([name]) => !isSecret(name) && !ownToTheServer(name))
    .map(([name, value]) => [name, isJson(name) ? readable(value) : value]));
}
