/**
 * Put text on the clipboard from one press, even when the text is still on
 * its way. Safari only allows a copy that starts inside the press, so the
 * clipboard is handed the promise and waits for it. False when the browser
 * refuses, or when no text comes.
 */
export async function copyText(text: string | Promise<string | null>): Promise<boolean> {
  const coming = Promise.resolve(text);
  if (typeof text !== "string" && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    const blob = coming.then((value) => {
      if (!value) throw new Error("nothing to copy");
      return new Blob([value], { type: "text/plain" });
    });
    // The clipboard may drop the promise without looking at it.
    blob.catch(() => undefined);
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      return true;
    } catch {
      // Some browsers refuse a promise; the plain way below may still work.
    }
  }
  try {
    const value = await coming;
    if (!value) return false;
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}
